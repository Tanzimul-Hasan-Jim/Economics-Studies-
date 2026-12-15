# BD Economics — persistent task checkpoint

Updated: 2026-12-14 (Asia/Dhaka)

## Current verified production state

- Latest Production commit: `57a3a74208e054f4279daaa478031c4d850cec71` (`Exclude explicit unfinished courses from SEO indexes`), deployment `dpl_4uCx2rsp7WgFRRppMrf5eNfdXRk2`, Ready, serving `https://bdeconomics.com`. It includes the runtime normalization/scheduler fix from `3a0f4cb85f7823af8b2d8e35b2f37bd6344a7c32` and GEO/AEO changes from `b2a2b16`.
- No production database writes, migrations, data imports, settings edits, DNS changes, purchases, or billing changes were made during the recovery verification.
- No production database writes, migrations, data imports, settings edits, DNS changes, purchases, or billing changes were made during the recovery work.
- Production browser check with Chromium on 2026-12-14: `/` and `/courses` each returned HTTP 200, rendered the existing course catalog and expected title, with no browser exceptions or application error. Earlier checks of `/about`, `/books`, `/assistant`, `/login`, `/sitemap.xml`, and `/robots.txt` also passed. Read-only catalog API returned six courses (HSC 2, Honours 4); no records were changed.
- Do not infer a commercial launch GO from site recovery. Hosting/provider terms and other owner-dependent release checks remain open below.

## Production incident: digest 3012843507

- Owner-provided Production runtime log: `TypeError: Cannot read properties of undefined (reading 'filter')`, on `/` and `/courses`.
- Matching local production bundle mapping: `.next/server/chunks/516.js` function `l()` was `publicFacebookCommunity(entries)` and called `entries.filter`; `.next/server/chunks/5727.js` passed `settings.facebookCommunity`. The undefined value was `settings.facebookCommunity`.
- Root cause: the 30-day Next `unstable_cache` key `public-landing-settings-v5` survived a settings-shape expansion. A cached pre-schema configuration could lack the newly added optional `facebookCommunity` field and bypass the current Zod defaults. In the matching compiled bundle, caller `CoursesSeoLayout` passed `settings.facebookCommunity` to `publicFacebookCommunity`, whose `entries.filter(...)` threw.
- Fix: added post-cache-return normalization for Facebook/community/instructor/YouTube configuration and bumped the cache namespace to v6. This preserves strict validation of invalid data and avoids broad optional chaining or hiding DB failures. Regression test covers stale cached settings missing optional fields. Fix commit `3a0f4cb85f7823af8b2d8e35b2f37bd6344a7c32` is an ancestor of current Production commit `b2a2b16`.

## Production incident: digest 2560895736

- No separate runtime-log record for this digest was available. Git/source history indicates the earlier failure path used the same public community formatter with legacy settings. The matching exact argument is verified for digest 3012843507 only; do not state the 2560895736 mapping as proven by its own stack trace.
- Authenticated Vercel CLI confirms the current Production deployment is Ready. Historical digest logs are outside Hobby runtime-log retention; the latest deployment runtime-log query returned zero records, with no matches for either digest or the old scheduler message. Old digest-specific records cannot be independently re-read.

## Scheduled learning maintenance log

- `Scheduled learning maintenance failed. ErrorEvent` was emitted by a catch around the old 30-second in-process `instrumentation-node.ts` timer, which ran expired-question cleanup and due email/notification dispatch concurrently. The generic log does not retain the underlying rejection, so the exact subtask/trigger cannot be recovered.
- Removed the ephemeral per-instance timer and retained cleanup/email delivery through the authenticated cron route and existing request-triggered paths. This removes overlapping serverless timer work; it does not remove notification functionality. Current Vercel config runs the notification route daily at 18:00 UTC (00:00 Asia/Dhaka).
- Vercel cron remains daily. Scheduled-only notification/email delay can therefore approach one day. No external scheduler or paid service was added. If a shorter guaranteed schedule is required, separately authorize/configure an eligible scheduler after examining current provider restrictions.

## Verification for the recovery commit

