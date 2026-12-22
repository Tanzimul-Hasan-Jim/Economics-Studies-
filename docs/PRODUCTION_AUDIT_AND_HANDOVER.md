# Economics Studies — Production Readiness Audit & Customer Handover

**Audit snapshot:** 8 December 2026 (Asia/Dhaka)
**Release recommendation:** **NO-GO pending the release gates in this document.** This is a repository and safe-local audit, not production certification.

## 1. Executive summary

The app is a Next.js App Router learning platform with PostgreSQL/Prisma persistence, student/admin access, course and book catalogs, lessons and progress, assignments, quizzes, payments, announcements/notifications, configurable landing/about content, media, and an AI study assistant.

This audit reviewed the checked-out code and existing documentation, applied the repository migrations to an isolated disposable PostgreSQL 18.6 database on loopback, ran code checks, and exercised the actual shared application header/public routes in Chromium. No production database, administrator-controlled branding, account, payment, email, SMS, AI provider, push, or deployment was changed.

**Verified:** 50 unit tests passed; TypeScript, focused ESLint, Prisma validation, local migration deployment, a temporary transaction-based database smoke check, optimized build, and local built-app browser E2E passed. The shared book-card layout was subsequently compacted and verified at responsive widths; comparison screenshots are linked below.

**Not certified:** live provider behavior, authenticated student/admin journeys, the production deployment/commit and plan, backups/restores, payment sandbox, production AI, accessibility conformance, load performance, and DNS/rollback readiness.

## 2. Scope, repository map, and system operation

### Application inventory

