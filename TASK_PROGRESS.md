# BD Economics — persistent task checkpoint

Updated: 2026-12-14 (Asia/Dhaka)

## Current verified production state

- Production fix commit: `3a0f4cb85f7823af8b2d8e35b2f37bd6344a7c32` (`Normalize cached community settings before public rendering`). The local release branch and `origin/main` both resolve to this commit. Working tree was clean before updating this checkpoint.
- No production database writes, migrations, data imports, settings edits, DNS changes, purchases, or billing changes were made during the recovery work.
- Production browser check with Chromium on 2026-12-14: `/`, `/courses`, `/about`, `/books`, `/assistant`, `/login` each returned HTTP 200, rendered a `<main>`, showed the expected title/page heading where present, and contained neither application error nor digests 3012843507/2560895736. `/` and `/courses` both render the existing course catalog. `/sitemap.xml` and `/robots.txt` returned HTTP 200. These are live HTTP/browser checks; Vercel dashboard status was not independently queried.
- Do not infer a commercial launch GO from site recovery. Hosting/provider terms and other owner-dependent release checks remain open below.

## Production incident: digest 3012843507

- Owner-provided Production runtime log: `TypeError: Cannot read properties of undefined (reading 'filter')`, on `/` and `/courses`.
- Matching local production bundle mapping: `.next/server/chunks/516.js` function `l()` was `publicFacebookCommunity(entries)` and called `entries.filter`; `.next/server/chunks/5727.js` passed `settings.facebookCommunity`. The undefined value was `settings.facebookCommunity`.
- Root cause: the 30-day Next `unstable_cache` key `public-landing-settings-v5` survived a settings-shape expansion. A cached pre-schema configuration could lack the newly added optional `facebookCommunity` field and bypass the current Zod defaults.
- Fix: added post-cache-return normalization for Facebook/community/instructor/YouTube configuration and bumped the cache namespace to v6. This preserves strict validation of invalid data and avoids broad optional chaining or hiding DB failures. Regression test covers a stale cached object missing optional fields. Commit `3a0f4cb85f7823af8b2d8e35b2f37bd6344a7c32` is on `main`; live browser verification now passes.

## Production incident: digest 2560895736

- No separate runtime-log record for this digest was available. Git/source history indicates the earlier failure path used the same public community formatter with legacy settings. The matching exact argument is verified for digest 3012843507 only; do not state the 2560895736 mapping as proven by its own stack trace.

## Scheduled learning maintenance log

- `Scheduled learning maintenance failed. ErrorEvent` came from a 30-second in-process `instrumentation-node.ts` timer that ran expired-question cleanup and email dispatch together and emitted a generic error, so the old log does not identify which subtask threw.
- Removed the ephemeral per-instance timer and retained cleanup/email delivery through the authenticated cron route and existing request-triggered paths. This removes overlapping serverless timer work; it does not remove notification functionality.
- Vercel cron remains daily. Scheduled-only notification/email delay can therefore approach one day. No external scheduler or paid service was added. If a shorter guaranteed schedule is required, separately authorize/configure an eligible scheduler after examining current provider restrictions.

## Verification for the recovery commit

- Full unit suite: 120/120 passed.
- Targeted landing/community/cron suite: 14/14 passed.
- `npx tsc --noEmit`: passed.
- `npm run lint`: passed.
- `npm run build`: passed with isolated local QA configuration; no Production database connection or migration was made.
- `git diff --check`: passed.
- Live read-only Chromium: six application routes rendered successfully; sitemap and robots were HTTP 200. The live check proves rendering after deployment propagation; no direct Vercel dashboard Ready-state query was available in this environment.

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
- Live baseline before deployment: root returned 200 for direct requests using OAI-SearchBot, GPTBot, Googlebot, Bingbot, PerplexityBot and Claude-SearchBot user-agent strings. These are spoofable UA smoke requests, not proof that provider-owned crawler IPs pass Vercel WAF.
- Tests after this change: full unit suite 123/123; `npx tsc --noEmit`; `npm run lint`; isolated `next build` with a loopback-only QA DB URL and sanitized provider credentials (no DB connection); `git diff --check`. Build lists `/llms.txt` as static.
- Deployment remains pending. No Search Console/Bing access, Vercel WAF inspection, index status, actual AI answer citations or performance metrics were available here. Do not claim crawler visits, rankings or AI answers until owner tools/logs confirm them.

## Exact next action

Review the final SEO diff and commit/push only the crawler policy, static llms.txt index, tests, package test registration and this checkpoint. Verify Vercel Production deployment status if available, then fetch live `/robots.txt` and `/llms.txt`, check public page rendering and repeat direct UA smoke requests. Record that real bot IP/WAF access and GSC/Bing AI visibility require connected owner-console evidence. Then resume remaining HSC course SEO and other queued work without repeating completed checks.