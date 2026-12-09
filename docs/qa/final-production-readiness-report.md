# Economics Studies — Final Pre-Launch Production Readiness Audit

## Final release closure — 9 December 2026

This is the latest bounded closure update; it supersedes earlier statements in this report where status changed. It records the confirmed Preview build failure and the branch-scoped configuration fix. No production database records, credentials, DNS, or Vercel production settings were changed during this Preview repair.

### Preview build failure and confirmed fix — 9 December 2026

- The Vercel Preview build for `codex/final-release-closure` at `e7a9d43` failed during Next.js page-data collection for `/_not-found` with `DATABASE_URL is required to connect to PostgreSQL.` The build log confirms Prisma Client generation, Next.js compilation, and lint/type validation had already succeeded.
- Vercel showed **zero Preview environment variables**. This confirms the immediate root cause: build-time database-backed layout/not-found collection had no Preview database URL. Neon connectivity was not reached, and logs do not indicate a migration, CSP nonce, storage, dependency, or runtime compatibility error.
- Created the isolated, schema-only Neon branch `codex-preview-release-closure` (expires 16 December 2026; no production rows copied) and configured branch-scoped Preview secrets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) only for `codex/final-release-closure`.
- The first retry, after setting the two database URLs, got past Prisma generation and compilation but stopped at the existing safety guard: `Set DATABASE_TARGET=preview after verifying the isolated preview database.` This confirms a second missing Preview setting; it was not a Neon connection, Prisma migration, or schema failure.
- Added branch-scoped `DATABASE_TARGET=preview` as a non-secret Preview config value. A local `npm run build` with `APP_ENV=preview`, `DATABASE_TARGET=preview`, and the isolated branch URLs completed successfully. This follows the existing DB safety guard and does not contact production.
- After pushing commit `20c6846`, Vercel Preview deployment `dpl_FuwfHZp88LPGNi1d1o3kFT8CWg2z` reached **READY** at `https://economics-studies-na0kvnoz2-mdtanzimulhasan100-8329.vercel.app`. Read-only GET smoke checks returned HTTP 200 for Courses, Books, AI Tutor, `/api/courses`, and `/api/catalog-settings`. The schema-only Neon branch contains no copied production records; the 19 course objects returned by `/api/courses` are the bundled demo catalog in application source.
- Chromium remote smoke found no page errors on Courses, Books, Login, and AI Tutor. One run of the existing CSP reporter recorded `frame-src: https://vercel.live` reports from the Vercel Preview toolbar; a repeat read-only browser run recorded no CSP reports. The app CSP is report-only in Preview, so this did not block page execution or cause either build failure. No CSP policy was loosened.
- Preview validation is separate from production. Commit `e7a9d43` was already deployed to production in the preceding explicitly requested deployment. This repair did not change or promote production.

### Completed in this closure

