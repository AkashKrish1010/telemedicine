import { Router, type Request, type Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, parseBody } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { doctorApprovalSchema } from '@telemed/schemas';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

/** GET /api/admin/overview — dashboard stats (computed live, never hardcoded) */
adminRouter.get('/overview', async (_req: Request, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const [patients, doctors, pendingDoctors, appts, paidInvoices, openDefects] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'patient'),
      supabase.from('doctors').select('id', { count: 'exact', head: true }).eq('approval_status', 'APPROVED'),
      supabase.from('doctors').select('id', { count: 'exact', head: true }).eq('approval_status', 'PENDING'),
      supabase.from('appointments').select('id, status, slot_start'),
      supabase.from('invoices').select('amount, status').eq('status', 'PAID'),
      supabase.from('defects').select('id, status'),
    ]);

    const apptRows = appts.data ?? [];
    const paidRows = paidInvoices.data ?? [];

    res.json({
      counts: {
        patients: patients.count ?? 0,
        doctors: doctors.count ?? 0,
        pendingDoctors: pendingDoctors.count ?? 0,
        appointments: apptRows.length,
      },
      appointmentsByStatus: apptRows.reduce<Record<string, number>>((acc, a) => {
        acc[a.status] = (acc[a.status] ?? 0) + 1;
        return acc;
      }, {}),
      revenue: paidRows.reduce((sum, i) => sum + (i.amount ?? 0), 0),
      openDefects: (openDefects.data ?? []).filter((d) => !['CLOSED', 'REJECTED'].includes(d.status)).length,
    });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/admin/users — all profiles */
adminRouter.get('/users', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('profiles')
      .select('id, email, role, display_name, created_at');
    if (typeof req.query.role === 'string' && req.query.role) query = query.eq('role', req.query.role);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) return serverError(res, error);
    res.json({ users: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/admin/pending-doctors */
adminRouter.get('/pending-doctors', async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('doctors')
      .select(`
        id, specialization, license_number, years_experience, consult_fee, bio, approval_status,
        profiles!inner(id, display_name, email, phone)
      `)
      .eq('approval_status', 'PENDING');
    if (error) return serverError(res, error);
    res.json({ doctors: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** PUT /api/admin/doctors/:id/approval — approve/reject (schema-validated) */
adminRouter.put('/doctors/:id/approval', async (req, res) => {
  try {
    const parsed = parseBody(res, doctorApprovalSchema, { doctorId: req.params.id, approve: req.body?.approve });
    if (!parsed) return;

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('doctors')
      .update({ approval_status: parsed.approve ? 'APPROVED' : 'REJECTED' })
      .eq('id', parsed.doctorId);
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: parsed.approve ? 'DOCTOR_APPROVED' : 'DOCTOR_REJECTED',
      resourceType: 'doctor',
      resourceId: parsed.doctorId,
    });

    res.json({ message: `Doctor ${parsed.approve ? 'approved' : 'rejected'}` });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/admin/audit-logs — filterable */
adminRouter.get('/audit-logs', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('audit_logs')
      .select('id, user_id, role, action, resource_type, resource_id, metadata, occurred_at, profiles(display_name)')
      .order('occurred_at', { ascending: false })
      .limit(500);

    if (typeof req.query.action === 'string' && req.query.action) query = query.eq('action', req.query.action);
    if (typeof req.query.role === 'string' && req.query.role) query = query.eq('role', req.query.role);
    if (typeof req.query.userId === 'string' && req.query.userId) query = query.eq('user_id', req.query.userId);
    if (typeof req.query.from === 'string' && req.query.from) query = query.gte('occurred_at', req.query.from);
    if (typeof req.query.to === 'string' && req.query.to) query = query.lte('occurred_at', req.query.to);

    const { data, error } = await query;
    if (error) return serverError(res, error);
    res.json({ logs: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/admin/analytics — appointment + revenue trend */
adminRouter.get('/analytics', async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const [appts, invoices, logins] = await Promise.all([
      supabase.from('appointments').select('slot_start, status'),
      supabase.from('invoices').select('amount, status, paid_at'),
      supabase.from('audit_logs').select('action, occurred_at').eq('action', 'LOGIN'),
    ]);

    const byWeek: Record<string, { appointments: number; revenue: number; logins: number }> = {};
    const weekOf = (iso: string) => {
      const d = new Date(iso);
      const day = (d.getDay() + 6) % 7; // Monday start
      d.setDate(d.getDate() - day);
      return d.toISOString().slice(0, 10);
    };

    for (const a of appts.data ?? []) {
      const w = (byWeek[weekOf(a.slot_start)] ??= { appointments: 0, revenue: 0, logins: 0 });
      w.appointments += 1;
    }
    for (const i of invoices.data ?? []) {
      if (i.status === 'PAID' && i.paid_at) {
        const w = (byWeek[weekOf(i.paid_at)] ??= { appointments: 0, revenue: 0, logins: 0 });
        w.revenue += i.amount ?? 0;
      }
    }
    for (const l of logins.data ?? []) {
      const w = (byWeek[weekOf(l.occurred_at)] ??= { appointments: 0, revenue: 0, logins: 0 });
      w.logins += 1;
    }

    res.json({
      weekly: Object.entries(byWeek)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([week, v]) => ({ week, ...v })),
    });
  } catch (err) {
    serverError(res, err);
  }
});
