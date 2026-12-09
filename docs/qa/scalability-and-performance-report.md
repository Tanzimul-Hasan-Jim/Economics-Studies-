# Economics Studies — Scalability, Rendering, and Performance Review

> **Release-closure update (9 December 2026):** the earlier upload/CSP paragraphs below describe the pre-closure state and are superseded by the latest report in [final-production-readiness-report.md](final-production-readiness-report.md). Course video upload now uses the existing Neon S3-compatible bucket with short-lived presigned direct upload, server-side completion/signature verification, immutable final keys, protected signed reads, and orphan cleanup. Local CSP report-only and enforcing tests passed on representative public routes; storage, payment, Drive, Gemini, and provider-backed video still require preview verification. Current one-pass Lighthouse mobile-emulation scores were Courses **0.69** and Books **0.72** with high simulated TBT (3,215ms and 1,959ms); do not interpret these as production CWV. No production/Vercel/DNS configuration was changed.

**Review date:** 9 December 2026 (Asia/Dhaka)
**Scope:** bounded local QA only; no production database, Vercel configuration, DNS, or deployment was changed.

## সংক্ষিপ্ত বাংলা সারাংশ

- কোর্স ক্যাটালগ, ল্যান্ডিং সেটিংস ও এনরোলমেন্ট কাউন্টে ৬০ সেকেন্ডের শেয়ার্ড সার্ভার ক্যাশ এবং পরিবর্তনের পর ট্যাগভিত্তিক invalidation যোগ হয়েছে।
- কোর্স রিভিউয়ের N+1 query কমিয়ে একটি SQL query করা হয়েছে; enrollment count এখন database aggregation ব্যবহার করে।
- ৬৬টি unit test, TypeScript, ESLint, production build, স্থানীয় synthetic query-plan পরীক্ষা এবং API smoke test পাস করেছে।
- production Firewall, upload limit, আসল ট্রাফিকের performance ও কিছু আগের launch blocker যাচাই হয়নি; তাই এখনকার সিদ্ধান্ত **NO-GO**। Production data, deploy বা push করা হয়নি।

## Executive summary

This phase made targeted data-fetching and cache improvements without changing the database schema or adding a hosted service:

- Public course data and shared landing-page settings now use Next.js server Data Cache entries with a 60-second safety revalidation and explicit tags.
- Course saves/deletes, review creation, landing/book settings changes, enrollment approval, and enrollment changes invalidate the relevant cache tags.
- The course listing no longer makes one latest-review query per rated course. It uses one SQL statement with a lateral top-1 lookup that reuses the existing `(course_id, created_at)` index.
- Course enrollment counts are aggregated in PostgreSQL and cached as serializable key/value pairs. The old code fetched every enrollment row and counted in application memory.
- Public course API responses omit instructor/owner IDs. Public catalog settings now return only currently visible showcase items and published books.
- Admin course JSON requests are bounded at 4 MiB. Existing authentication, AI, order, payment, and upload body guards remain in place.
- Authentication rate limiting now checks the IP bucket before the email bucket. Requests already over the IP threshold do not create or update a per-email bucket.

No new database index or migration was justified. `economics_studies_test` remains at **16/16 migrations applied**. No code is deployed or pushed.

## 1. Existing architecture and security findings

### Runtime and database

- The repository is a Next.js 15 App Router application with Prisma 7.10.1.
- `lib/prisma.ts` uses `PrismaNeon` when `DATABASE_URL` is a Neon pooled hostname (`-pooler.`), and `PrismaPg` for local PostgreSQL. It rejects an unpooled Neon URL for application traffic.
- `prisma7.config.ts` uses `DATABASE_URL_UNPOOLED` for migrations when provided; production application code is expected to use the pooled `DATABASE_URL`.
- A module-level Prisma client is reused in each warm Node process. This helps warm serverless instances, but a cold function still creates its own client and pool. The project’s Neon/Vercel regions and production pool limits could not be inspected without project credentials.
- Most app pages are rendered dynamically because the root layout reads the language cookie and database-backed site branding. Private pages also require per-request identity and authorization.

