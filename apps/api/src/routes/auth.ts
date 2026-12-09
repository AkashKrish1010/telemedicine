import { Router, type Request, type Response } from 'express';
import {
  loginSchema,
  patientRegisterSchema,
  doctorRegisterSchema,
} from '@telemed/schemas';
import { getSupabaseAdmin, supabaseAnonKey, supabaseUrl } from '../lib/supabase.js';
import { badRequest, parseBody, serverError, unauthorized, forbidden } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { createClient } from '@supabase/supabase-js';

export const authRouter = Router();

/** POST /api/auth/register — patient or doctor */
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

    // 1. Create the auth user (email confirmation disabled for capstone demo speed; enable later if desired)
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

    // 2. Profile row
    const { error: profileErr } = await supabase.from('profiles').insert({
      id: userId,
      email: data.email,
      role: data.role,
      display_name: data.fullName,
      phone: data.phone,
    });
    if (profileErr) {
      await supabase.auth.admin.deleteUser(userId);
      return serverError(res, profileErr);
    }

    // 3. Role-specific row
    if (data.role === 'patient') {
      const { error: patientErr } = await supabase.from('patients').insert({
        id: userId,
        date_of_birth: data.dateOfBirth,
        gender: data.gender,
        blood_type: data.bloodType,
      });
      if (patientErr) {
        await supabase.auth.admin.deleteUser(userId);
        return serverError(res, patientErr);
      }
    } else {
      const { error: doctorErr } = await supabase.from('doctors').insert({
        id: userId,
        specialization: data.specialization,
        license_number: data.licenseNumber,
        years_experience: data.yearsExperience,
        consult_fee: data.consultFee,
        bio: data.bio,
        approval_status: 'PENDING',
      });
      if (doctorErr) {
        await supabase.auth.admin.deleteUser(userId);
        return serverError(res, doctorErr);
      }
    }

    await writeAudit({
      userId,
      role: data.role,
      action: data.role === 'patient' ? 'REGISTER_PATIENT' : 'REGISTER_DOCTOR',
      resourceType: 'user',
      resourceId: userId,
    });

    res.status(201).json({
      message:
        data.role === 'doctor'
          ? 'Registration successful. Your account awaits administrator approval before you can log in.'
          : 'Registration successful. You can now log in.',
      userId,
    });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/auth/login — returns Supabase session tokens */
authRouter.post('/login', async (req, res) => {
  try {
    const parsed = parseBody(res, loginSchema, req.body);
    if (!parsed) return;

    // Use an anon client so password grant is validated by Supabase Auth itself
    const anon = createClient(supabaseUrl(), supabaseAnonKey());
    const { data, error } = await anon.auth.signInWithPassword({
      email: parsed.email,
      password: parsed.password,
    });
    if (error || !data.session) {
      await writeAudit({
        userId: null,
        role: null,
        action: 'LOGIN_FAILED',
        resourceType: 'user',
        metadata: { email: parsed.email, reason: error?.message ?? 'unknown' },
      });
      return unauthorized(res, 'Invalid email or password');
    }

    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, display_name')
      .eq('id', data.user.id)
      .single();

    if (!profile) return unauthorized(res, 'No profile for this account');

    // Doctors cannot log in until approved
    if (profile.role === 'doctor') {
      const { data: doctor } = await supabase
        .from('doctors')
        .select('approval_status')
        .eq('id', data.user.id)
        .single();
      if (doctor && doctor.approval_status !== 'APPROVED') {
        return forbidden(res, `Your doctor account is ${doctor.approval_status.toLowerCase()}. Please wait for administrator approval.`);
      }
    }

    await writeAudit({
      userId: data.user.id,
      role: profile.role,
      action: 'LOGIN',
      resourceType: 'user',
      resourceId: data.user.id,
    });

    res.json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
      user: {
        id: data.user.id,
        email: data.user.email,
        role: profile.role,
        fullName: profile.display_name,
      },
    });
  } catch (err) {
    serverError(res, err);
  }
});

// import forbidden — already imported above at top of file

/** POST /api/auth/logout */
authRouter.post('/logout', async (req, res) => {
  const token = req.headers.authorization?.slice(7);
  if (token) {
    const supabase = getSupabaseAdmin();
    try {
      const { data } = await supabase.auth.getUser(token);
      if (data.user) {
        await writeAudit({
          userId: data.user.id,
          role: null,
          action: 'LOGOUT',
          resourceType: 'user',
          resourceId: data.user.id,
        });
      }
    } catch {
      /* token already invalid — treat as logged out */
    }
  }
  res.json({ message: 'Logged out' });
});

/** POST /api/auth/refresh */
authRouter.post('/refresh', async (req, res) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (typeof refreshToken !== 'string' || !refreshToken) {
      return badRequest(res, 'refreshToken is required');
    }
    const anon = createClient(supabaseUrl(), supabaseAnonKey());
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) return unauthorized(res, 'Session expired. Please log in again.');
    res.json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
    });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/auth/reset-request */
authRouter.post('/reset-request', async (req, res) => {
  try {
    const email = req.body?.email;
    if (typeof email !== 'string' || !email.includes('@')) {
      return badRequest(res, 'A valid email is required');
    }
    const anon = createClient(supabaseUrl(), supabaseAnonKey());
    await anon.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.APP_URL ?? 'http://localhost:5173'}/reset-password`,
    });
    // Always the same response to avoid account enumeration
    res.json({ message: 'If that email is registered, a reset link has been sent.' });
  } catch (err) {
    serverError(res, err);
  }
});
