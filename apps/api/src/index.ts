import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { doctorsRouter } from './routes/doctors.js';
import { appointmentsRouter } from './routes/appointments.js';
import { consentsRouter } from './routes/consents.js';
import { ehrRouter } from './routes/ehr.js';
import { prescriptionsRouter } from './routes/prescriptions.js';
import { paymentsRouter } from './routes/payments.js';
import { fhirRouter } from './routes/fhir.js';
import { adminRouter } from './routes/admin.js';
import { testingRouter } from './routes/testing.js';

const app = express();

app.disable('x-powered-by');
app.use(
  cors({
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(','),
    credentials: true,
  }),
);

// Keep the raw body available for Stripe webhook signature verification
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      (req as unknown as { rawBody?: Buffer }).rawBody = buf;
    },
  }),
);

app.use('/api', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/doctors', doctorsRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/consents', consentsRouter);
app.use('/api/ehr', ehrRouter);
app.use('/api/prescriptions', prescriptionsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/fhir', fhirRouter);
app.use('/api/admin', adminRouter);
app.use('/api/testing', testingRouter);

app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[api] unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.API_PORT ?? 3001);

// Local dev: listen. On Vercel the default export is used as a serverless handler.
if (process.env.VERCEL !== '1') {
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

export default app;
