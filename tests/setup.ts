import '@testing-library/jest-dom/vitest';

// Phase 11 (Integrations) is the first phase with unit tests that import
// modules reading src/lib/env.ts at module scope (payments/stripe.ts,
// payments/razorpay.ts, notification-provider-real.ts). Vite/Vitest already
// populates process.env from .env for plain server vars (DATABASE_URL,
// REDIS_URL, ...), but @t3-oss/env-nextjs validates its "client" section
// (NEXT_PUBLIC_APP_URL) against process.env directly — something only
// Next's own dev/build process guarantees, not a bare vitest run. Without
// this fallback, importing those modules throws before any test body runs.
process.env.NEXT_PUBLIC_APP_URL ??= 'http://localhost:3000';
