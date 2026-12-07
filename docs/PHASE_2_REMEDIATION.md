# Phase 2 Remediation Plan and Status

## Safe repository changes completed/in progress

### Latest local-safety and reliability implementation

- Added production-only external side-effect boundary for email, SSLCommerz, Gemini AI endpoints, and the notification worker. Development, tests, preview, staging, and unclassified runtimes do not perform these calls. Self-hosted production must explicitly set `APP_ENV=production`; Vercel production is recognized via `VERCEL_ENV=production`.
- Added loopback-only DB enforcement to the app's Prisma client for every runtime except explicitly labeled production; preview/staging remote connections require a matching `DATABASE_TARGET`. Prisma operational CLI commands also require a loopback database unless production is explicitly labeled; preview/staging remote commands require a matching `DATABASE_TARGET`. Schema generation/validation/format commands do not need a live database target.
- Changed `.env.example` to local PostgreSQL placeholders with blank provider credentials. No local database was provisioned and no local server was started.
- Notification email dispatch now sends at most 50 oldest pending due events per execution and returns `remaining`; delivery failure logs omit event/user IDs. This bounds each run but does not provide a durable job queue or cross-process claim.
- AI tutor context loading is now topic-aware: lesson plans, assignments, notices, books, homepage details, and payment settings are only loaded when conversation text asks about those domains. Unloaded domains are omitted from the prompt context instead of represented as empty data. English/Bengali policy tests pass; query-count, payload-byte, and Gemini answer-quality measurements remain outstanding.
- Added shared focus-visible outline and reduced-motion behavior. Visual contrast and keyboard operation are not browser-verified.

Automated evidence: runtime safety tests exercise disabled side-effect callbacks and DB target policy; notification batch tests exercise FIFO order, batch cap, and non-mutation; AI policy tests exercise English/Bengali context selection. `npm test` 40/40, `npx tsc --noEmit`, `npm run lint`, Prisma validate, `npm audit --omit=dev`, and `npm run build` all exited 0. Build bundle sizes stayed at shared 103 kB, `/courses` 185 kB, `/admin` 233 kB. The build generated 10 static pages; app routes are marked dynamic. No browser/session, live API integration, screenshot, or runtime DB test was run.

The final build used process-level DB URL overrides targeting a non-listening loopback port, so an unexpected build-time query would fail locally. An earlier attempt using the unclassified `.env.local` database target was blocked by the guard before a connection or write was made to the configured remote database.

| Finding | Status | Implementation / evidence | Next verification |
|---|---|---|---|
| A-01 notifications | **Requires approval / runtime details** | Current config is daily. Vercel's current product docs now describe both legacy Cron Jobs and the newer Schedules beta; plan and production project settings are unavailable. No scheduling config or provider changed. | Confirm production plan/runtime; compare persistent Node worker vs existing Vercel Schedules. Run preview concurrency/retry checks before production. |
| A-02/S-01 shared rate limits | **Deferred with justification** | In-process maps remain. PostgreSQL is already present, so a fixed-window/upsert limiter may avoid another paid provider, but it adds write load to hot auth/assistant routes and needs atomic SQL, cleanup, privacy-safe request identity, and explicit failure behavior. | Prototype/read-only load model, then staging concurrency/expiry/multi-instance tests. Do not claim shared limits until this is implemented and tested. |
| A-03/S-04 assignment uniqueness | **Closed — existing protection verified** | Model unique index already exists, store handles P2002, aggregate query found 0 duplicates. | Use isolated DB to test parallel submissions; no migration required. |
| A-06/S-02 body bounds | **Implemented; helper tested** | Bounded stream reader now handles missing Content-Length; applied to JSON routes. Multipart form routes retain existing parsing behavior and should be separately measured against deployment runtime limits. | Route-level 413/malformed/boundary tests with local request handlers and staging. |
| A-07/S-03 reset atomicity | **Implemented but not runtime-verified** | Conditional `DELETE ... RETURNING` claims an unexpired token inside the transaction that changes password and deletes sessions. | Concurrent redemption integration test against disposable PostgreSQL; verify only one success, all existing sessions invalid, expired/unknown token rejected. |
| A-08/S-08 password policy | **Deferred with justification** | Login accepts legacy 6-character passwords; new registration/reset require 10. Existing accounts are not forcibly changed. | Product decision: maintain legacy logins or prompt a password upgrade after successful legacy sign-in. Avoid lockout. |
| A-09 suspension appeal | **Closed — audit false positive** | Route checks `!suspendedUntil || suspendedUntil <= now` and returns 409. | Preserve guard; add route regression after test DB fixture. |
| A-10 storage | **Verified behavior; no change** | `object-storage.ts` uses local `data/` only outside known serverless runtimes; Vercel/Lambda errors if S3 settings absent. Local presence is not enough to prove deployed setup. | Add startup configuration diagnostics; verify preview put/read/delete after confirming staging storage. |
| S-05 SMS replay | **Deferred with compatibility plan** | Keep bearer-secret contract and manual approval. Proposed v2: signed timestamp + nonce/HMAC, tolerate a bounded clock skew, persist nonce/transaction uniqueness, and support current v1 only during coordinated relay rollout. | Do not change existing relay compatibility until relay app/version and deployment secret rotation plan are confirmed. |
| S-06/S-07 media | **Implemented; unit tested** | Shared raster validation checks declared MIME, file signatures, width/height, and 20MP/16,384 bounds. Video route validates MP4 `ftyp` or EBML/WebM signature plus current 50MB limit. | Verify diverse real files and browser playback in staging; basic signatures are not malware scanning or full decoding. |
| S-09 headers | **Partially reviewed** | App config adds nosniff, frame, referrer, permissions headers; CSP/HSTS absent in app config. External origin not verified in this pass. | Inspect actual deployed response headers. Add CSP Report-Only only after origin and third-party script/media inventory. |

