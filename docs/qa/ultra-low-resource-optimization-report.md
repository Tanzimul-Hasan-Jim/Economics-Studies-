# BD Economics — Resource Optimization QA

Date: 2026-12-13 (Asia/Dhaka)

## Scope and safety

This local-only change reduces unnecessary public-provider work and client polling. It preserves authentication, authorization, payments, notifications, protected content, and the approved site appearance. It does not change schema or run migrations, access production records/settings, deploy, push, or commit. The previously uncommitted YouTube Community visual work remains in the worktree and was not redesigned as part of this optimization.

## Changes

- Client polls now pause while the tab is hidden or offline, refresh on visibility/online transitions where appropriate, and prevent overlapping requests.
- Admin dashboard supplemental counts poll every 60 seconds; payment request notifier every 30 seconds; lesson-question notifier/tab every 60 seconds. Student notifications and student lesson questions poll every 60 seconds.
- Course reviews no longer poll every 15 seconds. They load on opening and refresh on focus, visibility, online, course-progress changes, or after a successful review; concurrent refreshes are deduplicated.
- Course rating summary uses server-provided initial values and the existing review component's browser event; its duplicate initial API request and 30-second timer were removed.
- Course seat count uses its server-rendered initial value and refreshes on focus/visibility/online instead of a 15-second loop. Enrollment authorization remains server-checked on every protected action.
- Public course and landing/settings data cache fallback changed from 60 seconds to 30 days. Existing write paths still invalidate `public-courses` or `landing-settings` immediately. Course publication time is evaluated after reading the cache so a course scheduled to go live does not wait for cache expiry. Course enrollment aggregates remain on their existing 60-second cache and invalidation.
- Public YouTube GET no longer triggers an upstream sync. Existing authorized manual sync remains; the existing authenticated daily cron checks saved timestamps and syncs channel statistics every 30 days and public RSS videos every 7 days. Timestamp defaults keep existing settings JSON backward-compatible; no migration is required.
- YouTube and polling schedule calculations have unit tests.

## Polling request arithmetic (source-derived estimate, not telemetry)

Assuming one continuously visible, online browser tab and one request for each listed endpoint per tick:

| Active admin page | Before | After | Estimated request reduction |
|---|---:|---:|---:|
| Dashboard supplemental requests (2 per tick, 15s → 60s) | 480/hour | 120/hour | 75% |
| Payment notifier (5s → 30s) | 720/hour | 120/hour | 83.3% |
| Lesson-question notifier (15s → 60s) | 240/hour | 60/hour | 75% |
| Total with normal dashboard, both notifiers active | 1,440/hour | 300/hour | 79.2% |
| Add lesson-question tab while open (another 15s → 60s) | 1,680/hour | 360/hour | 78.6% |

Student notification polling falls from 20s (180/hour) to 60s (60/hour), a 66.7% reduction. Student lesson-question polling falls from 15s (240/hour) to 60s (60/hour), a 75% reduction. Course review requests formerly made by the 15-second interval (240/hour) are removed; course-seat refreshes (240/hour) are event/return driven; the rating summary's duplicate 30-second requests (120/hour plus its initial duplicate request) are removed.

These are upper-bound request counts calculated from source intervals; focus/visibility events and user actions can trigger additional refreshes, while hidden/offline tabs stop polling. They are not measured Vercel CPU savings. A reduction in requests does not translate linearly into CPU because endpoint costs differ.

## Cache and scheduled work

| Data | Cache fallback | Targeted invalidation |
|---|---|---|
| Public course catalog and review summaries | 30 days | Course save/delete and review creation invalidate `public-courses` |
| Landing, public books, branding and YouTube settings | 30 days | Successful admin settings/book/YouTube writes invalidate `landing-settings` |
| Course enrollment counts | Existing 60 seconds | Enrollment add/remove and approved payment invalidate `course-enrollment-counts` |
| Approved-student count displayed in YouTube section | Existing 15 minutes | Fallback expiry; no personal/student row data is exposed |

Only public data is shared in these caches. Private dashboards, authentication/session responses, payments, protected lesson materials, and AI conversations remain uncached. The scheduled configuration remains one existing job, `/api/cron/notifications` at `0 18 * * *` (00:00 Asia/Dhaka). It still dispatches due notifications and existing cleanup work; it additionally checks YouTube timestamp schedules. No new scheduled job or database table was added. Vercel Hobby cron scheduling is daily, so reminders that require tighter deadline precision remain constrained by that schedule; the future VPS scheduler can run at the existing application deadlines. Vercel's current documentation lists a once-per-day Hobby cron constraint and function-duration limits; check the plan settings before deployment: [Cron jobs](https://vercel.com/docs/cron-jobs/usage-and-pricing) and [function duration](https://vercel.com/docs/functions/configuring-functions/duration).

## Verification

- Existing isolated QA container `economics-studies-pagination-qa3` was checked read-only: running, PostgreSQL accepting connections, database name `economics_studies_catalog_test`, 26 public tables, 16 completed migrations. No migration was run and no test records were inserted.
- `npm test`: **87 passed, 0 failed**.
- `npx tsc --noEmit`: passed.
- ESLint on changed implementation/test files: passed with no warnings after cleanup.
- `npm run build`: passed using a process-scoped database URL targeting only `127.0.0.1:55433` and the isolated `economics_studies_catalog_test` container. Prisma client generation and Next production build succeeded. No production URL or credentials were used, printed, or changed.
- Public course/landing/settings cache invalidation paths, cron authorization, course publication filtering, and existing notification dispatch were inspected. No production requests or browser workflows were run.
- `git diff --check` is recorded in the final worktree verification; no commit, push, or deployment was performed.

## Measurements and limitations

No Vercel Fluid Active CPU, function duration, provider response timing, production cache-hit ratio, database query count, or memory data was available in this local workspace. Therefore no actual before/after CPU or latency claim is made. No representative app browser workload or concurrent-user capacity test was run. The request arithmetic above is a source-based estimate. Provider synchronization was unit-policy checked, not called against YouTube during this QA; no provider credentials were used.

The 30-day cache fallback depends on all writes continuing to pass through the existing tagged store functions. Direct database edits outside the application will be reflected only after the fallback expires. Scheduled publication remains time-correct because publication filtering is performed after cache retrieval.

## Release status

Local verification is complete. Changes are uncommitted and undeployed. Existing production records, settings, schema, credentials, deployment, and the separate VPS migration work remain unchanged.
