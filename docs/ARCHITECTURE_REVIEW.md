# Economics Studies — Architecture Review

**Date:** 8 December 2026 (Asia/Dhaka)

## Current architecture

```mermaid
flowchart TD
  Browser[Browser: public, student, admin UI]
  Next[Next.js App Router: Server and Client Components]
  Routes[Route handlers: auth, courses, learning, payments, admin]
  Services[lib services: auth, course, payment, assignment, learning, storage]
  Prisma[Prisma 7 adapters]
  PG[(PostgreSQL / Neon)]
  S3[(Neon Object Storage / S3-compatible)]
  Drive[Google Drive public sharing links]
  SMTP[SMTP email]
  Gateway[SSLCOMMERZ]
  Gemini[Google Gemini API]
  Cron[Vercel cron + Node instrumentation timer]
  Browser --> Next
  Next --> Routes
  Routes --> Services
  Services --> Prisma --> PG
  Services --> S3
  Services --> Drive
  Services --> SMTP
  Routes --> Gateway
  Routes --> Gemini
  Cron --> Routes
```

The code is a modular monolith: Next.js owns the UI and HTTP API, while `lib/` contains domain and integration helpers. This is a reasonable baseline for a small learning platform and should be preserved until measurements show a need to split components or move jobs.

## Main boundaries

| Concern | Location | Notes |
|---|---|---|
| Routes and rendering | `app/` | App Router pages plus route handlers. Many routes are dynamic because they use cookies/database state. |
| Interactive UI | `components/` | Shared navigation, course player, admin editors, payment forms, notifications, and UI primitives. |
| Domain services | `lib/` | Auth, course stores, progress, grading, payment workflows, storage, schedules, notifications, localization, Gemini calls. |
| Database model | `prisma/schema.prisma`, `prisma/migrations/` | Relational PostgreSQL core with some JSONB content/configuration fields. |
| Runtime and hosting | `instrumentation.ts`, `instrumentation-node.ts`, `next.config.mjs`, `vercel.json` | Startup notification interval plus a daily configured cron. |
| Operational guide | `ADMIN_SETUP.md`, `.env.example` | Documents local/bootstrap admin, payment modes, storage, SMTP, deployment needs. |

## Important data flows

### Authentication

1. Login validates input and applies an in-process email rate limit.
2. Password is compared with bcrypt hash.
3. `createUserSession()` serializes device-limit changes with a row lock, stores a SHA-256 session token hash, and returns a random bearer token.
4. The token is set in an HttpOnly/SameSite cookie; admin routes check `getCurrentUser()` and role server-side.

### Course enrollment and payments

1. Student selects a public course and submits a manual payment request or starts a gateway session.
2. Server rechecks enrollment state, price/reference, account role, and existing enrollment.
3. Gateway callbacks query the provider and verify transaction, amount, currency, status, and risk.
4. Payment review remains a separate admin action; approved review is responsible for enrollment.

### Protected learning files

1. Admin upload validates file type/size and stores it in configured object storage (or local persistent disk outside serverless).
2. A `StoredAsset` row records metadata.
3. `/api/materials/[filename]` requires a logged-in user and course ID, checks enrollment/admin permission, checks course attachment and release time, then serves with private/no-store.

### Notification delivery

`instrumentation-node.ts` starts an in-process 30-second interval. A protected cron route can also dispatch notifications. The deployed Vercel cron schedule is daily, while the guide says per-minute operation is needed. This is a deployment-boundary mismatch, not merely an email copy issue.

## Design assessment

### Strengths

- Clear App Router and service-layer shape, with no need for an immediate microservice rewrite.
- Server-side authorization is explicit in reviewed admin and protected-file handlers.
- Payment integrity has provider verification and a distinct human review gate.
- The schema uses foreign keys and uniqueness for core relationships such as enrollments and payments.
- Object storage is abstracted behind `lib/object-storage.ts`, giving a reasonable portability boundary.
- Shared English/Bengali message dictionaries and locale cookie exist.

### Constraints and coupling

- `app/layout.tsx` forces dynamic rendering and reads database-backed branding settings for every route, coupling all rendering to DB availability.
- Course content and landing configuration use JSONB; some course and assignment operations fetch/store whole collections. This can be appropriate at current scale but needs volume/query evidence before further growth.
- `lib/request-guards.ts` and AI-specific throttling are process-local, which conflicts with horizontally scaled serverless execution.
- Notification jobs are tied to process lifetime or an external scheduler; the current Vercel schedule does not meet the stated cadence.
- The AI route constructs broad context by loading many platform datasets, potentially increasing latency and cost as the catalog grows.
- The codebase has multiple polling intervals for notifications/admin updates/reviews; these should be reviewed as a measured request load, not removed indiscriminately.

## Recommended target evolution

1. Keep the modular monolith and preserve routes/API compatibility.
2. Add explicit domain transaction boundaries for operations that must be atomic: reset token redemption, assignment submission, payment decision plus enrollment.
3. Move shared rate limits to a serverless-safe atomic store already available in the hosting stack or use platform edge controls; avoid adding paid infrastructure without approval.
4. Use one durable scheduler strategy with idempotent workers and observable retries.
5. Instrument request duration, DB calls, external calls, queue/cron outcomes, and AI token/cost metadata without logging user prompts or secrets by default.
6. Normalize only the data that needs indexed filtering, pagination, concurrency, or independent editing. Preserve existing JSON while a backfill is verified; avoid a wholesale schema rewrite.
7. Establish representative dataset and browser baselines before optimizing rendering or indexes.

## Environment and operations boundary

`.env.example` names database, admin bootstrap, SMTP, public URL, cron, Android SMS, SSLCOMMERZ, Gemini, and S3-compatible storage variables. Actual `.env.local` values were not printed or included in this review. `ADMIN_SETUP.md` documents production storage requirements and notes that ephemeral filesystems cannot persist uploads.
