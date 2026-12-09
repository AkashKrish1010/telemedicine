// Vercel Serverless Function entry point.
// The build step (vercel-build) compiles the TypeScript API into apps/api/dist/index.js
// This file re-exports its default export (the Express app) so Vercel can serve it.
export { default } from '../apps/api/dist/index.js';
