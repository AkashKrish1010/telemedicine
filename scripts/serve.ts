/**
 * Unified server:  static production build + API routes on the same port.
 * Run with: npx tsx scripts/serve.ts
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { healthRouter } from '../apps/api/src/routes/health.js';
import { authRouter }   from '../apps/api/src/routes/auth.js';
import { doctorsRouter } from '../apps/api/src/routes/doctors.js';
import { appointmentsRouter } from '../apps/api/src/routes/appointments.js';
import { consentsRouter } from '../apps/api/src/routes/consents.js';
import { ehrRouter } from '../apps/api/src/routes/ehr.js';
import { prescriptionsRouter } from '../apps/api/src/routes/prescriptions.js';
import { paymentsRouter } from '../apps/api/src/routes/payments.js';
import { fhirRouter } from '../apps/api/src/routes/fhir.js';
import { adminRouter } from '../apps/api/src/routes/admin.js';
import { testingRouter } from '../apps/api/src/routes/testing.js';

const app = express();
const PORT = Number(process.env.SERVE_PORT ?? 8080);
const DIST = path.resolve('apps/web/dist');

app.disable('x-powered-by');
app.use(cors({ origin: '*', credentials: true }));
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      (req as any).rawBody = buf;
    },
  }),
);

// API routes
app.use('/api',           healthRouter);
app.use('/api/auth',      authRouter);
app.use('/api/doctors',   doctorsRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/consents',  consentsRouter);
app.use('/api/ehr',       ehrRouter);
app.use('/api/prescriptions', prescriptionsRouter);
app.use('/api/payments',  paymentsRouter);
app.use('/api/fhir',      fhirRouter);
app.use('/api/admin',     adminRouter);
app.use('/api/testing',   testingRouter);

// Static SPA — all unknown paths get index.html (React Router handles them)
app.use(express.static(DIST));
app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')));

// Error handler
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[serve] unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`MediConnect running on http://0.0.0.0:${PORT}`);
});
