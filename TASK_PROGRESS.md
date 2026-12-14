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

## Current Production deployment

- Commits: `7207af0` (community/profile support), `f0e3a05` (missing profile metadata 404), `5750689` (stop empty route streaming).
- Latest commit `5750689637a29fd39a2c7182115b9ae39d98529a` is pushed to `main`; Vercel Production deployment `dpl_CdMvBm2izUbdGgAG1Mrk8QUCntQF` is Ready and aliases include `bdeconomics.com` and `www.bdeconomics.com`.
- Live smoke: `/`, `/about`, `/sitemap.xml`, `/robots.txt`, `/assistant`, `/api/assistant` all HTTP 200; XML sitemap parses (13 URLs). Unknown instructor, course, book and notice slugs return HTTP 404 after removing the empty streaming boundaries.
- Read-only public stats still report 3 currently enrolled students, 6 published courses, and verified YouTube channel stats (20,000 subscribers, 271 videos); no data writes were made.
- No real instructor/Facebook entries were added, so the public sections stay hidden and sitemap profile URL count stays zero until administrators add consented/published records.

## Exact next step after interruption

1. No remaining local code verification is pending for this deployment; do not alter Production content without an administrator's verified source/consent.
2. Owner actions are listed under “Still blocked / not verified” above. Never claim Gemini quota enforcement, Meta API sync, capacity certification, full offline DB inventory, portable disaster recovery completion, or commercial GO until verified.

- Removed the two empty global/course loading boundaries to prevent early HTTP 200 commits; production build and 114 unit tests passed. Verify dynamic unknown-detail HTTP status live. This may defer first-byte response until the server render completes; no visual loader was removed because both boundaries rendered null.