## Assignment migration decision

No migration is warranted: `@@unique([assignmentId, studentId])` already exists in Prisma schema and store uses its compound selector. If a future schema drift check shows otherwise, first run this aggregate read-only query in the target database:

```sql
SELECT assignment_id, student_id, COUNT(*) AS submissions
FROM assignment_submissions
GROUP BY assignment_id, student_id
HAVING COUNT(*) > 1;
```

Do not delete or merge duplicates automatically. If duplicates ever exist, decide manually which submission/grade/file to retain, export/back up the affected records and file keys, reconcile student/admin-visible results, then create the unique index. The current aggregate returned 0 pairs/0 extras. Schema/migration was not applied.

## Atomicity and failure policy proposals

- Reset token: one unexpired conditional delete returning email, followed by password/session changes in the same DB transaction. If DB fails, transaction rollback preserves the token and old password.
- Shared throttles: fail closed for login/reset/AI/payment initiation if the shared store is unavailable; return a generic retry response. Avoid putting raw email or IP into permanent audit logs. Decide account/IP composite policy before implementation.
- Worker claims: do not mark email sent before provider acceptance and do not call delivery “exactly once.” Use durable claims with leases, bounded retries, stale-lease recovery, and per-event outcomes; acknowledged-but-crashed email may still be duplicated depending on SMTP behavior.

## Scheduler evaluation (no change made)

Current checked source has a daily `vercel.json` Cron Job, a 30-second in-process timer, and an operations guide that expects at least per-minute scheduler calls. Actual production plan and whether Vercel is sole host were not available. The current Vercel documentation (checked 8 Dec 2026) says legacy Hobby Cron is once daily and Pro/Enterprise can run once per minute; newer Vercel Schedules beta is offered on all plans with 5,000 runs/month included on Hobby, while paid run pricing is listed for Pro/Enterprise. These are alternatives to evaluate, not a selected production deployment. A once-per-minute schedule is about 43,200 runs/month, exceeding the listed Hobby inclusion. See [Vercel Schedules beta](https://vercel.com/changelog/vercel-schedules-is-now-in-public-beta) and [Vercel Cron/Schedules limits](https://vercel.com/i/event-driven-architecture).

Recommendation: if a persistent Node host already exists, run one durable worker there and remove duplicate schedulers only after overlap/idempotency is addressed. If Vercel is sole host, use a plan/cadence that meets event latency or approve an explicitly costed schedule strategy; no provider or plan change should be inferred.