- Full unit suite: 120/120 passed.
- Targeted landing/community/cron suite: 14/14 passed.
- `npx tsc --noEmit`: passed.
- `npm run lint`: passed.
- `npm run build`: passed with isolated local QA configuration; no Production database connection or migration was made.
- `git diff --check`: passed.
- Live read-only Chromium: public application routes rendered successfully; sitemap and robots were HTTP 200. Authenticated Vercel CLI independently confirmed Ready state and the live production alias.

## Competitor and HSC SEO work still pending

- Public competitor review found examples of year/batch-specific HSC Economics landing pages, paper/chapter coverage, instructor details, course format, materials, schedules, pricing, and linked demo lessons (Poralekha, I Education BD, 10 Minute School). These observations inform content gaps only; do not copy their text or repeat unsupported third-party metrics.
- Next SEO work should inspect actual published BD Economics course records and detail pages, then improve metadata/content only from verified title, year, paper/chapter, instructor, schedule, fee, learning mode, genuine materials, and official demo links. Do not fabricate HSC 2027/2028 offerings, prices, availability, or statistics. Preserve all production data.
- Search Console/Bing account performance, indexed pages, branded query ranking, manual actions and Safe Browsing status have not been verified in authenticated owner consoles. No ranking or AI Overview result is guaranteed.

## Remaining queued tasks / blockers

- Advanced AI Tutor: complete only against actual authorized Gemini model/project quotas. RPM/RPD/TPM, token resets and safe tested concurrency are not verified. Do not fabricate limits, switch silently to a costly model, or enable quota guards based on assumptions.
- 70% provider resource policy: hosting profiles without cloud measurements remain unverified. No production load testing. Keep measured sustainable capacity unset.
- YouTube: preserve existing official-channel integration. Any pending API quota/owner-account verification needs authorized YouTube/Google access; do not make per-visitor provider requests.
- Facebook: no Meta Graph API app/token/permissions confirmed; rely on consented, manually verified entries until authorized access exists. No scraping or fake statistics.
- Hosting/production commercial eligibility: Vercel Hobby eligibility remains unresolved for commercial use; no paid upgrade authorized. Commercial GO remains blocked until an allowed host/plan is confirmed.
- Database recovery: Neon Production was previously identified as authoritative. Do not reseed, reset, or import. Off-device encrypted recovery-key portability and restore proof after Windows failure remain owner secure-storage/recovery tasks. Windows PostgreSQL 18 credential inventory and WSL Docker/k6 testing were previously blocked; do not claim their tests passed.
- Google Search Console, Bing Webmaster Tools, domain reputation review, YouTube/Google/Meta account settings, physical Android/iOS checks, and any DNS/account actions require owner-authorized connected sessions. No cookies or passwords were accessed.
- PWA and Android APK remain deferred.

## GEO/AEO implementation completed locally — 2026-12-14

- Added explicit robots policy for Googlebot, Bingbot, OAI-SearchBot, PerplexityBot/Perplexity-User, Claude-SearchBot/Claude-User and ChatGPT-User. Public catalog, book, instructor, notice and official content remains crawlable; APIs and protected student/admin paths remain disallowed. Preview/staging remains fully blocked.
- GPTBot and ClaudeBot are explicitly disallowed as training crawlers without blocking OpenAI or Anthropic search crawlers. Google-Extended is explicitly allowed to retain the existing permissive policy for Gemini grounding/training outside Search; Google AI Overview inclusion is separately controlled in Search Console. Owner should change this policy if Gemini model-training use is not desired.
- Added a static `/llms.txt` public-source index that links only to canonical public pages and the live sitemap. It performs no database query, lists no synthetic or private records, and makes no claim to guarantee AI indexing.
- Existing authoritative data integration was retained: dynamic sitemap and course/book/instructor public content continue to use published database-backed records and existing caches; existing Organization/WebSite, Course, Person/ProfilePage and article schema remains in place.
- Live verification after deployment: `/robots.txt` returns 200 with the new rules, `/llms.txt` returns 200 with text/plain content, and Chromium renders `/`, `/courses`, `/about`, `/books`, `/assistant` with their page headings and no browser exceptions. Root also returns the catalog in server HTML. Direct requests using OAI-SearchBot, GPTBot, Googlebot, Bingbot, PerplexityBot, Claude-SearchBot and ClaudeBot UAs returned HTTP 200. These spoofable UA smoke requests do not prove provider-owned crawler IPs pass Vercel WAF.
- Tests after this change: full unit suite 123/123; `npx tsc --noEmit`; `npm run lint`; isolated `next build` with a loopback-only QA DB URL and sanitized provider credentials (no DB connection); `git diff --check`. Build lists `/llms.txt` as static.
- Commit `b2a2b16dcdd04e2ecbda49cdcd94468aa33f2b31` is pushed to `origin/main`; live content confirms Production is serving this change. No Search Console/Bing access, Vercel WAF inspection, index status, actual AI answer citations or performance metrics were available. Do not claim crawler visits, rankings or AI answers until owner tools/logs confirm them.

