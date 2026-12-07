# Runtime Baseline

**Date:** 8 December 2026 (Asia/Dhaka)
**Environment:** Local repository and the `.env.local` configuration, values redacted. No credentials were printed.

## Commands and results

| Command | Result |
|---|---|
| `npx tsc --noEmit` | Exit 0 before code changes and after first Phase 2 batch. |
| `npm run lint` | Exit 0 before and after first batch. |
| `npm test` | Initial: 25 passed, 0 failed. After body/media regression tests: 33 passed, 0 failed. |
| `npx prisma validate --config prisma7.config.ts` | Exit 0; schema valid. |
| `npm audit --omit=dev` | Initial: 1 high advisory (`cross-spawn@7.1.0`, GHSA-w3gc-668g-rf8f). Dry run showed a single update to 7.1.2; `npm audit fix` changed one package and reported 0 vulnerabilities. |
| `npm audit` | Passed after dependency update; 0 vulnerabilities. |
| `npm run build` | Passed after expanded route integration; optimized route table printed. |
| Assignment duplicate aggregate | Read-only transaction; 0 duplicate `(assignment_id, student_id)` pairs and 0 extra rows in the configured DB snapshot. No row-level output. |

## Build route-size sample

Both passing builds reported shared First Load JS 103 kB. Sample routes: `/courses` 9.32 kB route / 185 kB First Load JS; `/admin` 47.8 kB / 233 kB; `/books` 176 B / 112 kB; `/about` 4.88 kB / 131 kB. Reported route sizes were unchanged after the first code batch. These are build-reported JS sizes, not transfer timings, LCP, or Core Web Vitals.

## Environment presence (boolean only)

- Non-empty locally: database URLs, admin bootstrap fields, gateway credentials, Gemini key, SMTP host, and S3-compatible storage values.
- Empty locally: `SITE_URL`, `CRON_SECRET`.
- Not configured: Android SMS webhook secret.
- Presence checks do not validate credentials, endpoint reachability, branch identity, production environment, or security policy. No live gateway request was made.

## Browser/runtime limitations

Read-only requests to the known public Vercel origin returned HTTP 200 for `/courses`, `/books`, `/about`, `/login`, and `/signup`. Those pages returned `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`; the origin returned HSTS and no CSP header. This verifies basic server responses/headers only. No installed browser executable or Playwright test package was found; screenshots, browser console, network waterfalls, keyboard/focus behavior, screen-reader output, viewport rendering, and contrast remain unverified. The local production server was not started because application instrumentation starts a notification worker, which could create external email side effects.

## Reproducibility

Run from repository root with Node 22.12+ and package lock installed:

```powershell
npx tsc --noEmit
npm run lint
npm test
npx prisma validate --config prisma7.config.ts
npm audit --omit=dev
npm run build
```

Do not use production credentials for E2E mutations. Use a disposable/staging database for reset, payment, enrollment, assignment, and admin route tests.