- 24 page modules under app, including the root redirect.
- 61 API route modules under app/api.
- 15 committed Prisma migrations.
- Server-rendered App Router pages and client components under components.
- Business services and policies under lib.
- Database schema under prisma/schema.prisma and migrations under prisma/migrations.
- Automated checks under lib/*test.mjs, scripts/*test.mjs and e2e.
- Runtime/configuration: package.json, next.config.mjs, prisma7.config.ts, vercel.json and environment files. Never copy environment secrets into documentation.

### Main page areas

Public pages: About, Courses, Books, individual course/book details, Login, Sign Up, Forgot/Reset Password, AI Assistant, Live Updates, and support-linked content. Private areas: student Dashboard, My Learning, Assignments, Quiz, Learn/live lesson, Certificate, Leaderboard, Profile, Admin, and administrator course previews.

The root route permanently redirects to /courses. About content is served at /about and is the header’s Home destination. Branding/content are administrator-configurable through the landing settings; production settings were not modified.

### Data/business model

Prisma stores UUID users with role/account status and sessions; hashed reset tokens; courses with JSONB course/lesson/module content and optional nullable instructor owner; enrollments and lesson progress; reviews; assignments/submissions; quiz attempts; payment requests/receipts/settings; books/orders; announcements; notification and email delivery records; site and landing settings; and stored media references. Inspect prisma/schema.prisma and migrations for exact columns, indexes, uniqueness and delete behavior. Course learning content is largely JSONB rather than a separate table for each lesson/question.

Data is accessed through route handlers and services in lib. Route-level Zod validation, authentication, role/ownership checks and side effects vary; inspect each handler before extending it. Payment submission does not by itself authorize course access; administrator review/gateway verification is a distinct step.

## 3. Changes made in this audit

- Added scripts/qa-postgres.ps1 with start/status/stop for a disposable PostgreSQL cluster under the OS temp directory, bound only to 127.0.0.1. It does not reset or delete an initialized cluster.
- Reworked scripts/check-database.mjs to use a guarded local PostgreSQL connection and a temporary transaction-based smoke table.
- Added lib/assistant-language.ts and tests; the assistant now receives the selected en/bn/auto site locale, follows an explicit answer-language contract, recognizes Bengali script and a limited Banglish vocabulary in auto mode, and permits a clear latest-message language request to override the site selection.
- Updated the actual shared header with a post-hydration marker for browser QA, made screenshot output configurable, and aligned E2E selectors with the current shared header/drawer.
- Added this audit and handover document and actual-app local screenshots under docs/screenshots/final-audit/ (pending final E2E completion).
- Preserved the pre-existing unrelated modified file lib/landing-page.test.mjs.

## 4. Test execution

| Check | Status | Evidence / limit |
|---|---|---|
| npm test | PASS — 50 tests, 0 failures | Includes book-cover, Drive stimulus, guards, runtime safety, notification batching, and assistant locale tests. |
| npx tsc --noEmit | PASS | After locale changes. |
| npx eslint app components lib scripts e2e playwright.config.ts | PASS | Includes the book-card E2E test; excludes generated `.next` bundles and artifacts. |
| npx prisma validate --config prisma7.config.ts | PASS | Prisma schema valid. |
| npm run db:deploy | PASS | 15 migrations applied to the disposable test DB only. |
| npm run db:check | PASS | 23 required application tables plus _prisma_migrations (24 total); nullable courses.owner_id; transaction temp-table insert/read/delete. |
| git diff --check | PASS | Git reported only line-ending normalization notices. |
| npm run test:e2e (local optimized build) | PASS — 2 tests at audit snapshot; book-card check PASS — 1 test; Courses discovery PASS — 2 tests | Public pages/widths and drawer language/theme/keyboard checks passed. Actual Books and Courses pages passed responsive checks on the built app at 127.0.0.1:3001. |
| npm run test:e2e (public origin) | CHECKOUT ASSERTIONS FAILED | Public GETs work, but deployed header markup/routes differ from this checkout; see Production read-only check. No write requests were allowed. |
| npm audit --omit=dev | PASS — 0 vulnerabilities | Registry snapshot on 8 Dec 2026; dependency findings can change. |
| npm run build | PASS | Optimized Next production build with test mode and disposable DB; all routes compiled. |

Browser suite routes: /courses, /books, /about, /login, /signup, /assistant. Viewport widths: 320, 360, 390, 768, 1024, 1200, 1280, 1366, 1440, 1536, 1920 CSS pixels. Screenshots are from the actual local application and test DB, not a recreated HTML fixture. A separate GET-only public-origin browser check covered the six public pages at 320, 360, 390, 768, 1024, 1280, 1366, 1440 and 1920 px; it found no horizontal overflow. This suite is signed-out/public only; it does not certify student/admin authorization or all protected workflows.

## 5. Security report

### Controls observed in code

Safe local startup rejects non-loopback DB targets and strips external credentials. Inspected auth/payment/admin routes use session and role checks. Password-reset tokens are hashed and consumed through a transaction in the inspected path. next.config.mjs includes content-type sniffing, framing, referrer and permissions headers. These findings are source observations, not proof of live deployment policy.

### Findings

| Priority | Finding | Action before release |
|---|---|---|
| High | Rate limit buckets are process-local Maps in lib/request-guards.ts, app/api/assistant/route.ts and admin quiz suggestions. Serverless instances/restarts do not share them. | Add a shared limiter/WAF or document owner-approved compensating controls; test burst behavior. |
| High | vercel.json schedules notification processing once daily at 00:00 UTC. Prompt notification expectations and short-lived serverless processes are inconsistent with a daily schedule. | Confirm product latency and hosting plan; configure durable supported schedule/queue, retries, overlap control and alerting. |
| Medium | No CSP was found in the reviewed config/baseline. | Inventory media, scripts, Gemini, payment flows and support origins; deploy Report-Only, inspect reports, then stage enforcement. |
| Medium | Sampled public GET responses have HSTS but no CSP; provider configuration, environment scopes, repository binding, deployment commit and account plan remain unknown. | Verify in authorized hosting/provider consoles and capture the deployed commit and full header set. |
| Medium | Role isolation, upload authorization, reset concurrency, payment callback replay and session behavior lack authenticated E2E evidence here. | Add isolated staging tests with synthetic accounts. |
| Medium | Google Drive quiz stimulus is public when shared by anyone with the link. | Do not use confidential exam assets; tell authors that link sharing permits public access. |

No production penetration test, credential guessing, IDOR/CSRF/XSS/SSRF attempt, replay, malicious upload, or admin bypass test was performed. No credentials were reported.

### Production read-only check

On 8 December 2026, GET requests to the known public Vercel origin returned HTTP 200 for /, /courses, /books, /about, /login and /assistant; / redirected to /courses. Sampled responses included Strict-Transport-Security and did not include Content-Security-Policy. A separate read-only Chromium run found no document-width overflow at 320, 360, 390, 768, 1024, 1280, 1366, 1440 and 1920 px. The deployed header does not match this checkout: its brand link is labeled “Economics Studies home” and points to /; its nav has Home (/), Courses, Books, Resources (/live-updates), AI Tutor and About (/about). The checkout links Home to /about and omits duplicate About/Resources entries. The production E2E assertion therefore fails on a visible deployment mismatch. Public evidence does not identify which Git commit is deployed. Actual production captures are in docs/screenshots/public-origin-audit/; no non-GET requests were allowed.

After pushing `f87f7c0` to `main`, the known public Courses URL was checked again with a read-only browser. It returned HTTP 200 but still rendered two `[data-slide-id]` showcase panels and `.hero-showcase-grid`; it had not picked up the compact layout at that check. The capture is [public page after push](screenshots/public-origin-audit/courses-post-push-still-old.png). No Vercel CLI or deployment credential is available here; the unauthenticated GitHub commit-status endpoint returned 403, so the deployment job state and deployed SHA could not be queried. The push succeeded, but the public page is not confirmed updated.

## 6. Performance and capacity

This workspace verifies layout and overflow in Chromium only. It has no representative production data volume, Lighthouse/Web Vitals report, load/soak test, query plan, provider latency record, or error-budget metrics. Do not claim numeric LCP/CLS/throughput/uptime or production capacity based on these checks.

Measure cold/warm page loads and Web Vitals on a deployment preview; profile catalogue queries and pool utilization against representative synthetic data; load-test public and protected routes in staging; measure scheduler lag, serverless duration, storage/provider timeouts, AI spend, email failures and payment-review backlog. Set owner/threshold/runbook alerts before launch.

## 7. Visual QA and screenshots

Local screenshots are produced by the Playwright public-pages test against the actual built Next app and isolated test database, not a static fixture. Desktop captures use 1440×1000; mobile captures use 390×844. The test checks horizontal overflow and header inline/drawer breakpoint behavior across the viewport list above. Separate public-origin captures are from the deployed site and are not interchangeable with local screenshots.

| Public route | Local desktop | Local mobile | Deployed desktop | Deployed mobile |
|---|---|---|---|---|
| Courses | [Local](screenshots/final-audit/courses-desktop.png) | [Local](screenshots/final-audit/courses-mobile.png) | [Production](screenshots/public-origin-audit/courses-desktop.png) | [Production](screenshots/public-origin-audit/courses-mobile.png) |
| Books | [Local](screenshots/final-audit/books-desktop.png) | [Local](screenshots/final-audit/books-mobile.png) | [Production](screenshots/public-origin-audit/books-desktop.png) | [Production](screenshots/public-origin-audit/books-mobile.png) |
| About | [Local](screenshots/final-audit/about-desktop.png) | [Local](screenshots/final-audit/about-mobile.png) | [Production](screenshots/public-origin-audit/about-desktop.png) | [Production](screenshots/public-origin-audit/about-mobile.png) |
| Login | [Local](screenshots/final-audit/login-desktop.png) | [Local](screenshots/final-audit/login-mobile.png) | [Production](screenshots/public-origin-audit/login-desktop.png) | [Production](screenshots/public-origin-audit/login-mobile.png) |
| Assistant | [Local](screenshots/final-audit/assistant-desktop.png) | [Local](screenshots/final-audit/assistant-mobile.png) | [Production](screenshots/public-origin-audit/assistant-desktop.png) | [Production](screenshots/public-origin-audit/assistant-mobile.png) |
| Sign Up | [Local](screenshots/final-audit/signup-desktop.png) | [Local](screenshots/final-audit/signup-mobile.png) | Not captured | Not captured |
| Home redirect | Not applicable | Not applicable | [Production](screenshots/public-origin-audit/home-desktop.png) | [Production](screenshots/public-origin-audit/home-mobile.png) |

The current local capture is not a production data snapshot. Unless explicitly present in the final successful run, it does not cover both themes, both languages, browser zoom 110/125%, signed-in student/admin states, or every responsive state. Inspect only screenshot files produced by the final successful run. Prior captures made during failed/loading-state runs are not accepted.

The local and deployed screenshots are separate current-state captures, not a like-for-like before/after pair: their content, database and deployed source differ. The historical docs/screenshots/books.png artifact does not have a valid PNG signature, so it cannot serve as trustworthy pre-fix evidence. No before/after claim is made for book cards; a controlled same-content comparison remains open.

### Book-card compact layout follow-up

The card-sized shared `BookCover` now uses a controlled 190–208 CSS pixel thumbnail frame. Portrait cover images remain centered with `object-fit: contain`; they keep their original proportions. Detail/admin preview sizes retain the portrait 2:3 frame. Listing cards use a responsive 1/2/3/4/5-column grid from 320px through large desktop widths; text and purchase destination remain data-driven, and course artwork still uses its independent 16:9 `object-cover` component. This is a frontend-only change with no schema, uploaded image, pricing, order, or admin-setting mutation.

Before captures are the earlier actual-app screenshots under `screenshots/final-audit/books-desktop.png` and `books-mobile.png`; after captures come from the rebuilt app and isolated QA database. The after set uses the existing demo shelf (no production or admin image records), so it verifies actual card geometry and placeholder rendering; uploaded portrait/square/landscape image samples were not available in that isolated shelf. English/Bengali and light/dark captures were produced at desktop (1440×1000) and mobile (390×844): [EN light desktop](screenshots/book-cards-after/books-en-light-desktop.png), [EN dark desktop](screenshots/book-cards-after/books-en-dark-desktop.png), [BN light desktop](screenshots/book-cards-after/books-bn-light-desktop.png), [BN dark desktop](screenshots/book-cards-after/books-bn-dark-desktop.png), [EN light mobile](screenshots/book-cards-after/books-en-light-mobile.png), [EN dark mobile](screenshots/book-cards-after/books-en-dark-mobile.png), [BN light mobile](screenshots/book-cards-after/books-bn-light-mobile.png), and [BN dark mobile](screenshots/book-cards-after/books-bn-dark-mobile.png). The prior 2:3-container comparison is [before desktop](screenshots/final-audit/books-desktop.png) and [before mobile](screenshots/final-audit/books-mobile.png).

Manual follow-up remains for image failure states with real uploaded files, protected student/admin screenshots, browser zoom, and production confirmation after deployment. Existing production release gates above are still open.

### Courses compact discovery follow-up

The Courses page now renders a compact localized headline/description/search introduction; the two Hero Showcase panels are absent from this page only. Administrator showcase settings and uploaded assets remain available and unchanged in storage. An Important Updates strip appears only for a currently active, published administrator-configured text item in the Important Updates showcase category; built-in sample items do not appear. Quick Select cards retain their course/book counts and selection handlers with compact theme-aware ivory/navy/gold surfaces. Search, filtering and course cards retain their existing behavior. The public catalog page receives a page-scoped warm ivory/light or navy/dark background; unrelated pages and course-card artwork are unchanged.

The actual built Courses page passed responsive browser checks at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1366, 1440, 1536 and 1920px in English/Bengali and light/dark themes. No showcase panels, empty placeholders, horizontal overflow or large intro-to-Quick-Select gap were found. Search and class selection were exercised. A separate route-intercepted browser fixture verified the announcement strip appears for active administrator content; no test announcement was written to the database. Screenshots: [EN light desktop](screenshots/courses-discovery-after/courses-en-light-desktop.png), [EN dark desktop](screenshots/courses-discovery-after/courses-en-dark-desktop.png), [BN light desktop](screenshots/courses-discovery-after/courses-bn-light-desktop.png), [BN dark desktop](screenshots/courses-discovery-after/courses-bn-dark-desktop.png), [EN light mobile](screenshots/courses-discovery-after/courses-en-light-mobile.png), [EN dark mobile](screenshots/courses-discovery-after/courses-en-dark-mobile.png), [BN light mobile](screenshots/courses-discovery-after/courses-bn-light-mobile.png), [BN dark mobile](screenshots/courses-discovery-after/courses-bn-dark-mobile.png).

## 8. Accessibility

The shared header uses semantic nav links, route current state, a Radix dialog drawer, accessible names, keyboard focus styling and an Escape-close path. Browser verification of open/close, language/theme and keyboard operation depends on the final E2E result.

No WCAG 2.2 AA certification, axe scan, NVDA/VoiceOver/TalkBack session, contrast report, 200% zoom/reflow test, forced-colors review, or full focus trapping/restoration audit is claimed. Before launch check keyboard-only flows, modal focus trap/restoration, live statuses/errors, labels/alternatives, contrast, zoom, text spacing, reduced motion and screen-reader reading order.

## 9. AI and language verification

The assistant client sends selected site locale en/bn with the conversation. The API validates it and provides an explicit whole-answer language instruction; a clear request in the latest learner message takes precedence. Auto mode checks Bengali Unicode and a small Banglish vocabulary. Unit tests cover Bengali script, Banglish, English, selected language and override.

A Gemini API request was not performed: safe local mode removes provider credentials and disables external side effects. Model availability, account quota, cost, moderation, timeout/error behavior and current data terms therefore remain blocked. Detection is heuristic and ambiguous Banglish may default to English. Surrounding assistant UI copy remains English in the inspected page; complete Bengali assistant UI localization is open. Verify privacy notice and Google terms with the owner before sending learner content to a live model. Never send passwords, OTPs, payment credentials or confidential exam content.

Non-production QA with approved credentials must test EN/BN/Banglish, explicit language switching, contextual accuracy, refusal, answer-key non-disclosure, timeout/quota errors, logging privacy and spend alerts.

## 10. Payment verification

Reviewed source paths include /api/payment-requests, /api/admin/payment-requests, admin payment settings/mode/QR and SSLCommerz start/return/IPN. Source separates user submission from administrator approval and includes server-side verification logic. This is not merchant certification.

No gateway sandbox, wallet transfer, card authorization, SMS, callback, refund, settlement, or production payment setting was touched. Obtain approved sandbox account evidence. Test success/cancel/fail, mismatched amount/currency/reference, delayed/duplicate/replayed callback, idempotency, pending/approved/rejected access state, and notification failure in staging. Never request wallet PIN or OTP. **Payment release gate remains blocked.**

## 11. Database integrity

Prisma schema validation passed. All 15 existing migrations applied to the fresh disposable PostgreSQL 18.6 database at 127.0.0.1:55432/economics_studies_test. The DB smoke check confirmed 23 required application tables plus _prisma_migrations (24 total), nullable courses.owner_id for legacy compatibility, and a temporary table insert/read/delete inside a transaction. No persistent audit rows were added.

Production branch, pooled/direct URL mapping, grants, connection cap, backups, retention, restore, PITR, failover and row quality were not checked. No production data was read or mutated. Before release, identify the exact DB branch/role, inspect migration SQL/locks and legacy data, test a disposable restore, confirm backup/restore access, and run concurrency tests for reset tokens, unique assignment submission, enrollment, quiz limits and callback idempotency. Never run import/sync or migrations against production without explicit release authorization and a verified target.

## 12. API inventory and usage

There are 61 route modules. Main endpoint families:

- Public: GET /api/courses, /api/catalog-settings, /api/support; GET/POST /api/assistant.
- Auth: POST /api/auth/register, login, logout, profile; GET /api/auth/session; POST forgot-password, reset-password and suspension-appeals.
- Learning: /api/enrollments, /api/enrollments/[courseId]/progress, /api/quizzes/[courseId]/[weekIndex], /api/assignments and submissions, course reviews/questions/live, book orders, book PDF and student notifications.
- Admin: /api/admin/courses, books, book-orders, students, instructors, enrollments, landing, notices, payment requests/settings/mode, suspension appeals, quiz suggestions, session policy, lesson moderation, uploads and site images.
- Integrations: /api/payments/sslcommerz/{start,return,ipn}, /api/integrations/android-sms, /api/cron/notifications; course/media/material/image delivery endpoints.

Methods, field-level Zod schemas, status codes, ownership checks, response bodies and side effects are route-specific; use app/api/**/route.ts as the source of truth. No generated OpenAPI spec is present. Do not test write endpoints on production; use same-origin session and synthetic staging data.

