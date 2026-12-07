# Economics Studies — Complete System Audit

**Audit date:** 8 December 2026 (Asia/Dhaka)
**Scope:** Repository/code review plus read-only duplicate aggregate and public route/header fetches. No production rows/settings were changed. No live payment, destructive, or load tests were performed.

## Executive summary

Economics Studies is a substantial Next.js App Router learning platform. It has PostgreSQL/Prisma persistence, server-side sessions, instructor-scoped course management, assignments, quizzes, payments, book orders, protected learning files, notifications, Bengali/English support, and a Gemini-based tutor. The reviewed code shows purposeful access checks, payment review gates, file ownership checks, unique constraints, and explicit upload validation in several important paths.

The clearest operational mismatch is notification scheduling: `vercel.json` invokes the notification cron daily, while the setup guide requires per-minute processing, and a separate Node process timer runs every 30 seconds only while a persistent Node.js instance is alive. The clearest security/availability limitation is that abuse controls are held in process memory, so they do not provide a reliable shared limit across serverless instances or restarts. Other findings below are verified from code; suggested improvements are not claims that a vulnerability has been exploited.

No broad redesign or database change is recommended before production deployment details, browser behavior, and data/query baselines are measured.

## System overview

- **Web framework:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Radix/shadcn-style UI components.
- **Persistence:** PostgreSQL using Prisma 7 adapters; Neon pooled URL is used by the app when the hostname is Neon, and upload storage can use Neon Object Storage through an S3-compatible SDK.
- **Authentication:** Custom email/password authentication with bcrypt hashes, hashed session tokens, database-backed sessions, role checks, device cookies, and student account states.
- **Learning:** Courses, enrollments, lesson progress, quizzes, assignments/submissions, reviews, lesson Q&A, certificates, calendars, and notifications.
- **Payments:** Manual requests, Android SMS receipt matching, SSLCOMMERZ verification, admin review, course enrollment, and book orders.
- **AI:** Gemini API is called server-side. The tutor composes site/course context and recent conversation before sending a request.
- **Deploy/runtime:** Vercel configuration exists, but some features explicitly require persistent Node.js execution and persistent storage.

## Findings

Severity reflects likely impact if the reviewed condition applies to production. Complexity: S (small), M (medium), L (large). Regression risk reflects implementation risk, not current severity.

| ID | Severity | Finding and evidence | Impact / recommendation | Complexity / regression risk / verification |
|---|---|---|---|---|
| A-01 | **High** | Notification scheduling is configured inconsistently. `vercel.json` schedules the legacy `/api/cron/notifications` Cron Job daily. `ADMIN_SETUP.md` expects per-minute processing; `instrumentation-node.ts` also starts a 30-second timer that is not durable on standard ephemeral functions. Actual production plan/runtime is unavailable. | Time-sensitive reminders/cleanup can be delayed. Evaluate persistent host worker vs current Vercel Schedules beta/plan limits; do not change production scheduler until runtime and cost are confirmed. Add durable claims/retry/recovery before overlapping invocations. | M / Medium / staging cadence, retry, duplicate and failure tests. |
| A-02 | **High** | Rate limits are process-local. `lib/request-guards.ts` stores counters in a module `Map`; `app/api/assistant/route.ts` keeps a separate per-user map. | Limits reset on process restart and are not coordinated across serverless instances; login, registration, reset, and Gemini abuse controls can be bypassed by routing across instances. Move limits to a shared atomic store or provider edge control; bound input before parsing where possible. | M / Medium / multi-instance staging tests and concurrent request checks. |
| A-03 | **Closed — existing protection verified** | `AssignmentSubmission` already has `@@unique([assignmentId, studentId])` in `prisma/schema.prisma`; `lib/assignment-store.ts` checks the generated compound key and converts Prisma `P2002` conflicts into `duplicate`. A read-only aggregate query against the configured database returned 0 duplicate pairs / 0 extra rows. | No schema change is needed. A database-backed concurrent route test is still desirable in an isolated test database. | Model/store/source verified; aggregate was read-only. Test DB concurrency remains unverified. |
| A-04 | **Medium** | `app/layout.tsx` exports `dynamic = 'force-dynamic'`, reads the locale cookie, and loads landing settings for every route. | This prevents static rendering/caching opportunities even for public pages and adds a database-backed settings read to the root layout. Measure route timings first; consider static/public boundaries or request-scoped deduplication without caching personalized responses. | M / Medium / compare build output and repeatable browser traces. |
| A-05 | **Medium** | The Gemini tutor's `getStudyContext()` in `app/api/assistant/route.ts` loads public courses, user enrollments, payment settings/review mode, the landing page, all assignments, and recent announcements. It also performs `getCourseLearningPlan()` for each public course. The system instruction includes serialized context and conversation text. | Cost, latency, and context size grow with course/content volume; assignments may be loaded beyond what is needed for the user's question. Build a minimal, role-aware context and measure tokens/latency; preserve the current policy that private quiz answers are excluded. | M / Medium / compare payload, latency, token usage, and authorization cases. |
| A-06 | **Implemented for selected routes; remaining work** | `readBoundedJson()` now enforces streamed byte limits on login/register JSON, reset/forgot-password, suspension appeal, assistant, quiz, progress, lesson questions, reviews, payment/order, assignment submission, and live announcements. Tests cover absent and understated Content-Length. Multipart and remaining authenticated admin JSON routes retain previous behavior. | Selected endpoints return 413 on oversize and 400 on malformed/non-JSON input. Extend limits to remaining routes and framework-level multipart parsing; preserve provider webhook formats. | M / Medium / helper tests pass; route integration tests remain. |
| A-07 | **Implemented; concurrent DB verification pending** | `lib/password-reset.ts` now conditionally deletes an unexpired reset row with `DELETE … RETURNING` inside the same transaction as password update and session invalidation. | Competing requests should serialize at the row deletion; if a later DB write fails, transaction rollback preserves prior state. Prove behavior with two concurrent requests against a disposable PostgreSQL database; no such DB test was available. | M / Medium / build and helper checks; isolated DB concurrency test pending. |
| A-08 | **Medium** | Password policy is inconsistent: registration/reset require at least 10 characters, while login schema accepts 6 (`app/api/auth/login/route.ts`). | Existing users can still authenticate with legacy shorter passwords; if no legacy policy is intended, clarify whether migration/upgrade enforcement is needed. This is not proof that a short password exists. | S / Low / policy decision and login/reset regression checks. |
| A-09 | **Closed — no defect** | Reinspection confirms `app/api/auth/suspension-appeals/route.ts` rejects requests when `suspendedUntil` is absent or is at/before the current time (`409`), before creating an appeal. | The earlier audit statement was incorrect; no code change is needed. Preserve this guard and add regression coverage when route integration tests are available. | Verified by source review; runtime route test remains unrun. |
| A-10 | **Medium** | Object storage can fall back to `data/` on persistent local Node.js hosts (`lib/object-storage.ts`) and intentionally errors on Vercel/serverless if S3-compatible settings are missing. `ADMIN_SETUP.md` documents both. | New deployments without persistent object storage cannot upload assets; local disk may disappear on container replacement or scale-out. Validate required storage settings at startup and make the deployment mode explicit. | S / Low / staging upload/read/delete across restart. |
| A-11 | **Medium** | Course, assignment, and learning plans include JSON-backed data (`Course.data`, landing settings JSONB); assignment helpers load and rewrite arrays through stores. | This is simple at current scale but makes some filtering, pagination, and concurrency difficult to optimize; no query plan or production volume was available. Measure before selective normalization. | L / High / query plan, volume baseline, reversible migration/backfill plan. |
| A-12 | **Low** | `app/page.tsx` permanently redirects `/` to `/courses`; root metadata is generic and root `force-dynamic` applies globally. The checked pages expose limited explicit metadata (e.g. `/about` has title/description; `/books` has no page-specific metadata). | Landing behavior and SEO may not match product expectations; ensure canonical, localized metadata, sitemap, and social preview coverage. | S–M / Low / metadata crawl and search-preview checks. |
| A-13 | **Low** | Repository initially had six focused Node test modules and no visible Playwright/browser suite. This phase adds bounded-body and media helper tests (8 modules total); no browser E2E dependency/runtime is available. | Unit coverage improved, while user journeys, responsive behavior, and accessibility remain unguarded. Add browser automation after a stable staging setup. | M / Medium / staging browser journeys and CI. |