### Vercel edge protection

Repository code cannot confirm or change the project’s Vercel Firewall configuration. Vercel’s platform DDoS mitigation and Firewall are available at the edge; automated DDoS mitigation is available on all plans. Custom WAF rules are also available on all plans. Fixed-window WAF rate limiting is a Pro feature; Vercel documents regional pricing starting at **$0.50 per million allowed requests**. Token-bucket rate limiting and managed OWASP rulesets are Enterprise features. See [Vercel DDoS mitigation](https://vercel.com/docs/vercel-firewall/ddos-mitigation), [WAF custom rules](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules), and [WAF usage and pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing).

No Vercel rule was applied because this workspace has no verified project dashboard/API authorization, and production firewall actions can block real students, payment callbacks, or scheduled jobs. Cloudflare was not added: the site already runs on Vercel, which provides edge DDoS mitigation and WAF controls without adding a second proxy/DNS layer.

### Application rate limits and abuse amplification

The existing shared limiter remains an atomic PostgreSQL upsert keyed by HMAC hashes, so separate app instances share counters. It protects login, registration, password reset, suspension appeals, AI Tutor, manual payment, SSLCommerz start, book orders, and selected administrative AI actions. The earlier two-instance QA run remains valid: 20 concurrent AI Tutor requests shared one limit, with 10 limited and 10 reaching the expected validation response.

This phase reduced identity-bucket writes for abusive login/reset/signup traffic by checking the IP bucket first. If the IP bucket is exhausted, the request exits before writing an email-key bucket. Rotating source IPs can still create many hashed email buckets; daily cleanup and edge filtering remain necessary. A database limiter alone cannot absorb volumetric DDoS traffic.

The rate-limit table already has a `reset_at` index. The daily scheduler deletes expired buckets. That cleanup is not a volumetric defense and should be observed if a high-cardinality attack occurs.

### Request limits and expensive handlers

- Login, password reset, signup JSON, suspension appeal, AI Tutor, payment, and book-order requests use bounded-body parsing.
- Admin course creation and editing now cap JSON bodies at 4 MiB before parsing and schema validation.
- Course video upload code accepts files up to 50 MiB, while Vercel’s request-body limit depends on project configuration. Vercel’s 20 MiB request-body option is a public beta requiring `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` and the 4 GB memory setting; even that is below the app’s 50 MiB video limit. See [Vercel’s large request body announcement](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib).
- The existing S3-compatible object storage can support a future presigned direct-upload flow, which would avoid proxying large files through a function. That flow was not introduced here because it requires coordinated client/API/storage testing. Until then, large uploads need a confirmed Vercel configuration or a product-level upload limit.
- The quiz-question suggestion route has an explicit 60-second maximum duration. Other endpoints use platform defaults and provider request timeouts; a blanket longer duration was not added because it increases runaway invocation cost.

## 2. Rendering and caching strategy by route

The root layout reads a language cookie and site settings, so current page output is dynamic. The work uses the Next.js Data Cache for safe shared database reads instead of changing the root layout or forcing static rendering. This avoids serving the wrong initial language or caching personalized data. Pages still render through Server Components where already applicable; course search, filters, quick selections, and other interactive controls remain client-side.

| Route / route family | Current rendering | Data and cache policy |
|---|---|---|
| `/` | Dynamic redirect to `/courses` | No page data; root layout is dynamic. |
| `/about` | Dynamic server page | Shared site settings use the 60-second tagged settings cache; admin save invalidates it. |
| `/courses` | Client-interactive catalog inside a dynamic layout | Public course and enrollment-count data are read from tagged 60-second server caches; browser filtering/search remain interactive. |
| `/courses/[id]` | Dynamic server page | Reads public course data from the shared tagged cache. No user-specific enrollment/payment decision is cached. |
| `/courses/[id]/enroll` | Dynamic server page | Public course lookup uses the public-course cache. Enrollment/payment submission and authorization remain uncached. |
| `/books` | Dynamic server page | Reads the shared site settings cache; book filtering uses published records. |
| `/books/[id]` | Dynamic server page | Reads the shared settings cache. Order status, PDF entitlement, and user data remain request-specific and uncached. |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Dynamic/client forms in dynamic layout | No shared user/session cache. Mutations remain uncached and rate-limited. |
| `/assistant` | Client experience with dynamic API calls | AI requests, account context, and provider responses are never cached. |
| `/dashboard`, `/dashboard/my-courses`, `/dashboard/assignments`, `/learn/[courseId]`, `/quizzes/[courseId]/[weekIndex]`, `/certificates/[courseId]`, `/leaderboard/[courseId]`, `/profile` | Dynamic/private | Session, authorization, progress, quiz attempts, assignments, and certificates are read per request; no shared private cache. |
| `/admin`, `/admin/preview/**` | Dynamic/private | Admin checks and all editor/order/payment data remain per request. Writes invalidate public data tags where appropriate. |
| `/live-updates` | Dynamic with optional Neon Realtime client | Current user role and recent announcements are request-scoped; realtime subscription data is not cached. |
| `/api/courses` | Dynamic Route Handler | Response is not CDN-cached. Public course records and enrollment aggregates use 60-second tagged server Data Cache entries. |
| `/api/catalog-settings` | Dynamic Route Handler | Shared site settings use the tagged server cache. Response filters out unpublished books and hidden/draft/out-of-window showcase entries. |
| Payment, enrollment, auth, protected material, notification, and admin APIs | Dynamic | No shared response or authorization cache. Rate limits and existing access checks remain in force. |

Cache tags and invalidation points:

- `public-courses`: course create/update/delete and course review creation.
- `landing-settings`: successful landing-page or book catalog settings saves.
- `course-enrollment-counts`: successful enrollment creation/removal and payment approval that activates enrollment.

The 60-second expiry is a fallback for scheduled publication changes or an unhandled write path. Mutations handled by the application invalidate their tag immediately. No `s-maxage` CDN cache was added: Next.js on-demand invalidation does not automatically purge an independent CDN response cache before its TTL. See [Next.js CDN caching](https://nextjs.org/docs/app/guides/cdn-caching) and [revalidateTag](https://nextjs.org/docs/15/app/api-reference/functions/revalidateTag).

## 3. Database query patterns and indexing

### Confirmed query improvements

1. **Course listing latest reviews:** replaced an N+1 set of `findFirst` queries with one SQL statement. The statement unnests the rated course IDs and uses a lateral `ORDER BY created_at DESC LIMIT 1` lookup per course. PostgreSQL uses the existing review index.
2. **Enrollment counts:** replaced `findMany()` of full enrollment records plus a JavaScript counting loop with `GROUP BY course_id` and `COUNT(*)`. The result is cached as a serializable array and reconstructed into a `Map` after retrieval.
3. **Public data reads:** course and site-settings reads now reuse a shared 60-second Next.js Data Cache entry across requests; write handlers invalidate it by tag.
4. **Public response minimization:** `/api/courses` omits `content`, WhatsApp group URL, and internal `ownerId`. Full course content is still available through the intended detail/learning flows.
5. **Public settings filtering:** `/api/catalog-settings` no longer sends disabled, draft, out-of-window, or otherwise invisible showcase items to every visitor.

### Existing useful indexes inspected

No new index was added because schema and query patterns already provide the necessary lookup paths:

| Workload | Existing index/constraint | Assessment |
|---|---|---|
| User lookup and role | unique `users.email`; `users(role, account_status)` | Supports login/email uniqueness and role/status filters. |
| Session validation | unique `sessions.token_hash`; `sessions(user_id, expires_at)` and unique `(user_id, device_id)` | Supports hash lookup, device policy, and expiry filtering. |
| Public courses | `courses(published, publish_at)`, category, owner | Supports publication/category and ownership filters. Public course JSON remains stored in the existing JSONB column. |
| Enrollment lookup/count | unique `(user_id, course_id)` plus `enrollments(course_id)` | Supports user/course entitlement and the course-group aggregate. |
| Reviews/latest review | unique `(user_id, course_id)` plus `course_reviews(course_id, created_at)` | The latter is used by the batched lateral top-1 lookup. |
| Payments and orders | unique transaction IDs; status/time and student/course/status indexes | Supports duplicate prevention, queue review, and account lookup. |
| Quiz and assignments | unique attempt `(user_id, course_id, week_index)`; assignment course/due index; submission uniqueness and student/time index | Matches attempt and assignment operations. |
| Notifications and limiter | user/read/available index; recipient/read/activated index; rate bucket `reset_at` index | Supports recipient feeds, due processing, and cleanup. |

Books remain inside the existing site-settings JSON document. Adding a book-level SQL index would require schema normalization/migration and is not justified by current query evidence. Search and filters currently operate on the public catalog payload; if catalogs grow substantially, a paginated relational catalog is a future data-model project.

### EXPLAIN and equivalent algorithm benchmark

`scripts/qa-query-plans.mjs` generated 500 synthetic users, 50 synthetic courses, 25,000 enrollment rows, and 5,000 review rows inside a transaction on `economics_studies_test`. It ran `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` and application-level round-trip benchmarks, then rolled the transaction back. The test database had no corresponding production records.

| Operation | Before | After | Local result |
|---|---|---|---|
| Public enrollment count | 25,001 full rows returned and counted in Node | 51 grouped rows returned by PostgreSQL | Median **141.88 ms → 5.91 ms**; approximate JSON payload **6,025,210 → 3,741 bytes** (about 99.94% smaller). |
| Latest comments for 10 rated courses | 10 sequential database round trips | 1 lateral query with 10 indexed top-1 lookups | Median **1.822 ms → 0.366 ms**; p95 **2.551 ms → 1.091 ms**. Both return 10 rows / ~1,031 bytes. |
| Enrollment plan | Full-row application query | `GROUP BY course_id` aggregate | `EXPLAIN ANALYZE` returned 25,001 scan rows versus 51 aggregate rows. The aggregate uses more database CPU than a scan of only the narrow `course_id` column, but the old Prisma call fetched every enrollment column. End-to-end serialization/transfer dominated this isolated benchmark. |
| Review plan | Repeated index lookup per rated course | One nested-loop plan with lateral index lookup | Existing `course_reviews_course_id_created_at_idx` was used; plan execution about **0.205 ms** for 10 rated courses in this run. |

These are warmed local loopback measurements on a small synthetic test instance, not production latency or a capacity estimate. The raw plan and reproducible command are available through the script; the transaction rolled back.

## 4. Controlled application concurrency and request measurements

Built app ran locally against the isolated PostgreSQL QA database. Requests below used five concurrent clients and no external services:

| Endpoint | Requests | Median | p95 | Observed throughput | Status |
|---|---:|---:|---:|---:|---|
| `/api/courses` | 20 | 15.39 ms | 25.98 ms | 208.2 req/s | All 200 |
| `/api/catalog-settings` | 20 | 9.89 ms | 16.16 ms | 303.1 req/s | All 200 |

This is a short local smoke benchmark, not a maximum-throughput or supported-student claim. The prior shared-limiter two-instance test and the synthetic payment/order concurrency test were reused and rerun against the built local app. No live service was targeted.

## 5. Asset and frontend review

- The latest `next build` reports first-load JavaScript of about **219 kB** for `/courses`, **169 kB** for `/books`, and **263 kB** for `/admin`; shared first-load JavaScript is about **103 kB**. These are build bundle figures, not Lighthouse scores.
- No approved course/book card, animated Quick Select card, navigation, or branding design was changed.
- Catalog data is smaller at the endpoint now because course curriculum, internal owner IDs, and WhatsApp invite URLs are excluded from the listing response.
- Public image/video hosting and existing Next image handling remain unchanged. Google Drive and embedded video origins are still allowed by the existing report-only CSP.
- No Lighthouse lab run or field Core Web Vitals data was available. LCP, INP, CLS, and production CDN cache-hit ratios therefore remain unmeasured. The build and local request results must not be presented as production CWV.

## 6. Route request and authorization safeguards

- Public catalog GETs return only published course/book content intended for visitors.
- Student/dashboard, admin, payment, enrollment, quiz, progress, and material authorization stays dynamic and per request. No auth decision or personal response is inside the new cache wrappers.
- Payment callback URLs and cron are not rate-limited by a new app rule. Existing gateway verification, cron bearer secret, payment idempotency, and role checks remain unchanged.
- Bounded request parsing for admin course mutations rejects bodies above 4 MiB before JSON parsing. Existing upload validation still enforces file type/signature and its configured size cap.
- A public catalog API previously serialized the internal course `ownerId`; that identifier is now omitted.

## 7. Neon connection and region considerations

The repository enforces a pooled Neon hostname for application traffic and reserves `DATABASE_URL_UNPOOLED` for migration tooling. Prisma is initialized once per warm module instance. No extra database, Redis, or connection broker was added. The Neon compute region, autosuspend behavior, pooling size, Vercel function region, and production connection graph are private project settings and were not inspected. The owner should verify Vercel functions and Neon compute are region-aligned and monitor active/idle connections, pool wait time, compute hours, storage, and egress before increasing traffic.

## 8. Migration and rollback

**This phase adds no Prisma schema change and no migration.** The isolated test database was checked: **16 migrations found, schema up to date**.

Rollback is a code rollback only: revert the changes to `course-store`, `learning`, `payment-store`, the affected API routes, and the QA scripts. Existing records are unchanged. Cache entries expire within 60 seconds; code mutations trigger tag invalidation. No manual SQL rollback or production cleanup is needed.

## 9. Owner configuration checklist

Before launch, a Vercel project administrator should:

1. Open **Project → Firewall** and confirm DDoS mitigation is active and review the live traffic view/alerts.
2. Add log-only rules first for abusive POST traffic on `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, `/api/assistant`, `/api/payment-requests`, `/api/book-orders`, `/api/admin/upload`, and `/api/admin/site-images`. Observe legitimate traffic before enabling rate-limit/challenge actions.
3. Keep `/api/payments/sslcommerz/return`, `/api/payments/sslcommerz/ipn`, and `/api/cron/notifications` out of blanket challenge/deny rules. Gateway retries and Vercel cron requests must reach their existing signature/secret verification handlers.
4. If using Vercel Firewall rate limiting, confirm the account plan and regional usage charges first. Fixed-window WAF rate limiting is a Pro feature with usage pricing starting at **$0.50 per million allowed requests**; Enterprise offers additional rate-limiting options. Managed OWASP rulesets are Enterprise-only. See [Vercel WAF pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing).
5. Configure spend alerts/hard limits according to the selected plan. Do not enable the 20 MiB request-body beta merely to keep 50 MiB video uploads working; instead plan a direct presigned upload flow using the already-configured S3-compatible storage, or define a tested platform-supported limit.
6. Verify Neon pooler and compute region against Vercel function regions; choose alignment based on real traffic geography and measure before changing regions.

No new paid infrastructure is required by the code changes. Vercel Pro WAF rate limiting, Enterprise rulesets, large-upload architecture, domain, payment-provider fees, and usage-based Neon/Vercel compute are owner-selected costs. No Cloudflare, Redis, or new storage service is recommended at this stage.

## 10. Remaining risks and launch decision

### Mandatory before commercial launch

- Owner confirms Vercel Firewall rules, plan, spend alerts, and cron/payment callback exceptions; this cannot be verified from the repository.
- Resolve the 50 MiB upload UI versus Vercel request-body limit; use tested direct-to-storage uploads or a verified platform configuration.
- Complete the previously documented payment sandbox, permanent domain/callback, full localization, and physical mobile/browser checks from the [production readiness report](final-production-readiness-report.md).
- Review the outstanding report-only CSP `eval` capability probe before enabling enforcement.
- Obtain production-shaped observability for Neon connection/pool usage and real Vercel CWV before capacity commitments.

### Optional after launch

- Paginate large admin collections (students, assignments/submissions, book orders, and payment history) after recording actual row counts and UI needs.
- Move course title search/filtering server-side if public catalogs grow beyond a modest payload.
- Normalize books out of the settings JSON document if measured catalog size/query latency justifies the migration.
- Add a separately approved presigned S3 upload flow for large lesson videos.
- Use Lighthouse and field Core Web Vitals with representative traffic; do not claim a student concurrency ceiling from the current QA sample.

**Recommendation: NO-GO for commercial launch until the mandatory owner items above are resolved.** The code-level query/cache improvements are ready for review, but WAF settings, production region/connection telemetry, upload limits, and real-world Core Web Vitals are not verified. No push or deployment was made.

## 11. Changed files in this phase

- `lib/course-store.ts` — public course cache, batched latest-review query, cache invalidation, public owner identifier omission at API boundary.
- `lib/learning.ts` — server-side grouped, cached enrollment counts and invalidation.
- `lib/landing-page-store.ts` — tagged, 60-second site-settings data cache invalidated after saves.
- `lib/payment-store.ts` — enrollment count invalidation on successful approval.
- `app/api/auth/{login,register,forgot-password,suspension-appeals}/route.ts` — IP-first rate-limit checks.
- `app/api/admin/courses/route.ts` — 4 MiB bounded request parsing.
- `app/api/admin/enrollments/route.ts` — enrollment-count invalidation on removal.
- `app/api/courses/route.ts` — remove internal owner ID from public output.
- `app/api/courses/[courseId]/reviews/route.ts` — invalidate public course data after review creation.
- `app/api/catalog-settings/route.ts` — send only published books and visible showcase items.
- `scripts/qa-query-plans.mjs` — isolated transactional 500-user/50-course query-plan and algorithm benchmark; rolls back fixtures.
- `scripts/qa-course-reorder.mjs`, `scripts/qa-payment-flows.mjs` — cache invalidation and count refresh assertions.
- This report.

## 12. Verification results

| Check | Result |
|---|---|
| Unit tests | **66 passed, 0 failed** |
| Translation catalog parity | **Passed** (included in unit suite) |
| TypeScript | **Passed** (`npx tsc --noEmit`) |
| ESLint | **Passed** (`npm run lint`) |
| Production build | **Passed** using explicit isolated loopback QA database URLs |
| Local query-plan transaction | **Passed; rolled back** 500 users, 50 courses, 25,000 enrollments, and 5,000 reviews |
| Course cache invalidation | **Passed** for publish/create, update, and delete through local admin API; catalog reflected each state |
| Payment/order concurrency | **Passed**; course enrollment count refreshed after payment approval |
| Route data request smoke | **Passed**; 20 requests each to `/api/courses` and `/api/catalog-settings` at concurrency 5, all HTTP 200 |
| Showcase visibility smoke | **Passed**; all 8 items returned by the local catalog endpoint were enabled and published |
| Migration status | **16/16 current** on `economics_studies_test` |
| `git diff --check` | **Passed**; only Git LF/CRLF normalization warnings |
| Production / Vercel Firewall / Lighthouse / field CWV | **Not tested**; no production request, dashboard config, or real-user data used |
