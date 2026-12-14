# BD Economics completion checkpoint

Updated: 2026-12-14 (Asia/Dhaka)

## Current release candidate

- Branch: `codex/final-completion-2026-12-14`, based on `origin/main` at `6f0054339defa2dcd70600bbb0f6814904a8053c`.
- No Production database writes, migrations, settings changes, or content imports have been made in this task.
- Existing Vercel/Neon Production, course, book, YouTube and AI Tutor data remain the source of truth.

## Completed in this continuation

- Added backward-compatible instructor and Facebook Page/Group settings to the existing `LandingPageConfiguration` JSON document. No table/schema migration is required; missing fields in legacy settings default to empty arrays.
- Added Admin management controls, uploaded-image support through the existing authenticated site-image endpoint (without changing the admin account profile), bilingual fields, per-section visibility, featured/order controls, explicit instructor contact consent, private-group suppression, and manually verified statistics.
- Added consent-filtered public instructor/community sections to About, SEO-friendly instructor profile pages with Person/ProfilePage structured data, sitemap inclusion, and safe instructor/community context for relevant AI Tutor questions.
- All stats are hidden until an admin marks them verified. No scraping, Facebook SDK, visitor API calls, dummy community data, or fake instructor entries are introduced.\n- After the first deployment, the live unknown instructor slug returned a soft-404 body with HTTP 200 because of Next streaming. `generateMetadata` now calls `notFound()` before page rendering when no consented profile exists. TypeScript, targeted ESLint, and diff checks passed; verify the resulting live HTTP status after the next deployment.
- Focused tests, full unit suite (114), TypeScript, targeted ESLint, `git diff --check`, and production build passed after the final code changes. Build used a loopback-only non-credential placeholder URL; no DB connection was made.

## Still blocked / not verified

- Google AI Studio project/model RPM, RPD, TPM, token quota reset windows, and safe tested concurrency are account-specific and unavailable to this workspace. Do not enable/release the pending 70% Gemini guard until the owner verifies these values; fallback behavior must not disable production AI.
- No authorized Meta Graph API app/token/permissions are available. Facebook records use safe manual entry; API synchronization is not implemented and counts must be independently verified by an administrator.
- No live course/student counts were invented. Existing YouTube sync and channel stats were verified in the preceding checkpoint; do not repeat unless the deployment affects it.
- No actual cloud sustainable capacity test has been performed. Provider profiles remain unverified and measured-capacity fields must remain unset. Do not test load against Production.
- The local Windows PostgreSQL 18 inventory remains blocked by missing local service credentials; preserve the service. WSL Docker daemon/k6 were previously inactive/missing; do not claim local container or k6 capacity results.
- The Neon Production branch/database was previously verified as authoritative. Do not import/reset/reseed it. Recovery key portability after Windows reinstall and off-device recovery remain owner secure-storage steps; preserve existing backups and DPAPI keys.
- Vercel Hobby commercial-use eligibility remains unresolved/unsuitable per current terms. No paid plan is authorized. Commercial launch remains NO-GO until hosting commercial terms are confirmed.
- Google Search Console, Safe Browsing, indexing/manual actions, YouTube owner settings, Gemini quotas, Meta API authorization, physical iOS/Android acceptance, and secure off-device recovery require owner-account/device actions.
- PWA/Android APK work remains deferred.

## Exact next step after interruption

1. Run `git status --short`, inspect this diff, and confirm no credentials or production data are staged.
2. Commit only the instructor/community/AI-context additions and this checkpoint.
3. Push/merge under the existing owner authorization; wait for Vercel Production Ready.
4. Smoke-test `https://bdeconomics.com/about`, `/sitemap.xml`, `/instructors/nonexistent-test-profile` (expected 404), and existing AI Tutor responses. Do not create production instructor/community entries.
5. Report deployment results and all blockers above; do not claim Gemini quota enforcement, Meta API sync, capacity certification, or commercial GO.

