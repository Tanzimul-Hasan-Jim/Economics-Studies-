# Economics Studies — Safe Upgrade Roadmap

**Date:** 8 December 2026 (Asia/Dhaka)

This roadmap follows the requested audit-first sequence. It preserves existing routes, data, payment approval rules, and hosting choices unless a reviewed phase explicitly approves a change.

## Phase 1 — Evidence and baseline (current)

**Deliverables:** `FULL_SYSTEM_AUDIT.md`, `ARCHITECTURE_REVIEW.md`, `SECURITY_AUDIT.md`, `PERFORMANCE_BASELINE.md`, this roadmap.
**Complete:** Static repository review and code evidence recorded.
**Open:** Production/preview config, user journeys, accessibility, runtime Web Vitals, query plans, cron execution and restore evidence.

## Phase 2 — Critical integrity and operational risks

| Work | Scope | Dependency / risk | Verification |
|---|---|---|---|
| Align notification worker cadence | Select a durable scheduler appropriate to approved hosting; align Vercel config/docs; make duplicate invocation safe. | Confirm hosting plan and acceptable scheduler/provider; no paid service without approval. Duplicate emails are regression risk. | Staging: invoke twice concurrently, verify each event sent once, retry after SMTP failure, verify minute cadence and cleanup. |
| Shared abuse limits and request bounds | Replace process maps with a shared atomic control or approved edge rule; bounded parse untrusted bodies. | Hosting and cost constraints. Login false positives and forwarded-IP trust are risks. | Multi-instance staging tests, restart tests, concurrent limit tests, 413 boundaries. |
| Atomic reset and submission writes | Enforce one-time token consumption atomically; audit existing duplicate submissions before any unique migration. | DB migration needs snapshot/backup and verified counts; do not mutate production before approval. | Concurrent redemption/submission tests; migration rehearsal and rollback plan. |
| Consistent media validation | Verify bytes/signatures for all image/video paths; keep upload limits and authorized storage. | Browser codec/content compatibility. | Valid/invalid samples, malformed files, oversized bodies, storage failure/retry. |

## Phase 3 — Performance and database

1. Collect Web Vitals, route waterfall, bundle, AI context, and query plan baselines.
2. Optimize high-cost route work using evidence (request deduplication, narrower queries, pagination, Server Components, or explicit caching only for public non-personal data).
3. Review JSONB structures against actual filters/update contention; normalize only targeted entities with backward-compatible migration and dual-read/backfill plan if justified.
4. Verify pooled/direct Neon usage and connection counts in preview/staging.

**Approval gates:** no production database migration, paid service, provider change, or data backfill without a separate review/approval. Index additions require query plans and migration impact analysis.

## Phase 4 — Design system and public UX

- Define semantic color/type/spacing/focus tokens from existing brand settings.
- Audit homepage redirect expectations, navigation, course/book catalogs, course details, auth, enrollment, and about page.
- Ensure Bengali/English content parity, font readability, Dhaka dates/currency, accessible labels, keyboard behavior, reduced motion, and mobile layouts.
- Add no mock analytics, fake testimonials, or nonfunctional controls.

**Verification:** screenshot comparison across key pages and viewport sizes, contrast checks, keyboard-only review, automated accessibility scan, and manual Bengali copy review.

## Phase 5 — Student/admin workflows

- Map course player, progress, quiz timers/grading, assignments, certificates, payments, notifications, and admin operations as explicit journeys.
- Add autosave/versioning or new student tools only where data model, ownership, privacy, and retention behavior are specified.
- Add admin audit records for sensitive actions only after retention/access policy is decided.

**Verification:** role isolation and end-to-end journeys in isolated staging accounts; preserve approval, release, grading, and course completion policies.

## Phase 6 — AI tutor and economics learning tools

- First narrow and measure tutor context; define allowed source content, per-user budget, prompt-injection boundary, privacy disclosure, and provider fallback.
- Treat generated materials as drafts; require human review for official tests/grades.
- Prioritize interactive economics graphs/calculators from educator requirements, with equation tests and keyboard/accessible equivalents.

**Verification:** domain-reviewed test set, authorization leakage tests, token/cost budgets, deterministic formula checks, and provider outage tests.

## Phase 7 — Production hardening and quality