## HSC SEO content safety review — targeted follow-up

- Live public catalog and course-detail browser checks found two records (`demo-ssc-crash`, `demo-hsc-first-paper`) whose published descriptions explicitly tell the admin to confirm instructor, price and batch before publishing; one is titled as an Honours statistics course while its description advertises HSC Economics. These pages are currently in the sitemap. This is verified live content evidence, not a guess from the `demo-` IDs.
- Production records, students and payments were not changed. Deployed code recognizes the exact explicit draft instruction as unindexable, so the sitemap, Course list JSON-LD and detail-page robots metadata exclude those records without changing the database or removing their URLs/data. A genuine free-demo lesson remains indexable.
- The `lib/sitemap-policy.test.mjs` test is registered in the package suite. Current full suite: 127/127 passed. TypeScript, ESLint and `git diff --check` passed. The GitHub-triggered production build reached Vercel Ready; no database migration or write was made.
- Live verification: sitemap HTTP 200 with 11 URLs, canonical root included and `/courses` omitted; `demo-ssc-crash` and `demo-hsc-first-paper` are absent; genuine `demo-ssc-creative` remains. The two retained detail pages return HTTP 200 with `noindex,follow`; the genuine demo page is indexable. Do not edit production records without owner/content confirmation.

## Exact next action

Continue queued work from the blockers above, starting with owner-console verification for Search Console/Bing, Gemini quotas and WAF, and content-owner confirmation before correcting course details. Keep provider-capacity metrics unset until measured; do not edit production data or repeat completed release checks.

## Instructor and Facebook community completion — 2026-12-15

- Completed the existing Home/About instructor and Facebook Page/Group workflow without a schema migration: instructor records now support bilingual qualifications, institutions, teaching experience, expertise, full biographies and achievements, plus selected course/book IDs. Legacy settings receive safe empty defaults.
- Public instructor profiles are visible when published. Facebook/email/WhatsApp contact fields are removed from public output unless explicit contact consent is enabled. No instructor information or statistics were added to Production.
- Admin editor supports the expanded professional fields and links only currently published courses/books. Generated instructor slugs are unique by default. Existing community controls continue to support Page/Group ID, URL, images, description, verified manual counts, private-group exclusion, enable/publish, featured and ordering.
- Profile pages are bilingual and now show full professional details, only associated currently published courses/books, and free-demo links only where those courses actually contain a preview video. Metadata, canonical URL, Open Graph/Twitter, image alt text and Person/ProfilePage structured data include verified profile information and real course/book relationships. Existing sitemap inclusion and landing-settings cache invalidation are retained; changed profile paths are revalidated directly.
- Verification: full unit suite 129/129 passed; TypeScript, ESLint and isolated production build passed. Focused Playwright admin-to-public workflow was added, but could not run because this worktree has no loopback QA DATABASE_URL and the WSL Docker daemon is stopped. The available ignored `.env.local` resolves to Neon, so it was deliberately not used. No production DB writes, migration, deployment or synthetic production content occurred.
- Release: feature commit `850ea60521dc0efbc851793f510cce7f1c987c75` was pushed to `main`; Vercel Production deployment `dpl_3xaHnPkGFDkMDtkLtL7788L1C7Zy` reached Ready and the `bdeconomics.com` alias served it.
- Read-only Production browser smoke after release: `/`, `/about`, `/courses`, `/books`, `/assistant`, `/sitemap.xml` and `/robots.txt` returned 200 and rendered without browser exceptions. Bengali and English About page widths 320, 390, 768 and 1440 had no horizontal overflow. Unauthenticated `/api/admin/landing` returned 401; unknown instructor slug returned 404. The live About page and sitemap contain no instructor or Facebook community entries, so no fake public profiles were added.
- Remaining verification blocker: the new `e2e/instructor-community.spec.ts` could not run end-to-end because this worktree has no isolated loopback QA `DATABASE_URL`; WSL Docker is stopped and its startup requires the Ubuntu sudo password. The ignored `.env.local` points to Neon and was intentionally not used. Start the existing QA Docker service and provide its isolated local connection configuration, then run this test; its `finally` block restores the original local settings. Production data remains untouched.