## 13. Installation and safe local setup

Requirements: Node.js 22.12+, npm, local PostgreSQL, and the repository's package-lock. Do not share .env.local or credentials.

1. Install dependencies with npm ci.
2. Run scripts/qa-postgres.ps1 -Action start. This initializes a separate cluster under the OS temporary directory only if the directory is empty; it never resets an existing cluster.
3. Create or use an ignored .env.development.local with synthetic values and DATABASE_URL/DATABASE_URL_UNPOOLED pointing to 127.0.0.1:55432/economics_studies_test. Never paste a production URL into local safe dev.
4. With APP_ENV=test and NODE_ENV=test plus those loopback DB URLs, run npm run db:deploy and npm run db:check.
5. Run npm run dev:safe. This validates loopback DBs and removes external service credentials. Do not use npm run dev:lan for a production-like environment.
6. To stop only the test server: Ctrl+C. To stop local QA PostgreSQL: scripts/qa-postgres.ps1 -Action stop. The database directory remains so it can be inspected/reused.
7. Use npm test, npx tsc --noEmit, npx eslint app components lib scripts e2e playwright.config.ts, Prisma validate, and npm run test:e2e. The test database is disposable; never use production records.

## 14. Deployment and maintenance

Deployment provider/account and domain ownership are not verified. Do not infer Vercel plan, Git auto-deploy status, production branch, or DNS authority from vercel.json. Before any deployment: verify preview and production separation, exact commit, env scopes, DB branch/backup and migration review, storage policy, provider credentials, domain HTTPS and redirects, build/E2E, smoke tests, alert ownership, and rollback path. Production deploy/push was not performed.