- Establish CI for lint, unit tests, build, migration validation, and Playwright smoke tests against disposable/staging DB.
- Add monitoring for API errors, worker lag, payment verification, upload failures, DB latency, and AI spend; redact personal data.
- Run backup restore rehearsal, deployment rollback exercise, SEO crawl, sitemap/canonical/social preview checks, and PWA review.
- Review dependency advisories with a current approved source and pin/upgrade with regression checks.

## Prioritized product specifications (future phases)

| Priority / capability | Dependencies | Acceptance criteria |
|---|---|---|
| **P1 Public catalog**: improved catalog, search/filters, course details, free demo lessons, books and clear checkout | Current course/book data; accessible filter state; payment policy; media release checks | Search/filter state is shareable; course details show current schedule/price/enrollment state; free previews never reveal unreleased/private content; checkout status matches server verification/admin review. |
| **P1 Branded homepage** (decision required) and SEO/social previews | Product approval for replacing `/` redirect; localized metadata; canonical URL policy; sitemap | `/` has approved purpose/content in EN/BN; metadata, canonical, social previews and sitemap match routes/language; no fabricated claims. |
| **P1 Student workspace**: personalized dashboard, continue learning, lesson resume, notes/bookmarks, academic calendar, goals, low-bandwidth, device management, support | Enrollment/progress ownership; persistence/retention policy for notes; accessible player; support process | Student sees only own records; resume is cross-device only after a migration/storage plan; notes sync after explicit save; calendar uses Dhaka time; bandwidth mode reduces media loads without bypassing access. |
| **P2 Learning outcomes**: learning analytics, revision center, adaptive practice, certificate wallet | Verified progress/quiz/grade definitions; instructor-reviewed question bank; completion rules | Metrics trace to source events; adaptivity is explainable and does not change grades; certificates remain tied to current completion policy. |
| **P1 Admin operations**: collapsible navigation, advanced tables/filters, bulk operations, payment reconciliation, reports | Existing instructor ownership; server-side permissions; safe bulk action review; export privacy | All queries/actions are owner scoped; bulk preview/count and confirmation precede writes; reports reconcile with source rows; no hidden cross-instructor data. |
| **P2 Admin governance**: draft autosave, version history, audit logs, role permissions, media library, notifications/system health | Version conflict policy; retention/access policy; new role model review; storage metadata | Autosave indicates saved/unsaved state and handles concurrent edits; restore is reversible; audit data is append-only and permission-scoped; media references cannot expose private files. |
| **P1 Economics tools**: Bengali-English glossary, demand/supply graph lab, elasticity calculator, formula library | Economist/educator content review; unit tests for formulas; accessible graph/table alternative | Equations pass reference test cases; graph supports keyboard inputs and a text/table equivalent; glossary terms link to approved translations and examples. |
| **P2 Advanced learning**: GDP calculator, IS-LM simulator, adaptive mock exams, AI flashcards, planner, source-cited RAG tutor/streaming | Approved curriculum sources; privacy/budget controls; authorization-aware retrieval; human review for exams | Outputs cite allowed source/version; protected content respects enrollment; generated assessments remain drafts; provider limits/failures are visible and bounded; no prompt or personal data in default logs. |
| **P2 Platform experience**: universal search, command palette, PWA, network recovery, keyboard shortcuts, privacy-safe analytics, backup verification | Search index scope; service-worker cache policy; shortcut conflict review; analytics consent/retention; restore process | Search never returns private records; offline cache excludes sessions/payment/course-protected material; shortcuts are discoverable/disableable; analytics do not identify students unnecessarily; restore check produces evidence. |

P0/P1 reliability work and a measurable UX baseline precede new feature quantity. Every item should be a separate acceptance-reviewed issue; this backlog is not authorization to change homepage, schema, payment policy, infrastructure, or production behavior.

## Change and rollback rules

- Keep each phase in small, reviewable commits/branches.
- Record changed routes/schema/config and behavior before implementation.
- Prefer backward-compatible schema expansion; retain old reads until backfill and comparison succeed.
- Back up before migrations and verify rollback or forward-fix steps.
- Payment/provider changes must use sandbox first and keep admin approval policy.
- Destructive migrations, production data changes, paid services, and hosting/provider changes require explicit approval.

## Decisions needed before implementation

1. Confirm intended production hosting/runtime and whether Vercel is the sole production host.
2. Confirm whether an external scheduler or shared rate-limit service is already available and approved.
3. Confirm whether audit phases can use a dedicated staging database and test accounts.
4. Confirm product preference for `/` (currently permanent redirect to `/courses`) before changing landing behavior.
