import { Router, type Request, type Response } from 'express';
import {
  loginSchema,
  patientRegisterSchema,
  doctorRegisterSchema,
} from '@telemed/schemas';
import { getSupabaseAdmin, supabaseAnonKey, supabaseUrl, isLocalMode } from '../lib/supabase.js';
import { badRequest, parseBody, serverError, unauthorized, forbidden } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { createClient } from '@supabase/supabase-js';
import { localDb, LOCAL_JWT_SECRET } from '../lib/localdb.js';
import jwt from 'jsonwebtoken';

export const authRouter = Router();

/** POST /api/auth/register */
authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    const isPatient = body?.role === 'patient';
    const isDoctor = body?.role === 'doctor';

    const parsed = isPatient
      ? patientRegisterSchema.safeParse(body)
      : isDoctor
        ? doctorRegisterSchema.safeParse(body)
        : null;

    if (!parsed) return badRequest(res, 'role must be "patient" or "doctor"');
    if (!parsed.success) return badRequest(res, 'Validation failed', parsed.error.flatten());

    const data = parsed.data;
    const supabase = getSupabaseAdmin();

    const { data: authUser, error: createErr } = await supabase.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName, role: data.role },
    });
    if (createErr) {
      return badRequest(res, createErr.message.includes('already') ? 'An account with this email already exists' : createErr.message);
    }
    const userId = authUser.user.id;

    const { error: profileErr } = await supabase.from('profiles').insert({
      id: userId, email: data.email, role: data.role,
      display_name: data.fullName, phone: data.phone,
    });
    if (profileErr) {
      await supabase.auth.admin.deleteUser(userId);
      return serverError(res, profileErr);
    }

    if (data.role === 'patient') {
      const { error: patientErr } = await supabase.from('patients').insert({
        id: userId, date_of_birth: data.dateOfBirth, gender: data.gender, blood_type: data.bloodType,
      });
      if (patientErr) { await supabase.auth.admin.deleteUser(userId); return serverError(res, patientErr); }
    } else {
      const { error: doctorErr } = await supabase.from('doctors').insert({
        id: userId, specialization: data.specialization, license_number: data.licenseNumber,
        years_experience: data.yearsExperience, consult_fee: data.consultFee,
        bio: data.bio, approval_status: 'PENDING',
      });
      if (doctorErr) { await supabase.auth.admin.deleteUser(userId); return serverError(res, doctorErr); }
    }

    await writeAudit({ userId, role: data.role, action: data.role === 'patient' ? 'REGISTER_PATIENT' : 'REGISTER_DOCTOR', resourceType: 'user', resourceId: userId });

    res.status(201).json({
      message: data.role === 'doctor'
        ? 'Registration successful. Your account awaits administrator approval.'
        : 'Registration successful. You can now log in.',
      userId,
    });
  } catch (err) { serverError(res, err); }
});

/** POST /api/auth/login */
authRouter.post('/login', async (req, res) => {
  try {
    const parsed = parseBody(res, loginSchema, req.body);
    if (!parsed) return;

    let userId: string;
    let userEmail: string;
    let accessToken: string;
    let refreshToken: string;
    const expiresIn = 3600;

    if (isLocalMode()) {
      // Use local in-memory auth
      const { data, error } = await localDb.auth.signInWithPassword({ email: parsed.email, password: parsed.password });
      if (error || !data?.session) {
        await writeAudit({ userId: null, role: null, action: 'LOGIN_FAILED', resourceType: 'user', metadata: { email: parsed.email } });
        return unauthorized(res, 'Invalid email or password');
      }
      userId = data.user.id as string;
      userEmail = data.user.email as string;
      accessToken = data.session.access_token;
      refreshToken = data.session.refresh_token;
    } else {
      const anon = createClient(supabaseUrl(), supabaseAnonKey());
      const { data, error } = await anon.auth.signInWithPassword({ email: parsed.email, password: parsed.password });
      if (error || !data.session) {
        await writeAudit({ userId: null, role: null, action: 'LOGIN_FAILED', resourceType: 'user', metadata: { email: parsed.email } });
        return unauthorized(res, 'Invalid email or password');
      }
      userId = data.user.id;
      userEmail = data.user.email ?? '';
      accessToken = data.session.access_token;
      refreshToken = data.session.refresh_token;
    }

    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase.from('profiles').select('role, display_name').eq('id', userId).single();
    if (!profile) return unauthorized(res, 'No profile for this account');

    if (profile.role === 'doctor') {
      const { data: doctor } = await supabase.from('doctors').select('approval_status').eq('id', userId).single();
      if (doctor && doctor.approval_status !== 'APPROVED') {
        return forbidden(res, `Your doctor account is ${String(doctor.approval_status).toLowerCase()}. Please wait for administrator approval.`);
      }
    }

    await writeAudit({ userId, role: profile.role, action: 'LOGIN', resourceType: 'user', resourceId: userId });

    res.json({
      accessToken, refreshToken, expiresIn,
      user: { id: userId, email: userEmail, role: profile.role, fullName: profile.display_name },
    });
  } catch (err) { serverError(res, err); }
});

/** POST /api/auth/logout */
authRouter.post('/logout', async (req, res) => {
  const token = req.headers.authorization?.slice(7);
  if (token) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase.auth.getUser(token);
      if (data?.user) {
        await writeAudit({ userId: data.user.id as string, role: null, action: 'LOGOUT', resourceType: 'user', resourceId: data.user.id as string });
      }
    } catch { /* already invalid */ }
  }
  res.json({ message: 'Logged out' });
});

/** POST /api/auth/refresh */
authRouter.post('/refresh', async (req, res) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (typeof refreshToken !== 'string' || !refreshToken) return badRequest(res, 'refreshToken is required');

    if (isLocalMode()) {
      const { data, error } = await localDb.auth.refreshSession({ refresh_token: refreshToken });
      if (error || !data?.session) return unauthorized(res, 'Session expired. Please log in again.');
      return res.json({ accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: 3600 });
    }

    const anon = createClient(supabaseUrl(), supabaseAnonKey());
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) return unauthorized(res, 'Session expired. Please log in again.');
    res.json({ accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: data.session.expires_in });
  } catch (err) { serverError(res, err); }
});

/** POST /api/auth/reset-request */
authRouter.post('/reset-request', async (req, res) => {
  // Always succeed to avoid enumeration (in local mode there is no mail server)
  res.json({ message: 'If that email is registered, a reset link has been sent.' });
});
