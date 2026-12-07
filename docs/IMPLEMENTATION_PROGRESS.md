# Implementation Progress — Economics Studies 2.0

**Updated:** 8 December 2026 (Asia/Dhaka)
**Scope:** Phase 1 runtime checks, first safe Phase 2 repository fixes, and local runtime safety plus bounded notification work. No production deployment or migration was performed.

## Completed baseline

| Check | Status | Result |
|---|---|---|
| TypeScript | **Passed** | `npx tsc --noEmit`, exit 0 before fixes; repeated after first fix batch, exit 0. |
| ESLint | **Passed** | `npm run lint`, exit 0 before fixes; repeated after first batch, exit 0. |
| Unit tests | **Passed** | 40/40, including runtime safety, notification batching, and AI context selection tests. |
| Prisma schema | **Passed** | `npx prisma validate --config prisma7.config.ts`; schema valid. |
| Production build | **Passed** | `npm run build`; optimized build and route/chunk report produced after current changes. First Load JS shared 103 kB; `/courses` 185 kB, `/admin` 233 kB (unchanged from prior baseline). |
| Dependency audit | **Fixed and checked** | Initial omit-dev audit found one high advisory on `cross-spawn@7.1.0`. Dry run proposed only `7.1.2`; `npm audit fix` changed one package. Full `npm audit` and `npm audit --omit=dev` now report 0 vulnerabilities. |
| Working tree | **Inspected** | Existing unrelated user changes and docs were preserved; see `git status` in final report. |
| Environment presence | **Checked without values** | DB/admin/gateway/Gemini/object-storage values are non-empty locally. `SITE_URL` and `CRON_SECRET` are empty; SMS webhook secret is not configured. Presence does not verify correctness or deployment settings. |
| Browser tooling | **Unavailable** | No Chromium/Chrome/Edge/Playwright executable or Playwright package found. Public HTML/headers were fetched read-only, but no screenshots, device emulation, or accessibility-tree claims are made. |

## Current safety and reliability batch

| Finding | Status | Implementation / evidence | Remaining risk / rollback |
|---|---|---|---|
| Local email/payment/AI/worker side effects | **Implemented; unit-gated** | `lib/runtime-safety.ts` allows external integrations only for explicit `VERCEL_ENV=production` or `APP_ENV=production`. SMTP sending/config visibility, SSLCommerz availability, Gemini tutor/question suggestions, and the in-process notification worker use this boundary. Unknown, development, test, preview, and staging modes are disabled. | Self-hosted production must set `APP_ENV=production`; preview does not call production providers. Revert the integration guards only if a verified deployment needs a different explicit environment boundary. |
| Local/test DB isolation | **Implemented; unit and static validation pass** | Prisma runtime refuses non-loopback `DATABASE_URL` unless explicitly production; preview/staging require `DATABASE_TARGET` to match. Prisma operational CLI commands refuse unclassified remote targets; `generate`, `validate`, and `format` remain schema-only exemptions. `.env.example` now uses loopback PostgreSQL and empty external integration credentials. | Local database provisioning is not present in this workspace, so local app runtime was not started. Production commands require explicit production environment labeling. |
| Notification burst/retry load | **Implemented; helper tested** | Dispatch now selects at most 50 unsent due events per run, oldest first, and returns a remaining count. Per-event failures log kind/error name rather than event/user identifiers. | Cross-instance atomic claims, durable retry schedule/backoff, stale claim recovery, and reconciliation still require schema/host decisions and isolated DB tests. No migration or cadence change. |
| Global keyboard/reduced-motion behavior | **Implemented; static checks** | Shared CSS adds visible `:focus-visible` outline and global `prefers-reduced-motion` overrides; About page's explicit reduced-motion support remains. | Contrast and keyboard behavior require browser/manual testing; browser tools are unavailable. |
| AI tutor context loading | **Implemented; policy tested, live provider not called** | `app/api/assistant/route.ts` now conditionally loads lesson plans, assignments, notices, book catalog, homepage details, and payment configuration based on the conversation's topic in English or Bengali. Unrequested domains are omitted rather than represented as empty catalogs. | Query/payload byte reduction was not benchmarked against a DB/provider; no Gemini call was made. Validate topic coverage and response quality with synthetic staging requests before release. |

## Changes in this stage

| Finding | Status | Changed files | Test results | Remaining risk / rollback |
|---|---|---|---|---|
| A-03 assignment uniqueness | **Closed — existing protection verified** | Audit docs only | Prisma model already has `@@unique([assignmentId, studentId])`; store catches `P2002`; read-only aggregate query returned 0 duplicate pairs and 0 extra rows. | No schema change. Aggregate query only establishes the configured database snapshot at query time. |
| A-06 bounded JSON bodies | **Implemented for selected paths; automated helper tests pass** | `lib/request-guards.ts`, login/register JSON, reset/forgot-password, suspension appeal, assistant, quiz, progress, lesson question, review, payment/order, assignment submission, live announcement; tests and package script | Exact-size, streamed-over-limit without Content-Length, understated/oversized length, malformed JSON, content type tests pass. | Remaining admin JSON and multipart parsing use previous behavior. Revert route imports/calls and helper as a code rollback; no data rollback needed. |
| A-07 reset token atomicity | **Implemented; DB concurrency not runtime-verified** | `lib/password-reset.ts` | Static/type/build checks; no isolated test DB was available/approved for concurrent writes. | Uses PostgreSQL `DELETE ... RETURNING` within the same Prisma transaction as password update and session deletion. Revert code if deployed before staging race validation; session/password changes are transactional. |
| A-09 suspension appeal | **Closed — no defect** | `docs/FULL_SYSTEM_AUDIT.md` | Source confirms expired/missing suspension returns 409 before creating appeal. | Add route-level test when isolated auth DB fixture exists. |
| S-06/S-07 upload validation | **Implemented; signature/dimension unit tests pass** | `lib/media-validation.ts`, `lib/site-image-store.ts`, `app/api/admin/site-images/route.ts`, `app/api/admin/upload/route.ts`, media tests | PNG/JPEG metadata, pixel cap, MIME/signature mismatch, MP4/WebM signatures tested; included in 33 overall tests. | Metadata parser is not a full decoder/virus scan; video signature check is intentionally basic. Rollback is code-only; stored assets/data unchanged. |

## Not changed

- No database schema/migration/data changes.
- No cron frequency change, external provider, paid service, deployment, payment behavior, or homepage redirect change.
- No distributed rate limiter yet: PostgreSQL-backed fixed-window throttling is the leading no-new-service option, but atomic SQL, privacy-safe identity keys, cleanup, failure policy, and DB load need a reviewed implementation and staging load checks.
- No visual redesign or browser-verified UX claim.

## Next gates

1. Obtain a disposable test database before verifying simultaneous reset redemption and route-level integration flows.
2. Confirm production hosting plan/runtime and whether Vercel Schedules beta is acceptable before scheduler changes.
3. Decide whether PostgreSQL-backed shared rate limits are acceptable after a staging concurrency/load check.
4. Add Playwright/browser tooling after a staging fixture/database is available, then capture required UX screenshots and accessibility results.