### Verified strengths

- Admin APIs generally perform server-side role checks, and course operations scope records by `ownerId` (`app/api/admin/courses/route.ts`, `app/api/assignments/route.ts`).
- Learning materials require authentication, enrollment, and attachment to an available lesson; file responses are marked private/no-store (`app/api/materials/[filename]/route.ts`).
- Assignment files check student ownership or instructor course ownership (`app/api/assignments/submissions/[id]/file/route.ts`).
- Gateway callbacks verify against SSLCOMMERZ server-side, compare transaction ID, BDT currency, amount, status, and risk level (`lib/sslcommerz-callback.ts`). Enrollment still requires admin review in the reviewed payment flow.
- Android SMS receipts require a 32-character server secret, use timing-safe equality, validate a bounded JSON payload, and explicitly require admin approval (`app/api/integrations/android-sms/route.ts`).
- Unique constraints exist for payment transaction IDs, enrollment pairs, quiz attempts, review pairs, and assignment/student submission pairs are application-checked.
- Site image uploads validate MIME type, maximum size, and image magic bytes. Server-only storage code does not expose credentials in the reviewed handlers.
- Session tokens are hashed at rest; cookie flags include HttpOnly and SameSite=Lax (`lib/auth.ts`, `app/api/auth/login/route.ts`).

## Audit coverage and limits

Reviewed repository inventory included app routes/pages, principal business services, Prisma schema and 15 migrations, deployment config, lockfile scripts/dependencies, setup guide, and focused tests. The source scan counted 179 application/component/lib source files and about 19,138 lines; 54 client-marked files accounted for about 8,987 lines (roughly 47% of counted source lines). UI primitives were excluded from the client ratio. These are repository counts, not a bundle-size or runtime measurement.

Not established in this pass: production logs/metrics, full deployment/plan state, browser behavior/screenshots, actual Lighthouse/Core Web Vitals, accessibility tree/screen-reader behavior, DB query plans/scale, live cron execution, payment-provider sandbox flow, or recovery/restore evidence. Dependency audit was run and its finding fixed. No secrets were read into output. Do not interpret a code-review item as evidence of exploitation.

## Priorities

1. **P0 before relying on scheduled delivery:** choose and verify a durable notification scheduler; align Vercel cadence and operating documentation.
2. **P1 before high-traffic/public scale:** externalize abuse limits; fix/verify atomic one-time reset redemption; add DB uniqueness for submissions after data audit.
3. **P1 performance baseline:** measure public route rendering, course queries, AI context size, and payloads on a representative non-production dataset.
4. **P2 production hardening:** validate environment and storage modes at startup; add structured request/error observability and backup/restore rehearsal.
5. **P2 product quality:** add Playwright smoke/user journeys, accessibility checks, localization metadata, and device/browser coverage.

## Safe implementation boundary

This audit makes no schema, payment, infrastructure, or destructive changes. Any production DB migration, payment behavior change, hosting/provider change, or job-system purchase needs a separately reviewed implementation plan. No such approval is implied by this report.