Maintain by reviewing dependency/security advisories, database migration drift, email/provider failures, cron lag, storage usage, AI spend, payment queue, data retention, user access, backup restore, and current Bengali/English UI. Keep a release record and tested forward-fix or rollback plan.

## 15. Launch checklist

- [ ] Confirm domain owner, DNS provider, canonical host, HTTPS redirect, TLS expiry and Vercel project/account/plan (if Vercel is the actual host).
- [ ] Confirm source repository, release branch, current production commit, preview isolation and rollback access.
- [ ] Verify environment variables by name and scope without publishing values; confirm DB target and storage bucket policy.
- [ ] Configure supported cron frequency, CRON_SECRET, durable retry/overlap behavior and alerting.
- [ ] Close shared rate limit, CSP Report-Only, role E2E, payment sandbox and AI privacy/language gates.
- [ ] Run production dependency audit/build/tests on release commit and attach actual-app screenshot/accessibility reports.
- [ ] Verify backup/restore and migration review, RPO/RTO, owner and escalation contacts.
- [ ] Perform public read-only smoke test after authorized release; check login/registration only on preview with synthetic data.
- [ ] Get customer/admin owner acceptance. No production modification is authorized by this audit.

Current Vercel documentation distinguishes plans: Hobby scheduled frequency is once per day with hourly precision, while Pro/Enterprise supports per-minute precision. Current plan must be confirmed in the account console. See Vercel [Cron Jobs documentation](https://vercel.com/docs/cron-jobs) and [plan documentation](https://vercel.com/docs/plans).

## 16. Customer handover — বাংলা

### প্রকল্পের পরিচিতি
Economics Studies হলো অর্থনীতি শেখার ওয়েব প্ল্যাটফর্ম। এখানে প্রকাশিত কোর্স, বই, শেখার উপকরণ, কুইজ, অ্যাসাইনমেন্ট, অগ্রগতি, নোটিশ এবং AI সহায়ক পাওয়া যায়। কোন সুবিধা দেখা যাবে তা প্রকাশিত কনটেন্ট, অ্যাকাউন্টের অনুমতি এবং চালু করা সেবার ওপর নির্ভর করে।

### শিক্ষার্থীর ব্যবহার
1. Courses বা Books থেকে বিষয় খুঁজুন; তথ্য ও মূল্য দেখে বিস্তারিত পেজ খুলুন।
2. অ্যাকাউন্ট তৈরি করে লগইন করুন। অনুমোদন বা কোর্সে ভর্তি দরকার হলে পেজের নির্দেশনা অনুসরণ করুন।
3. Dashboard/My Learning-এ নিজের কোর্স, কাজ, কুইজ, অগ্রগতি ও নোটিফিকেশন দেখুন।
4. কুইজ/অ্যাসাইনমেন্টে সময়সীমা ও জমা দেওয়ার নিয়ম পড়ে উত্তর পাঠান; ফল/মার্ক অনুমোদিত পর্যায়ে দেখুন।
5. AI Tutor-এ সংবেদনশীল তথ্য লিখবেন না। AI সুবিধা বন্ধ থাকলে প্রশাসককে জানান।
6. Language control দিয়ে English বা বাংলা এবং theme control দিয়ে light/dark বেছে নিন।
7. লগইন সমস্যা হলে Forgot password ব্যবহার করুন। সহায়তার জন্য সাইটে কনফিগার করা Support লিংক ব্যবহার করুন।

### প্রশাসকের ব্যবহার
1. অনুমোদিত Admin account দিয়ে Admin Panel-এ প্রবেশ করুন।
2. কোর্স/বই/নোটিশ/প্রশাসনিক মডিউলে পরিবর্তন করার আগে সঠিক রেকর্ড নির্বাচন করুন; প্রকাশ, মূল্য, ভর্তি ও অনুমোদনের তথ্য পুনরায় যাচাই করুন।
3. Landing/About অংশে বিদ্যমান branding settings-ই ব্যবহার করুন; production branding এই audit-এ বদলানো হয়নি।
4. Payment request যাচাই না করে ভর্তি অনুমোদন দেবেন না। PIN/OTP কখনো চাইবেন না।
5. Quiz-এ Google Drive stimulus দিলে “Anyone with the link — Viewer” অনুমতি লাগবে। লিংক-সহ যে কেউ ছবিটি দেখতে পারে; গোপন প্রশ্ন/পরীক্ষার ছবি দেবেন না।
6. AI suggested question একটি খসড়া; সম্পাদনা ও যাচাই করে তবেই প্রকাশ করুন।
7. বড় পরিবর্তনের আগে অনুমোদিত backup, staging পরীক্ষা ও release window নিশ্চিত করুন।

### সীমাবদ্ধতা
AI, পেমেন্ট sandbox, email/SMS, admin/student role tests, production database backup/restore, production DNS/plan এবং load capacity এই audit-এ live ভাবে যাচাই করা হয়নি। তাই বর্তমান সুপারিশ NO-GO, যতক্ষণ না launch checklist-এর blocker গুলো সমাধান ও অনুমোদিত হয়।

## 17. Maintenance and incident recovery

- **Site unavailable:** check hosting status, deployment logs and current release; use approved rollback only after confirming data/schema compatibility.
- **Database connection/migration error:** stop repeated deployment attempts, confirm branch/hostname and pooled versus direct URL, inspect migration status, restore/backup evidence and provider connectivity. Never point local development at production.
- **Login/reset issue:** confirm provider configuration and mail delivery through approved test account; do not share reset tokens or passwords in logs.
- **Uploads/media missing:** check storage endpoint/bucket policy, object key and response status. Do not change existing database asset references or delete bucket content as a first response.
- **Payment discrepancy:** preserve transaction references privately, check server verification and administrator review audit trail; do not grant access manually without owner approval and verified records.
- **Notifications delayed:** inspect cron schedule/auth/handler logs and queue backlog; current once-daily schedule is a known gap.
- **AI unavailable:** verify key/model/quota in authorized provider console; do not paste credentials into tickets. Provider is intentionally disabled in safe local mode.
- **Recovery rehearsal:** owner must document backup source, restore steps, RPO/RTO, validation queries, contact/escalation and authorization. This audit did not execute recovery.

## 18. Known limitations and final acceptance

Current blockers: deployed public header differs from this checkout and the deployed commit is unknown; synthetic student/admin end-to-end tests; access-control/concurrency review; AI provider test; payment sandbox; provider/DNS/account evidence; cron frequency and shared rate limiting; CSP plan; backup/restore rehearsal; performance/observability; full accessibility; all-theme/language screenshots and customer acceptance.

**Final recommendation remains NO-GO until the owner signs every relevant P0/P1 gate.** Existing live data and administrator settings were preserved. This report does not authorize deployment, migration, payment operations or production edits.

## 19. Footer developer contact profile — local QA

The shared footer now renders the copyright year at runtime and, by default, shows a subtle `Designed & Developed by Md Tanzimul Hasan Jim` credit. The developer name opens a responsive contact dialog with the supplied name, title, email, and phone, plus copy, `mailto:`, and `tel:` actions. The interface labels are localized in English and Bengali. This profile is separate from customer support. An authorized administrator can hide or show the credit in the existing Landing/About editor; the setting is stored in the existing landing-page configuration JSON, with a default of visible, and needs no schema migration.

Local QA: `npm run build`, `npx tsc --noEmit`, targeted ESLint, `npm test` (50 passing), `git diff --check`, and the actual shared-footer Playwright test passed. Browser checks exercised English/Bengali, light/dark modes, viewport widths 320, 360, 375, 390, 414, 430, 768, 1024, and 1440px; they checked the current year, contact links, clipboard actions, responsive bounds, keyboard focus containment/restoration, Escape, and backdrop dismissal. Actual application screenshots are saved under `docs/screenshots/developer-contact-after/` for desktop and mobile in all four locale/theme combinations. QA used the isolated loopback PostgreSQL cluster only; no production records were changed. Nothing was pushed or deployed.

These checks cover the new footer profile only. They do not replace the broader launch blockers and acceptance items in this audit.

## 20. Book academic-level consistency and counting — local QA

Book academic level remains in the existing `books[].level` field inside the landing-page JSON configuration; no database schema migration is needed. New and changed values are stored as `SSC`, `HSC`, `HONOURS`, or `MASTERS`. The admin form requires an explicit selection from those four values, with English/Bengali labels. The separate category/subject field is unchanged. The shared settings save path validates new or changed values server-side and rejects missing or unsupported values.

Compatibility uses only clear aliases: case/spacing/punctuation variants of SSC/HSC, Bengali `এসএসসি`/`এইচএসসি`, and `Honours`/`Honors`/`অনার্স` or `Masters`/`মাস্টার্স` normalize to the canonical code. These values normalize on settings reads and persist canonically on the next admin save. Unknown or missing values are retained without guessing, flagged for admin classification, and excluded from class counts until classified. Production book records were not inspected or changed; an authorized owner should review the live catalog after release and classify flagged entries. There is no one-time production migration to roll back.

The `/api/catalog-settings` response remains the source for published book counts. The Courses page computes one count map from that response, shared by quick-select cards and class filters; language changes only the labels. Book save paths revalidate the homepage, Courses and Books routes plus the catalog settings endpoint. Course-count logic is unchanged.

Isolated PostgreSQL/browser QA exercised the real shared admin form and APIs with temporary synthetic records, then restored the initially empty QA settings/users/payment rows/orders. Counts below are English internal-code totals; unknown and missing legacy values are not counted until classification.

| Verification point | SSC | HSC | HONOURS | MASTERS | Courses |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before synthetic book creation | 0 | 1 | 1 | 0 | 19 |
| After classification and creating one per level | 2 | 3 | 2 | 2 | 19 |
| After editing one HSC book to SSC | 3 | 2 | 2 | 2 | 19 |
| After unpublishing one Masters book | 3 | 2 | 2 | 1 | 19 |
| After republishing Masters and deleting one SSC book | 2 | 2 | 2 | 2 | 19 |

The initial count of HSC 1 and HONOURS 1 came from Bengali HSC and `Honors` legacy test labels. A `Bachelor` value and a missing value were shown as needing classification; after explicitly assigning SSC and MASTERS, both contributed to their selected counts. The API rejected missing/unsupported values (400), returned 401 for a guest and 403 for a student, and accepted the authorized admin. The student book-order endpoint still accepted a valid synthetic order (201). Filtering `HONOURS` returned the two expected books.

Verification passed: optimized production build, TypeScript, ESLint, `npm test` (58 passing), `git diff --check`, and `scripts/qa-book-academic-levels.mjs`. ESLint now ignores nested Next.js generated `.next` output and `next-env.d.ts` files so build artifacts under `artifacts/` do not produce false lint errors. Actual-app screenshots, including before/after counts and bilingual admin selectors, are under `docs/screenshots/book-levels-after/`. The QA script refuses non-loopback application/database URLs and requires `test` in the database name. No production records were touched and no push/deployment was performed.

## 21. Quick Select animated academic cards — local visual QA

Updated the continuously animated class cards to use bright, visibly colorful surface gradients instead of the former dark glass appearance. HSC uses sky blue, royal blue, electric indigo, and cyan; SSC uses mint, vibrant green, emerald, and teal; Honours uses lavender, purple, violet, and indigo; Masters uses golden yellow, amber, orange, and burnt orange. Color-tinted contrast is localized behind the class title; the Courses action stays translucent glass, and the deeper tint is reserved for Books. The flowing border uses an 8-second cycle and aurora cycles use 7.2–10 seconds with different phase offsets. The compact two-column mobile/four-column desktop grid, course and book actions, and database-derived counts remain unchanged. English/Bengali labels, both color themes, focus states, and reduced-motion fallback are retained.

Actual shared Courses-page browser QA verifies the requested palette values and surface brightness, that the card, aurora, and shimmer animations run without hover, that the ambient layer changes over time, count/action buttons remain operable, and no horizontal overflow occurs at 320, 360, 390, 430, and 768 CSS pixels. It checks the full English/Bengali × light/dark combination set, reduced-motion static treatment, white-text contrast on the local text surfaces (minimum measured palette ratio 4.55:1), and 44px action touch targets. A short mobile browser capture is included. At 390px, a 1.2s Chromium animation sample measured about 60 FPS, zero frame gaps over 50ms, and a maximum observed frame gap of 33ms; card bounding boxes remained unchanged across the animation. Screenshots at separate animation times and the recording are saved under `docs/screenshots/quick-select-aurora/`.

The animation uses contained CSS pseudo-elements and transforms/opacity; there are no animation packages, JavaScript frame loops, extra requests, or layout-changing keyframes. Reduced-motion users receive a static layered gradient. Production data and deployment were not involved.

## 22. Minimal public book cards — local visual QA

Public Books and Courses-page bookshelf cards now display only the existing cover and a compact information row below it: title on the left and current selling price on the right. The card width follows the cover's displayed width, constrained to the same 220px maximum used by the existing cover frame. No parent panel or horizontal padding is added around the cover. Author, category/level, format badge, discount/original price, availability and purchase action remain on the existing Book Details page; no book data or backend behavior changed. Whole published-book cards navigate to their existing detail route and expose a visible keyboard focus ring. Demo shelf samples without persisted detail routes remain noninteractive samples.

The cover's visible sizing preserves the previous `object-fit: contain` result for portrait, square and landscape sources, including 190px mobile/tablet and 200px desktop portrait heights. The wrapper has the same aspect ratio as the displayed image, removing empty side gutters without cropping, stretching or zooming the cover. Long Bengali titles wrap within the compact row without overlapping the price.

Actual application browser QA used an isolated loopback PostgreSQL test database. It checked the published Books listing and Courses bookshelf, long Bengali text and price positioning, unchanged cover-frame heights, card keyboard activation and navigation, detail-page availability/purchase content, and no horizontal overflow at 320, 360, 390, 430, 768, 1024 and 1280px. Unit tests passed (58); TypeScript, focused ESLint, production build and `git diff --check` passed. Before screenshots are in `docs/screenshots/book-cards-minimal-before/`; after screenshots for desktop, tablet, Bengali mobile, Book Details and the Courses bookshelf are in `docs/screenshots/book-cards-minimal-after/`. No production records were accessed or modified.

## 23. Books page Bengali/English interface — local QA

Moved the public Books page's visible interface copy into the existing bilingual message system and a client view subscribed to the existing language context. Switching EN / বাংলা updates the heading, introduction, return link, sample and unpublished-book notices, academic-level empty state, demo sample titles and localized prices immediately without reloading the page. Added the missing shared-footer dashboard and sign-in translations visible on this route. Administrator-entered book titles and cover artwork remain original catalog content; they are not rewritten or guessed as translations. No schema or database changes were made.

Actual browser QA on the isolated local app clicked Bengali and English on the Books page and checked the translated heading, return link, footer links and immediate switch back. It also exercised the existing catalog/card routes. TypeScript, ESLint, unit suite (59 passing), production build and `git diff --check` passed. No production data was read or modified.

## 2026-12-15 production audit addendum

This addendum supersedes older release-status and routing snapshots in the historical audit below. The current canonical website is `https://bdeconomics.com/`; `/` directly renders the course catalog and `/about` remains separate. The detailed rolling evidence, current blockers and exact release SHA are maintained in `TASK_PROGRESS.md`.

A real Chromium rendering check (Chrome 159.0.8154.59) found that the About page was exposing sample instructor/community preview data in Production. The source path was the demo-settings fallback followed by public serializers that permitted demo entries when no genuine profiles existed. The production fix changes only the public serializers to exclude demo-flagged entries; Admin preview data and its UI remain available. It preserves all database records and production settings. Regression tests cover empty public output for demo-only settings and continued admin demo generation.

Before the fix release, read-only production checks returned HTTP 200 for `/`, `/courses`, `/about`, `/books`, `/assistant`, `/login`, `/sitemap.xml`, `/robots.txt`, `/api/courses`, and `/api/catalog/books`. Public API counts at that time were four courses and three books; sitemap contained eleven same-origin entries. Chromium showed correct 390px catalog counts (HSC 2, Honours 2, SSC 0, Masters 0), no horizontal overflow, and no uncaught browser exceptions in sampled root and About light/dark renders. The About screenshot showed the placeholder defect described above; post-release verification is required before treating it as resolved in Production.

Validation of the source correction passed: 157/157 unit tests, TypeScript, ESLint, diff check, and isolated optimized production build. Build used loopback-only QA database URLs and did not contact Production or paid/provider APIs. No database migration or write occurred.

Do not infer that unverified stored About copy, instructor identity, credentials or profile photo are true. Public editorial content that names the historical `Economics Studies` label and uses a generic classroom image remains for owner review; it was not rewritten or removed without verified replacement content.

### Production follow-up: placeholder and public-count verification

Commit `a4d38c9db9f5e15ff86688fb20deaa19e979a372` was pushed to `main`; its Vercel status check succeeded. A real Chrome 159 visit to the live root and About page verified the public demo instructor and demo Facebook entries are gone while the configured official YouTube Community remains. At 390px the course catalog hydrated with four cards and the four class counts; neither sampled theme showed horizontal overflow or uncaught browser errors. The associated after screenshots are stored outside the repository at `D:\VPS-Testing\QA\final-client-handoff-20261215\release-a4d38c9`.

A targeted live API comparison then found that YouTube Community statistics reported six published courses while the actual public catalog API reports four. The previous SQL count omitted the same content-quality filtering that removes unfinished admin-instruction records from the public catalog. The displayed student total was three distinct enrolled accounts, although the feature is described as registered students. A targeted correction now derives course count from the shared cached public-course list and counts approved, currently unsuspended student accounts; the bilingual label reflects registered students. It does not expose individual data or write to the database. This second correction passed 158 unit tests, TypeScript, ESLint, diff check, and an isolated production build; deployment and live count equality still await verification.