## Master instructor showcase and Facebook hub — 2026-12-15 (active)

- Work is isolated on `codex/premium-instructor-community-hub-2026-12-15`, based on `origin/main` at `1b85c19017b3974d0d055e8d50671eed92de76e4`. The separate dirty `codex/vps-migration-readiness` worktree is preserved and untouched.
- The attached master prompt supersedes Facebook API automation: no Meta Graph API, app, token, permissions, scraper, metrics sync, or Facebook cron is being added. Legacy IDs/counts remain in the settings schema for compatibility but are removed from the visible editor.
- Implemented in the isolated branch: bilingual Faculty Spotlight carousel with reduced-motion/viewport/tab/focus/hover pausing and local controls; dynamic Facebook Page/Group featured area, filters and expansion; clearly labeled synthetic demos injected only in memory, category suppression when real enabled entries exist, and persistent admin dismissal; demo exclusion from real instructor pages/sitemap/AI/Organization identity; expanded admin editing and synthetic-only responsive preview; instructor directory/profile SEO and share action; course and book detail-to-instructor links.
- No database schema or production data changes. No genuine instructor or community information has been invented. Demo entries have no working social links or statistics. Admin uploads use the existing site-image endpoint.
- Latest local verification: unit suite 143/143, `npx tsc --noEmit`, targeted ESLint, `git diff --check`, and production build passed. Build used a loopback-only compile URL and did not make a database connection; it is not an integration test.
- Verification update: commit `8be5c00` was pushed to `codex/premium-instructor-community-hub-2026-12-15`. GitHub reports the Vercel Preview check `success` (“Deployment has completed”). Preview URL: `https://economics-studies-git-codex-prem-ab6542-mdtanzimulhasan100-8329.vercel.app`. A direct read-only HTTP request was redirected to Vercel SSO, so that HTTP 200 is the login page and is not evidence that the application rendered. No page-level Preview smoke test, Production deployment, or post-deployment verification has occurred.
- Latest local completion (2026-12-15): the isolated WSL Docker PostgreSQL database `economics_studies_test` is available on loopback. Unit tests pass 143/143; TypeScript, targeted ESLint, `git diff --check`, production build, and the admin-to-public Playwright flow pass. The E2E flow exercised real local DB persistence, page/group filters, pagination, profiles, SEO/schema, consent, English/Bengali, light mode, and 320/390px overflow; its `finally` restored original landing settings. The temporary QA admin session/user were removed. Actual screenshots are ignored under `test-results/qa-about-*.png`.
- Latest verified runtime: the production build rendered `/about` and `/instructors/[slug]` in local Chromium. Screenshot review confirmed a centered, full-height placeholder when no instructor portrait exists. No Production database or content was accessed or modified.
- Current blocker: Vercel Preview uses SSO and no authenticated browser/Vercel CLI tool is available in this workspace. The prior branch check for `8be5c00` was Ready, but it is not evidence for the current unpushed changes or an authenticated application render. Do not bypass SSO, merge to `main`, or deploy Production until the updated Preview can be rendered through an authorized session.
- Release checkpoint: follow-up commit `325f8d0` was pushed successfully to `codex/premium-instructor-community-hub-2026-12-15`. No changes were made to `main` or Production. The previous Vercel Ready result applies only to commit `8be5c00`, not this follow-up. `gh`/Vercel CLI and authenticated browser-control tools are unavailable; unauthenticated GitHub status lookup returned 403, and prior direct Preview access was gated by Vercel SSO. Do not infer Preview readiness from the push.
- Exact next action: in the owner's authenticated Vercel session, inspect the deployment for commit `325f8d0`, open its Preview, and verify `/about`, `/instructors`, and an actual published instructor route in both languages and mobile/desktop. Only then decide whether a Production release is warranted. The existing dirty VPS worktree remains untouched.