- Removed the two empty global/course loading boundaries to prevent early HTTP 200 commits; production build and 114 unit tests passed. Verify dynamic unknown-detail HTTP status live. This may defer first-byte response until the server render completes; no visual loader was removed because both boundaries rendered null.

## Production recovery checkpoint — 2026-12-14 (Asia/Dhaka)

- Priority 0: Production `/` and `/courses` were HTTP 500. Vercel runtime logs supplied by the owner identify digest `3012843507`: `TypeError: Cannot read properties of undefined (reading 'filter')`.
- Source map via the matching local production build: `.next/server/chunks/516.js` function `l()` is `publicFacebookCommunity(entries)` and calls `entries.filter`; `.next/server/chunks/5727.js` calls it with `settings.facebookCommunity`. The undefined value is `settings.facebookCommunity`.
- Cause: the 30-day `unstable_cache` namespace `public-landing-settings-v5` remained unchanged while the cached settings shape gained Facebook community fields. A persisted pre-change cache object could bypass current Zod defaults and omit `facebookCommunity`. Database reads/schema parsing themselves remain intact; no database migration or write is needed.
- Fix prepared locally: cache namespace bumped to v6 and `getLandingPageSettings()` now validates/defaults YouTube, instructor and Facebook community fields after cache retrieval. Regression test reproduces old cached settings without those optional fields. No broad optional chaining or silent database fallback added.
- Separate maintenance log: `Scheduled learning maintenance failed. ErrorEvent` comes from the 30-second in-process `instrumentation-node.ts` timer, which bundled expired-question cleanup and email dispatch in `Promise.all` and did not identify the failing subtask. That timer has been removed; authenticated cron still performs the same cleanup and due email dispatch, and request-triggered notification paths remain. Vercel cron remains daily, so scheduled-only email latency can be up to one day; no external scheduler or paid plan was enabled.
- Validation: full `npm test` 120/120, production `npm run build`, serial `npx tsc --noEmit`, `npm run lint`, targeted landing/community/cron tests 14/14, and `git diff --check` passed. No production DB access, writes or migration occurred.
- Production browser verification before fix: Chromium saw `/` HTTP 500 with digest `3012843507`, no `<main>`; `/about`, `/books`, `/assistant`, `/login` rendered with `<main>`; sitemap, robots and public catalog APIs returned 200. The fix is not yet deployed; do not call Production restored until post-deploy Chromium checks pass.
- Access: no Vercel CLI, project auth/config, MCP connection, or browser debugging endpoint is available in this execution environment. Owner connected/suggested Vercel, OpenSEO and Neon integrations; they are not confirmed connected yet. Runtime logs were supplied directly by owner, enabling exact source mapping.
- HSC SEO competitor research (paused until production stable): Poralekha and I Education pages expose year/batch-specific content, paper/chapter coverage, instructor, format/materials, schedule/access and genuine pricing; 10 Minute School uses a branded HSC 2027 Economics batch. BD Economics opportunity: improve its own published course pages using only real course schedule, syllabus/chapter structure, instructor, fee, learning mode and linked official free demo lessons. No keyword stuffing or competitor copying.
- Queued tasks paused pending stable Production: course SEO/HSC 2027–28, remaining SEO/GEO/AEO and owner-console checks, AI Tutor/Gemini actual quota and 70% protection, Facebook API sync (no Meta authorization), verified YouTube/profile statistics, capacity/load testing (no measured provider capacity), database inventory and portable off-device backup recovery, remaining PWA/infrastructure work. Continue after live browser verification; do not redo completed tests.
- Exact next action: commit and push only the recovery/cache-normalization and serverless timer removal changes to `main`, observe Vercel deployment, then run Chromium on `/`, `/courses`, `/about`, `/books`, `/assistant`, `/login`, plus sitemap and robots. If still failing, use connected Vercel runtime logs before any further code changes.