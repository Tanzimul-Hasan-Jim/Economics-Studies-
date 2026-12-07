# Decisions Required Before Further Implementation

No decision below is implied by the audit or current code changes.

| Decision | Why needed | Recommended default | If deferred |
|---|---|---|---|
| Production hosting and plan | Cron cadence, process lifetime, storage and environment behavior depend on actual runtime. | Confirm current host/plan first; preserve it. | Do not change scheduler or deployment config. |
| Notification cadence/latency | Daily vs minute-level reminders affect learning experience. | Keep per-minute target only if product needs it; run worker on durable approved runtime. | Existing daily Vercel Cron/in-process timer mismatch remains. |
| Vercel Schedules beta | New schedule product is available, but runtime/project/usage needs checking. Hobby currently includes 5,000 runs/month; a 1-minute schedule is ~43,200/month. | Evaluate preview-first and cost/plan restrictions. | No Schedules SDK/config migration. |
| Shared rate-limit backend | PostgreSQL avoids adding Redis but increases writes and requires atomic upsert/TTL cleanup. | Prototype DB-backed atomic fixed window with a synthetic load test. | Current per-process maps remain best-effort only. |
| Password legacy login policy | Existing accounts might use <10 characters. | Continue accepting existing passwords; prompt upgrade after successful login if policy requires. | Keep login 6 minimum and registration/reset 10. |
| Android relay v2 | Timestamp/nonce signatures need coordinated device updates and secret rollout. | Versioned endpoint with overlap window and unchanged admin approval. | Keep bearer-secret v1. |
| Homepage `/` behavior | Current permanent redirect leads to `/courses`; dedicated homepage alters product entrypoint and SEO. | Preserve until product owner approves replacement. | No root-page redesign. |
| Isolated test environment | Required for concurrent reset, payments, enrollment, student/admin flows. | Dedicated disposable PostgreSQL and synthetic accounts. | No mutating integration/E2E run. |
| Visual QA tooling | No browser executable or Playwright package was found. | Approve Playwright dev dependency and CI/browser install. | UX report remains static/code-based; no screenshots. |
| CSP/HSTS policy | Must allow actual scripts, media, gateway redirects, and deployment host. | Inspect public response headers and CSP report-only first. | Do not enforce restrictive CSP blindly. |
| UI/typography direction | Existing Bengali-capable fallback and configurable colors exist; font embedding affects bundle/licensing. | Keep current font fallback initially; test selected font coverage on browsers. | No font package/license or design changes. |

## External service snapshot

Vercel's published 2026 materials describe legacy Cron Jobs as daily on Hobby and once-per-minute on Pro/Enterprise. Vercel Schedules entered public beta in November 2026, with 5,000 runs/month included on Hobby and metered pricing on Pro/Enterprise. Confirm the current project dashboard, plan entitlements, terms, and schedule precision before choosing a production approach. No Vercel account settings were accessible to this audit.
