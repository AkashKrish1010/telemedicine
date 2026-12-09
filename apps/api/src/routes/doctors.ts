import { Router, type Request, type Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, notFound, badRequest, forbidden } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';

export const doctorsRouter = Router();

/** GET /api/doctors — public list with optional filters */
doctorsRouter.get('/', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('doctors')
      .select(`
        id,
        specialization,
        license_number,
        years_experience,
        consult_fee,
        bio,
        approval_status,
        profiles!inner(id, display_name, email)
      `)
      .eq('approval_status', 'APPROVED');

    if (typeof req.query.specialty === 'string' && req.query.specialty.trim()) {
      query = query.ilike('specialization', `%${req.query.specialty.trim()}%`);
    }
    const { data, error } = await query.order('id');
    if (error) return serverError(res, error);
    res.json({ doctors: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/doctors/:id — single doctor profile */
doctorsRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('doctors')
      .select(`
        id,
        specialization,
        license_number,
        years_experience,
        consult_fee,
        bio,
        approval_status,
        profiles!inner(id, display_name, email, phone)
      `)
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Doctor not found');
    res.json({ doctor: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/doctors/:id/schedules — available slots for a date range */
doctorsRouter.get('/:id/schedules', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', req.params.id)
      .eq('is_active', true);
    if (error) return serverError(res, error);
    res.json({ schedules: data ?? [] });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/doctors/:id/booked-slots — active slot timestamps for availability UI */
doctorsRouter.get('/:id/booked-slots', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('appointments')
      .select('slot_start, status')
      .eq('doctor_id', req.params.id)
      .not('status', 'in', '("CANCELLED","REJECTED")');
    if (error) return serverError(res, error);
    const bookedSlots = (data ?? []).map((a: { slot_start: string }) => a.slot_start);
    res.json({ bookedSlots });
  } catch (err) {
    serverError(res, err);
  }
});

/** PUT /api/doctors/:id/approve — admin only */
doctorsRouter.put(
  '/:id/approve',
  requireAuth,
  requireRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const { approve } = req.body;
      if (typeof approve !== 'boolean') return badRequest(res, '"approve" must be a boolean');

      const supabase = getSupabaseAdmin();
      const { data: existing } = await supabase
        .from('doctors')
        .select('id')
        .eq('id', req.params.id)
        .single();
      if (!existing) return notFound(res, 'Doctor not found');

      const { error } = await supabase
        .from('doctors')
        .update({ approval_status: approve ? 'APPROVED' : 'REJECTED' })
        .eq('id', req.params.id);
      if (error) return serverError(res, error);

      await writeAudit({
        userId: req.user!.id,
        role: req.user!.role,
        action: approve ? 'DOCTOR_APPROVED' : 'DOCTOR_REJECTED',
        resourceType: 'doctor',
        resourceId: req.params.id,
        metadata: { actingAdmin: req.user!.id },
      });

      res.json({ message: `Doctor ${approve ? 'approved' : 'rejected'} successfully` });
    } catch (err) {
      serverError(res, err);
    }
  },
);

/** GET /api/doctors/:id/schedule-manage — doctor updates own availability */
doctorsRouter.put(
  '/:id/schedule',
  requireAuth,
  requireRole('doctor'),
  async (req: Request, res: Response) => {
    try {
      if (req.user!.id !== req.params.id) return forbidden(res, 'Forbidden');

      const slots: Array<{
        day_of_week: number;
        start_time: string;
        end_time: string;
      }> = req.body?.slots;
      if (!Array.isArray(slots)) return badRequest(res, '"slots" must be an array');

      const supabase = getSupabaseAdmin();
      // Replace schedule atomically
      await supabase.from('doctor_schedules').delete().eq('doctor_id', req.user!.id);
      if (slots.length) {
        const { error } = await supabase.from('doctor_schedules').insert(
          slots.map((s) => ({
            doctor_id: req.user!.id,
            day_of_week: s.day_of_week,
            start_time: s.start_time,
            end_time: s.end_time,
            is_active: true,
          })),
        );
        if (error) return serverError(res, error);
      }

      res.json({ message: 'Schedule updated' });
    } catch (err) {
      serverError(res, err);
    }
  },
);