- **50 MiB course video upload path:** replaced Vercel request-body transport with a short-lived, admin-authorized presigned upload to the already configured private S3-compatible Neon Object Storage. The API constrains file type, filename-derived extension, object prefix, content type, and size; completion checks stored size/type and MP4/WebM signature before copying to an immutable final key. UI reports progress and failures in English/Bengali. Protected lesson access redirects to a short-lived signed GET URL for browser range playback. Temporary and orphan objects are cleaned by the existing daily job. No storage provider or dependency was added. The flow follows [Neon Objects](https://neon.com/docs/storage/objects) and [Neon S3 compatibility](https://neon.com/docs/storage/s3-compatibility) patterns. Browser-to-bucket upload is **not production-verified** because authorized non-production bucket credentials/CORS were unavailable; owner staging checks are mandatory. Current auth roles are only `STUDENT` and `ADMIN`, so existing course upload authorization remains admin-only; no instructor role was created.
- **CSP:** implemented per-request nonce CSP with `CSP_MODE=report-only` as the default and `CSP_MODE=enforce` available for a staged preview, following [Next.js CSP nonce guidance](https://nextjs.org/docs/14/pages/building-your-application/configuring/content-security-policy). No `unsafe-eval` or broad wildcard was added. The Next/Zod capability probe was traced to Zod v4's `new Function` check; setting its jitless runtime flag before hydration removed the probe in the representative app run. The report-only browser test passed on Courses, Books, Login, and AI Tutor; the enforcing test passed on those same local routes in the preceding verification. This is local route verification, not evidence that Drive, Gemini, payment, storage, or provider-backed media are clear in production. Keep production in report-only until monitored staging covers those integrations.
- **Remaining directly verifiable localization:** the admin course-preview picker had hardcoded English text. Its headings, explanation, publication state, actions, and empty state now use the existing EN/BN catalog; route-level EN/BN browser assertions were added. Broader admin/student text review remains incomplete, as documented in the checklist; catalog key parity alone is not proof that every UI string is translated.
- **Performance evidence:** bounded local Lighthouse mobile-emulation runs against the production build measured Courses performance **0.69** (FCP/LCP 0.923s, TBT 3,215ms, CLS 0) and Books **0.72** (FCP/LCP 0.932s, TBT 1,959ms, CLS 0). These are single local lab runs under simulated throttling, not field Core Web Vitals or production performance. The long tasks are a follow-up optimization concern, not permission to redesign approved UI.

### Final checks from this closure

| Check | Result |
|---|---|
| Unit / translation parity suite | **68 passed, 0 failed, 0 skipped** |
| TypeScript | **Passed** (`npx tsc --noEmit`) |
| ESLint | **Passed** (`npm run lint`) |
| Production build | **Passed** using explicit `APP_ENV=test` and loopback QA database URLs |
| Report-only CSP Playwright | **Passed** on four representative public routes, no CSP violations or page errors |
| Enforcing CSP Playwright | **Passed** on four representative public routes in the earlier targeted run; no unexpected violations or page errors |
| EN/BN route audit | **Passed** after adding preview-picker assertions; 24 routes audited in EN/BN with role sessions (48 route visits), preview page heading/back link/published state verified |
| Migration status | **16/16 current** on `127.0.0.1:55432/economics_studies_test`; production migration state unknown |
| `git diff --check` | **Passed**; Git reported only LF/CRLF normalization notices |
| Upload provider integration | Not run: no approved non-production storage credentials/CORS configuration |

The latest source includes additive migration `0016_shared_rate_limits_and_notification_leases`. It is applied on the isolated QA database; whether it is applied in production is unknown. Take and verify a production backup, check production migration status read-only, then apply the migration with `npm run db:deploy` using the approved **direct** `DATABASE_URL_UNPOOLED` only after the owner approves that maintenance action. Deploying code before the migration is unsafe because it uses the new lease columns/table. The migration is additive: if code rollback is needed, restore the previous application version and leave the additive schema in place; do not drop data-bearing schema during an incident.

### Owner-controlled launch sequence

1. **Accounts, plan, and budget:** confirm ownership/transfer for Vercel, Neon, storage bucket, email, payment provider, and Gemini. Review existing plan limits, spending alerts, storage/egress, database compute, and function usage before accepting enrollment. No commercial upgrade or purchase was made. Direct upload uses the already configured Neon Object Storage, whose use may incur metered storage/egress under the existing account.
2. **Backup and migration:** take a Neon restore point/branch or verified `pg_dump -Fc`; record restore instructions and test restore outside production. Check `prisma migrate status` against the production database read-only. If `0016` is pending, approve and apply the additive migration before deploying application code; confirm the migration log/status. Never use local seed or test scripts against production.
3. **Vercel environment:** in the project dashboard, verify pooled `DATABASE_URL`, direct `DATABASE_URL_UNPOOLED`, `SITE_URL`, `CRON_SECRET`, `GEMINI_API_KEY`, mail settings, and existing `AWS_*` storage endpoint/bucket/region/credentials from the approved secret source. Set `CSP_MODE=report-only` first. Configure bucket CORS for the exact production and preview origins required by the browser upload; do not allow arbitrary origins. Do not paste secret values into tickets or this report.
4. **Preview deploy:** deploy the reviewed release candidate to a Vercel preview only after schema compatibility is confirmed. Test admin authorization, 50 MiB boundary, unsupported/MIME-mismatched/broken upload rejection, progress/retry, pending-object cleanup, and protected video range playback. Verify public learning materials are inaccessible without the existing enrollment rules.
5. **Firewall:** Project → Firewall: verify automated DDoS mitigation, begin custom rules in log/observe mode, then scope abuse controls to auth/AI/order/upload endpoints. Keep SSLCommerz return/IPN and the cron endpoint reachable by their existing signature/secret checks; do not put them behind blanket challenges. Add spend/usage alerts and observe false positives before blocking. Preserve the PostgreSQL limiter. Fixed-window WAF rate limiting is plan/usage-dependent; check current pricing before enabling.
6. **CSP staged rollout:** observe `Content-Security-Policy-Report-Only` on preview while testing Drive images, course material/video, authentication, Gemini, storage uploads, and payment callbacks. Resolve every real violation. Only then set `CSP_MODE=enforce` and redeploy preview; verify the same flows. Roll back enforcement by setting `CSP_MODE=report-only` and redeploying. Do not add `unsafe-eval` or wildcard hosts to silence a report.
7. **Payments and AI:** set authorized SSLCOMMERZ sandbox credentials and `SSLCOMMERZ_SANDBOX=true`, then test success, cancellation, failure, mismatched amount, replay/duplicate callbacks, and retries without real money. If unavailable, explicitly approve existing admin-only manual review mode and keep automatic paid enrollment disabled. Run a limited Gemini verification only with an authorized non-production key and owner-approved quota; mocked language tests already pass.
8. **Domain and devices:** owner attaches the approved custom domain in Vercel using the project-specific DNS values, verifies TLS/canonical redirect, updates `SITE_URL` and SSLCommerz callback origins, then checks reset links and metadata. No DNS changes were made. Perform physical Android Chrome and iOS Safari smoke checks with the checklist; Playwright device emulation is not a substitute.
9. **Launch smoke and rollback:** after approval, verify login/logout, student enrollment/access, course and book purchase sandbox outcomes, protected materials, AI fallback, cron authorization, and admin-only operations. If a blocker appears, restore the previous known-good Vercel deployment; keep the additive migration and preserve records. Complete an isolated restore drill before commercial handover.

### Release decision

**NO-GO for production launch/customer handover.** Code-level work and local checks are complete for this closure, but the real storage bucket/CORS upload path, full UI text audit, payment sandbox, monitored CSP integrations, custom domain, physical mobile browsers, production Firewall/plan limits, and live Gemini behavior depend on owner access or real non-production services. The production migration and backup were confirmed by the owner before the preceding deployment. This Preview repair does not change production. Review the release branch before any future merge or production promotion.

## Follow-up: remaining launch blockers (9 December 2026)

This follow-up implements and verifies the safe local changes requested after the audit below. No production records, deployment, domain, DNS, or paid service were changed. All new database exercises used only the isolated loopback database `economics_studies_test`; the workspace `.env.local` still points at a remote database, so the local test URL was explicitly provided for each database command. A default migration attempt was refused by the existing database safety guard; the 16 migrations were then verified against the isolated test database.

### Implemented and verified

- **Shared rate limits:** sensitive API limits now use an atomic PostgreSQL upsert, so they are shared across serverless instances. Rate identifiers are HMAC-hashed. Expiry and retry calculations use PostgreSQL's clock to avoid application/server clock skew. On two separate local production app instances, 20 concurrent AI Tutor requests for one synthetic client produced 10 allowed-to-validation responses and 10 rate-limited responses. The same backing database coordinated both instances.
- **Notification deduplication:** concurrent email delivery claims use a database lease and sent-state record. Twenty simultaneous synthetic claims produced one lease. No email or SMS was sent. This prevents concurrent duplicate sends; ordinary SMTP cannot guarantee exactly-once delivery if a provider accepts an email and the process dies before recording success, so this remains at-least-once across that crash window.
- **Daily scheduler:** Vercel Cron is set to `0 18 * * *` (18:00 UTC, midnight Asia/Dhaka). The schedule and Dhaka conversion test pass, and the existing endpoint continues to require a timing-safe bearer secret. Expired rate-limit buckets are cleaned during the scheduled run. On Hobby, Vercel's daily execution has hour-level timing tolerance; minute-level precision requires Pro/Enterprise. The previously documented expectation of frequent/per-minute notification processing is therefore still a product/operations decision, not satisfied by the daily job. See [Vercel Cron plan behavior](https://vercel.com/i/event-driven-architecture).
- **Payment safeguards:** isolated API tests passed server-calculated course/book prices, pending status, transaction uniqueness, manual payment approval and rejection, admin-only review, enrollment activation only after approval, duplicate review rejection, two concurrent same-book orders (one accepted, one rejected), and book-order compare-and-set review. Tests used synthetic accounts and local records and cleaned their payment/order rows afterward. No real transaction or external gateway request was made.
- **Curriculum integrity:** an isolated admin API test created a synthetic course, saved a lesson reorder, confirmed the completed lesson ID and enrollment remained intact, confirmed a quiz attempt remained present, and confirmed moving a quiz whose attempt is keyed by chapter index is rejected with `QUIZ_ATTEMPT_INTEGRITY`. Unauthenticated save was denied. The application intentionally blocks unsafe movement/editing of an already-attempted quiz; lessons may still be reordered.
- **Localization:** the channel-logo and landing-page/showcase editors now use the existing EN/BN catalog for their visible UI controls. The landing editor includes localized loading/upload states, section and field labels, empty states, and actions. Catalog parity now passes, including an earlier-discovered missing Bengali `draftCourse` key. The expanded Chromium route audit checks the landing editor in EN/BN and captures screenshots. Localization is still partial: many admin/student modules and validation/error states have not been text-by-text verified; authored content remains untouched. See the route checklist.
- **CSP:** response header remains `Content-Security-Policy-Report-Only`; no enforcing policy was shipped. The public-route report-only audit found one `script-src: eval` capability probe from `/_next/static/chunks/8131-72a6335bd85f02be.js:1:2956`; it found no other report-only violations on those public-route visits. Keep enforcement disabled until this bundled probe and payment/video behavior are reviewed against production-like integrations. `unsafe-eval` was not added.

### Follow-up verification

| Check | Result |
|---|---|
| Unit tests | **66 passed, 0 failed, 0 skipped**, including catalog key/placeholder parity |
| TypeScript | **Passed** |
| ESLint | **Passed** |
| Production build | **Passed** with explicit isolated local QA database environment |
| Chromium EN/BN route and CSP report-only audit | **1/1 passed** after landing editor localization; 24 routes in EN/BN plus representative admin/editor checks, one documented eval capability probe. New screenshots: `docs/screenshots/local-db-qa/routes/admin-landing-editor-{en,bn}-desktop.png` |
| Shared limiter and notification lease concurrency | **Passed**: 20 requests across two app instances; one of 20 concurrent claims |
| Manual course/book payment API checks | **Passed** on isolated test records |
| Curriculum progress/quiz-attempt integrity | **Passed** on isolated test records |
| Migration status | **16/16 current** on `economics_studies_test` |
| `git diff --check` | **Passed** (Git emitted only LF/CRLF conversion notices) |
| Existing multi-engine suite / dependency audit | Reused prior audit evidence; no dependency was added. This follow-up did not rerun the unchanged full Firefox/WebKit suite or `npm audit`. |

The first integration attempts exposed real defects and were fixed before the passing runs: rate windows initially used application timestamps against the test database's skewed clock; Prisma `$queryRaw` could not decode advisory-lock `void` results; the synthetic payment script queried lower-case IDs after server normalization. The corrected implementations/scripts were rerun successfully. Local test-created payment, order, rate-limit, email-delivery, and temporary curriculum rows were cleaned up; production was not involved.

### Updated release decision and owner checklist

**Recommendation remains NO-GO for commercial launch.** The shared limiter, daily cron timezone, duplicate concurrent notification protection, manual payments, book ordering, and curriculum integrity no longer block on implementation. The following are mandatory before enabling paid production use or customer handover:

1. **Payment owner:** supply authorized SSLCOMMERZ sandbox `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD`; set `SSLCOMMERZ_SANDBOX=true`; after choosing the permanent HTTPS domain, set `SITE_URL=https://<domain>`. Register return and IPN URLs as `https://<domain>/api/payments/sslcommerz/return` and `https://<domain>/api/payments/sslcommerz/ipn`. Run success, mismatch, invalid/cancelled/failed, duplicate-callback, and retry cases in the sandbox. Never use a production transaction for this check. Set `ANDROID_SMS_WEBHOOK_SECRET` only if the SMS webhook is enabled.
2. **Scheduler owner/product:** confirm daily processing is sufficient. The current once-daily job can leave a newly due notice waiting almost 24 hours. Exact midnight precision requires a Vercel plan with minute precision. Vercel Pro is currently listed at **$20/month with $20 usage credit**, before tax/overage; Hobby supports daily jobs with hour-level tolerance. No plan was purchased. See [Vercel pricing](https://vercel.com/pricing) and [Cron behavior](https://vercel.com/i/event-driven-architecture).
3. **Security owner:** review the recorded bundled eval probe and test the CSP against configured Drive images, course video, Gemini, storage, and sandbox payment redirects. Only then decide whether to enforce a CSP. Do not add `unsafe-eval` as a blanket workaround.
4. **Localization owner/developer:** finish visible Bengali/English text review of remaining admin/student modules and form validation/error/action states. The landing-page/showcase editor controls are now catalog-backed and route-checked. Catalog parity alone does not complete this task.
5. **AI owner:** provide an authorized non-production Gemini key and approved usage cap for Bengali, English, Banglish, generated notes/summaries/quizzes/explanations, and provider-failure verification. No paid/live model call was made.
6. **Device owner:** run `mobile-browser-manual-checklist.md` on a physical Android Chrome and iPhone Safari device, including video audio, seeking, fullscreen, and closing/reopening. Desktop browser-engine emulation is not physical-device verification.
7. **Domain/hosting owner:** choose/register the permanent domain, attach it in Vercel, then use the exact DNS values Vercel shows for this project (project-specific values take precedence over generic records). Wait for domain verification and Vercel-managed SSL, require HTTPS and redirect the non-canonical hostname. The normal defaults are apex A `76.76.21.21` and `www` CNAME `cname.vercel-dns-0.com`; confirm rather than copy blindly in the project dashboard. See [Vercel custom-domain setup](https://vercel.com/docs/domains/set-up-custom-domain). Set `SITE_URL` to the canonical HTTPS origin; verify password-reset/email links, authentication origins/cookies, payment callback registration, canonical metadata, and add/verify `sitemap.xml` and `robots.txt` for that final origin. No domain is selected or configured; sitemap/robots routes were not present in the inspected app.

**Costs:** no new hosted rate-limit service, storage, dependency, or paid account is required by these code changes. PostgreSQL usage will increase due to shared rate-limit writes and leases; its cost depends on the existing database plan and request volume and has not been estimated from production telemetry. Optional Vercel Pro cost is listed above if minute-level cron timing is required. Domain price, payment processing fees, email, and Gemini spend depend on the chosen providers/usage. No service was purchased.

**Deployment/domain readiness:** not deployed, not pushed, and no custom domain attached. The code and local checks are ready for review, but production launch remains **NO-GO** until the mandatory owner items above are completed. Review the uncommitted worktree before any future commit; unrelated screenshot/workspace changes were preserved.


**Audit date:** 9 December 2026 (Asia/Dhaka)
**Recommendation:** **NO-GO for commercial launch and customer handover**
**Production data, DNS, payments, and deployment:** Not modified.

## Executive summary

The latest pushed application commit is deployed on Vercel and matches `origin/main`. The current workspace contains uncommitted QA/localization changes that are not part of that deployment. The tested application builds successfully, all 63 unit tests pass, and the English/Bengali route audit passes in Chromium, Firefox, and WebKit.

The release is not ready for customer launch. Confirmed operational and security gaps remain: the notification cron is configured daily although the product expects frequent processing; rate limiting is in process memory and therefore does not coordinate across Vercel instances; the production response has no Content-Security-Policy; payment gateway credentials are absent; and there is no custom domain. Full financial, end-to-end student, restore, concurrency, physical-device, and provider-backed AI verification has not been completed. Several administrator and student screens still contain untranslated UI copy.

## Deployment and release boundary

| Item | Result |
|---|---|
| Workspace `HEAD` | `d5a62d55db8935b3b3b358367345855bf5966932` |
| `origin/main` | `d5a62d55db8935b3b3b358367345855bf5966932` |
| Last observed Vercel production deployment | `READY`, deployment `dpl_7uAo4gTwvdVzDf9XWshmAoWu29g6` |
| Deployed commit | `d5a62d55db8935b3b3b358367345855bf5966932` |
| Production URL | <https://economics-studies-n6732y9qf-mdtanzimulhasan100-8329.vercel.app> |
| Custom domains attached | 0 (last observed) |

The deployment status and commit were verified earlier in this audit. A fresh CLI check was unavailable during the final pass because the Vercel CLI is not installed in this workspace. A production root request returned HTTP 200, and unauthenticated admin API requests returned 401. HTTP status alone is not being used as deployment proof. Vercel runtime logs did not return usable records, so this audit cannot certify the absence of runtime errors.

The worktree has uncommitted local QA changes. They are intentionally not pushed or deployed. No production database connection was used for tests.

## Localization coverage

The shared EN/BN catalogs pass key and placeholder parity. Language choice is preserved by the existing language cookie/provider, and the audited routes emit the matching HTML `lang` attribute. Gemini request construction has unit coverage for the selected language and automatic Bengali/Banglish detection. The newly checked admin assignment, student/enrollment, payment, course curriculum, quiz, and image-stimulus controls display the selected language in the browser.

The route checklist at [localization-route-checklist.md](localization-route-checklist.md) records individual route state. The browser audit checks 24 distinct routes in English and Bengali (48 visits), status, non-empty rendering, HTML language, and uncaught page errors. It also asserts representative visible text. It is not exhaustive proof that every UI string on every route is translated.

Remaining localization work includes the admin landing-page editor, channel-logo editor and other admin settings, less-used student/account workflows, and some validation/error/action states. Administrator-entered names, course/book titles, announcements, and other authored content intentionally remain unchanged. Do not describe the whole website as fully localized until those remaining modules receive visible-text review.

## Test results

### Latest source tree

| Check | Result |
|---|---|
| Unit tests | **63 passed, 0 failed, 0 skipped** |
| Translation catalog key/placeholder parity | **Passed** (included in unit suite) |
| TypeScript | **Passed** (`npx tsc --noEmit`) |
| ESLint | **Passed**, no errors or warnings after cleanup |
| Production build | **Passed** with explicit isolated loopback QA database environment |
| Dependency audit | **Passed**, 0 vulnerabilities at moderate or higher |
| `git diff --check` | **Passed** |
| Full Playwright suite on latest built application | **Chromium 14/14, Firefox 14/14, WebKit 14/14** |
| Expanded visible EN/BN image-stimulus editor audit | **Chromium 1/1, Firefox 1/1, WebKit 1/1** |

The full suite runs against the actual built application backed by the isolated synthetic QA database. It covers database-driven catalog, course/book routes, video player behavior, responsive layouts, language/theme controls, mocked AI behavior, footer, and route/localization rendering. A follow-up route audit additionally toggles the image-stimulus editor and verifies the Drive placeholder and public-sharing privacy notice in both languages. The video test loaded the external YouTube iframe and observed provider-reported play/pause, seek, resume, and volume-control responses; it verified fullscreen capability but did not enter actual fullscreen or verify audible output. It also checks a simulated provider error and player close/retry. Browser engines ran on Windows; their results do not represent physical iOS Safari or Android Chrome devices. Two initial test attempts exposed ambiguous test locators (multiple "Add quiz" buttons and repeated Drive placeholders); the locators were scoped to the intended controls and all final tests passed without weakening application assertions.

**Final automated totals:** 63 unit tests and 45 Playwright executions passed (42 full-suite cases plus 3 expanded route-audit runs); 0 final failures and 0 skipped.

### Local database

All database work used `127.0.0.1:55432/economics_studies_test`, an isolated local PostgreSQL database. No production records were selected or modified.

- PostgreSQL 18.6; all 15 migrations were applied and schema status was current.
- Database smoke check recognized 24 required tables, 21 foreign keys, and 14 non-primary unique indexes.
- No duplicate enrollment groups were found.
- Synthetic fixture set: 2 test users (student and administrator), 5 courses (4 published, 1 unpublished), 4 academic-level book fixtures, 1 enrollment, 1 assignment, and 10 sessions. No quiz attempts, assignment submissions, payment requests, or book orders were created.
- Database-backed browser checks verified course/book catalog loading, academic-level counts, filtering, search, course/book detail routes, and responsive catalog rendering.
- A temporary table check ran in a transaction and was rolled back. No production data was touched.

This does not complete transaction/concurrency testing, full student progression, payment activation, certificate issuance, or backup restoration.

## Feature and security findings

| Severity | Finding | Evidence / action |
|---|---|---|
| **Critical / release blocker** | Payment gateway readiness is not demonstrated. Production environment variable names lacked SSLCOMMERZ store ID/password; no sandbox transaction was run. | Configure authorized sandbox credentials and verify signed callbacks, duplicate callbacks, cancellation, failure, and enrollment transaction behavior before accepting payments. |
| **High** | Notification scheduling is `0 0 * * *` (once daily UTC), while operational/product documentation expects approximately once per minute or a persistent 30-second worker. | Reconcile the required service level and scheduler before launch; do not silently alter production scheduling. |
| **High** | Rate limiting uses a per-process in-memory map. It does not coordinate across serverless instances and resets on process restart. | Use a shared/distributed limiter or document and approve a capacity/security trade-off, then test across instances. |
| **High** | Full student journey remains unverified: registration/approval, enrollment, payment approval, learning access, completion, quiz, assignment, progress, certificate. | Complete with synthetic local accounts and a sandbox payment provider; current tests avoid submitting sensitive or financial actions. |
| **High** | Authentication edge cases remain incomplete: password recovery and email delivery, session expiration, device limits, account suspension/appeals, concurrent authentication, reset-token reuse/expiry, and cookie behavior on the final custom domain. | Add isolated integration tests and verify production mail delivery and cookie-origin configuration. |
| **Medium** | Production responses included security headers (HSTS, nosniff, Referrer-Policy, frame protection, Permissions-Policy) but no CSP. | Define and validate a Content-Security-Policy, initially in report-only mode if needed, before enforcement. |
| **Medium** | Live Gemini behavior and timeout/provider failures were not tested with authorized non-production credentials. | Mocked/unit contracts pass. Do not use production credentials for unapproved live tests. |
| **Medium** | Several routes and admin/student modules still have untranslated translatable UI text. | Continue the route checklist and visible-text audit; do not rely only on catalog parity. |
| **Medium** | Physical iOS Safari and Android Chrome checks, including actual media playback, are pending. | Follow [mobile-browser-manual-checklist.md](mobile-browser-manual-checklist.md) on real devices. |
| **Medium** | No backup restore drill or high-concurrency DB/payment test was performed. | Schedule an isolated restore drill and controlled load/concurrency review. |
| **Low** | No custom domain is attached; production is still on the Vercel hostname. | Customer must approve domain ownership, DNS, redirect, canonical URL, callback origins, and email links before configuration. |
| **Low** | Production Core Web Vitals/Lighthouse and live API/database latency were not measured. | Bundle sizes are listed below; run field/lab performance checks after domain and analytics consent decisions. |
| **Decision required** | Registration currently creates students with an approved status by default; whether new accounts should require administrator approval is not established by available product policy. | Product owner must confirm expected enrollment/approval policy. |

Code review found server-side course pricing and payment-request uniqueness/locking checks, but code review is not equivalent to sandbox payment verification. Upload validation, request-size guards, admin route role checks, and Google Drive URL validation have unit/code coverage. This audit does not claim a complete penetration test for XSS, CSRF, IDOR, SSRF, SQL injection, or cross-instance abuse.

## AI Tutor and Gemini

- Unit tests verify selected-language system instruction and request-body propagation for Bengali and English.
- Language contracts cover Bengali, English, and common Banglish detection, including explicit user requests for another response language.
- Mocked/contract coverage exists for response language and sections (notes, summaries, quizzes, explanations, and instructions).
- No live Gemini request was made: the available key is a production credential and no authorized test key/usage limit was provided.
- Prompt injection resistance, private-data exposure, provider timeout behavior, and malformed live provider responses remain unverified.

## Payment and commercial readiness

No real or sandbox financial transaction was triggered. SSLCOMMERZ sandbox mode was present in the production environment names, but store credentials were absent. Android SMS webhook secret was also absent. Manual payment review, duplicate callback handling, failed/cancelled payment outcomes, authorization boundaries, book order transitions, and transaction consistency need sandbox/integration verification.

Do not open paid enrollment until the payment provider configuration and transaction tests have been approved and completed.

## Responsive UI, browser coverage, and screenshots

The current and previous QA screenshot evidence is under [`docs/screenshots/local-db-qa/`](../screenshots/local-db-qa/) and [`docs/screenshots/mobile-ui-refinement-after/`](../screenshots/mobile-ui-refinement-after/). It includes public routes in English/Bengali, mobile/tablet/desktop catalog captures, admin modules, course detail, and video playback UI. The current route audit captures:

- [Admin curriculum editor — English](../screenshots/local-db-qa/routes/admin-course-editor-en-desktop.png)
- [Admin curriculum editor — Bengali](../screenshots/local-db-qa/routes/admin-course-editor-bn-desktop.png)
- [Image-stimulus privacy panel — English](../screenshots/local-db-qa/routes/admin-course-editor-stimulus-en-desktop.png)
- [Image-stimulus privacy panel — Bengali](../screenshots/local-db-qa/routes/admin-course-editor-stimulus-bn-desktop.png)
- [Admin payments — English](../screenshots/local-db-qa/routes/admin-payments-en-desktop.png)
- [Admin payments — Bengali](../screenshots/local-db-qa/routes/admin-payments-bn-desktop.png)

The current demo-video browser suite checked thumbnail/heading/play controls and actual provider-reported playback state, pausing, seeking, resuming, volume-control responses, fullscreen capability, simulated provider error, and close/retry in desktop browser engines. It does not verify audible sound output or enter fullscreen. Current browser-engine tests are desktop engine runs, not device verification. iOS Safari and Android Chrome manual playback remain open.

Reduced motion, focus and responsive checks have coverage in existing component tests and browser runs, but this was not a complete WCAG audit. Bengali line-height/overflow should continue to be checked for less-used admin forms.

## Performance and reliability

Measured from the local production build output (not Lighthouse or production field data):

| Route | First-load JavaScript |
|---|---:|
| Shared chunks | 103 kB |
| `/courses` | 213 kB |
| `/books` | 164 kB |
| `/admin` | 259 kB |

An unthrottled one-pass Chromium smoke measurement against the local production build returned: Courses desktop EN TTFB/DOMContentLoaded/load/LCP 52/179/257/224 ms (CLS 0); Courses mobile emulation BN 17/128/204/160 ms (CLS 0); Books desktop EN 16/92/214/220 ms (CLS 0.001); Books mobile emulation BN 17/170/194/156 ms (CLS 0). These are local synthetic single-run diagnostics only, not Lighthouse scores, statistically stable Core Web Vitals, or production field performance.

No reliable production Core Web Vitals, Lighthouse score, slow-network run, database query latency, API p95, or serverless execution-time measurement is available. Do not infer those metrics from bundle size or an HTTP 200 response.

## Custom domain and handover checklist

Before domain launch, the customer must approve and verify:

1. Domain ownership and DNS records at the registrar.
2. Vercel domain attachment, TLS certificate, HTTP-to-HTTPS and canonical redirects.
3. `SITE_URL`, sitemap/robots and social metadata for the final origin.
4. Authentication, session cookie, password-reset/email verification, and payment callback origins on the custom hostname.
5. Storage CORS/allowlist and external provider redirect settings.
6. Commercial hosting eligibility, database plan/compute limits, backup retention, storage limits, and ownership transfer for Vercel/Neon/email/Gemini/storage accounts.
7. Monthly cost estimates for hosting, database, email, storage, payment fees, and Gemini usage.
8. Customer-approved Privacy Policy, Terms, refund/cancellation policy, support ownership, and maintenance/on-call process.

The environment variable names were reviewed without printing values. Production currently defines database, site, cron, Gemini, SMTP, and object-storage settings. SSLCOMMERZ store credentials and Android SMS webhook secret were not configured in the inspected production environment. Secrets were not copied into this report.

## Changed files and evidence

This audit pass updated the course schedule/quiz editor localization, added matching EN/BN translation entries, expanded the visible-text browser check for admin assignment/student/payment and course-editor paths, and updated the localization route checklist. Current source edits include:

- `components/course-schedule-editor.tsx`
- `components/admin-dashboard.tsx`
- `components/payment-admin-panel.tsx`
- `lib/i18n/messages/en.ts`
- `lib/i18n/messages/bn.ts`
- `e2e/route-localization-audit.spec.ts`
- `e2e/footer-developer-contact.spec.ts`
- `docs/qa/localization-route-checklist.md`
- This report and generated screenshot evidence under `docs/screenshots/local-db-qa/routes/`.

The screenshot tree also contains earlier QA artifacts and workspace modifications from previous tasks. No unrelated edits were discarded. Review `git status --short` before staging any future commit.

## Remaining manual acceptance and owner decisions

- Run the physical iOS Safari and Android Chrome checklist, including video audio/fullscreen and layout restoration.
- Supply authorized sandbox payment credentials; exercise every payment outcome and duplicate callback without real money.
- Decide whether student registration requires approval.
- Reconcile notification frequency and choose a Vercel-compatible scheduler/worker design.
- Approve a distributed rate-limiting approach and CSP policy.
- Complete route-by-route visible-text audit for remaining admin/student interfaces.
- Exercise password-reset email, registration approval, session/device policy, suspension, appeal, and concurrent authentication with test accounts.
- Complete the full student path through a sandbox payment, quiz, assignment, progress, and certificate.
- Run a backup restore drill, database/payment concurrency test, CSP evaluation, production Lighthouse/CWV measurement, and slow-network check.
- Approve custom domain, policies, service ownership, account transfer, operating budget, and support/maintenance responsibility.

## Final decision

**NO-GO.** The latest pushed deployment is identified and the current worktree passes its automated build, unit, static, dependency, database, and targeted browser checks. The remaining payment, scheduling, distributed security, localization, domain, operational, and physical-device gaps are material to a commercial launch. Resolve the high-severity issues and customer decisions above, then run a fresh release-candidate audit against the exact commit planned for deployment.
