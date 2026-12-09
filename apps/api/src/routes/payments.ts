import { Router, type Request, type Response } from 'express';
import { createPaymentIntentSchema } from '@telemed/schemas';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, notFound, forbidden, badRequest, parseBody } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';

export const paymentsRouter = Router();

paymentsRouter.use(requireAuth);

/** GET /api/payments/invoices — role-filtered invoices */
paymentsRouter.get('/invoices', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user!;

    if (user.role === 'doctor') {
      // Doctor sees invoices for their own appointments
      const { data: appts } = await supabase
        .from('appointments')
        .select('id, slot_start')
        .eq('doctor_id', user.id);
      const ids = (appts ?? []).map((a: { id: string }) => a.id);
      const { data: invoices, error } = ids.length
        ? await supabase
            .from('invoices')
            .select('id, appointment_id, patient_id, amount, status, paid_at, created_at, appointment:appointments!invoices_appointment_id_fkey(id, slot_start)')
            .in('appointment_id', ids)
            .order('created_at', { ascending: false })
        : { data: [], error: null };
      if (error) return serverError(res, error);
      return res.json({ invoices });
    }

    let query = supabase.from('invoices').select(`
      id, appointment_id, patient_id, amount, status, paid_at, created_at,
      appointment:appointments!invoices_appointment_id_fkey(id, slot_start)
    `);
    if (user.role === 'patient') query = query.eq('patient_id', user.id);

    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) return serverError(res, error);
    res.json({ invoices: data });
  } catch (err) {
    serverError(res, err);
  }
});

/**
 * POST /api/payments/intent — creates a Stripe PaymentIntent in TEST mode.
 * If Stripe keys are absent (sandbox mode), returns a simulated intent so the
 * payment flow is fully demonstrable without a Stripe account.
 */
paymentsRouter.post('/intent', requireRole('patient'), async (req, res) => {
  try {
    const body = parseBody(res, createPaymentIntentSchema, req.body);
    if (!body) return;

    const supabase = getSupabaseAdmin();
    const { data: invoice } = await supabase
      .from('invoices')
      .select('*')
      .eq('id', body.invoiceId)
      .single();
    if (!invoice) return notFound(res, 'Invoice not found');
    if (invoice.patient_id !== req.user!.id) return forbidden(res);
    if (invoice.status === 'PAID') return badRequest(res, 'Invoice already paid');

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (stripeKey && stripeKey.startsWith('sk_test_')) {
      const stripe = (await import('stripe')).default;
      const client = new stripe(stripeKey);
      const intent = await client.paymentIntents.create({
        amount: Math.round(invoice.amount * 100),
        currency: 'inr',
        metadata: { invoiceId: invoice.id, patientId: req.user!.id },
        automatic_payment_methods: { enabled: true },
      });
      await supabase
        .from('invoices')
        .update({ stripe_payment_intent_id: intent.id })
        .eq('id', invoice.id);

      await writeAudit({
        userId: req.user!.id,
        role: req.user!.role,
        action: 'PAYMENT_INITIATED',
        resourceType: 'invoice',
        resourceId: invoice.id,
        metadata: { gateway: 'stripe_test', intentId: intent.id, amount: invoice.amount },
      });

      return res.json({ mode: 'stripe_test', clientSecret: intent.client_secret, invoiceId: invoice.id });
    }

    // Sandbox gateway (TEST): deterministic simulated intent
    const intentId = `pi_sandbox_${Date.now()}`;
    await supabase
      .from('invoices')
      .update({ stripe_payment_intent_id: intentId })
      .eq('id', invoice.id);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'PAYMENT_INITIATED',
      resourceType: 'invoice',
      resourceId: invoice.id,
      metadata: { gateway: 'sandbox_test', intentId, amount: invoice.amount },
    });

    res.json({ mode: 'sandbox_test', clientSecret: `${intentId}_secret_test`, invoiceId: invoice.id, amount: invoice.amount });
  } catch (err) {
    serverError(res, err);
  }
});

/**
 * POST /api/payments/confirm — sandbox confirmation OR manual confirm after
 * Stripe Elements success (in the capstone, the client calls this with the intent id;
 * in production the webhook below is the source of truth).
 */
paymentsRouter.post('/confirm', requireRole('patient'), async (req, res) => {
  try {
    const invoiceId = req.body?.invoiceId;
    const intentId = req.body?.paymentIntentId;
    if (typeof invoiceId !== 'string' || typeof intentId !== 'string') {
      return badRequest(res, 'invoiceId and paymentIntentId are required');
    }

    const supabase = getSupabaseAdmin();
    const { data: invoice } = await supabase
      .from('invoices')
      .select('*')
      .eq('id', invoiceId)
      .single();
    if (!invoice) return notFound(res, 'Invoice not found');
    if (invoice.patient_id !== req.user!.id) return forbidden(res);
    if (invoice.stripe_payment_intent_id !== intentId) {
      return badRequest(res, 'Payment intent does not match this invoice');
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    let verified = false;

    if (invoice.stripe_payment_intent_id.startsWith('pi_') && !invoice.stripe_payment_intent_id.startsWith('pi_sandbox_') && stripeKey) {
      const stripe = (await import('stripe')).default;
      const client = new stripe(stripeKey);
      const intent = await client.paymentIntents.retrieve(intentId);
      verified = intent.status === 'succeeded';
    } else {
      // Sandbox: the "test card" always succeeds
      verified = true;
    }

    if (!verified) return badRequest(res, 'Payment has not succeeded yet');

    await supabase
      .from('invoices')
      .update({ status: 'PAID', paid_at: new Date().toISOString() })
      .eq('id', invoiceId);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'PAYMENT_COMPLETED',
      resourceType: 'invoice',
      resourceId: invoiceId,
      metadata: { amount: invoice.amount, intentId },
    });

    res.json({ message: 'Payment successful', invoiceId });
  } catch (err) {
    serverError(res, err);
  }
});

/**
 * POST /api/payments/webhook — Stripe webhook (no auth; signature-verified).
 * Raw body is required for signature verification.
 */
paymentsRouter.post('/webhook', async (req, res) => {
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!stripeKey || !webhookSecret) {
      return res.status(501).json({ error: 'Stripe not configured' });
    }

    const stripe = (await import('stripe')).default;
    const client = new stripe(stripeKey);

    const signature = req.headers['stripe-signature'] as string | undefined;
    if (!signature) return badRequest(res, 'Missing stripe-signature header');

    let event;
    try {
      const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
      event = client.webhooks.constructEvent(raw ?? req.body, signature, webhookSecret);
    } catch {
      return res.status(400).json({ error: 'Invalid signature' });
    }

    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object as { id: string; metadata?: Record<string, string> };
      const invoiceId = intent.metadata?.invoiceId;
      if (invoiceId) {
        const supabase = getSupabaseAdmin();
        await supabase
          .from('invoices')
          .update({ status: 'PAID', paid_at: new Date().toISOString() })
          .eq('id', invoiceId);
        await writeAudit({
          userId: null,
          role: 'system',
          action: 'PAYMENT_COMPLETED',
          resourceType: 'invoice',
          resourceId: invoiceId,
          metadata: { intentId: intent.id, via: 'webhook' },
        });
      }
    }
    res.json({ received: true });
  } catch (err) {
    serverError(res, err);
  }
});
