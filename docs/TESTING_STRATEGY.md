# Testing Strategy

## Current automated coverage

`npm test` runs 8 Node test modules after this phase: localization, landing settings, Google Drive validation, instructor schedule, course progress, course text, bounded request parsing, and media validation. Current result after first batch: 32 passed, 0 failed.

## Release checks

```powershell
npx tsc --noEmit
npm run lint
npm test
npx prisma validate --config prisma7.config.ts
npm audit --omit=dev
npm run build
```

All commands must execute against the reviewed lockfile. Build logs should retain route-size output and deployment commit. A dependency audit requires a current advisory source and should be repeated for releases.

## Playwright plan

Use `@playwright/test` only after approval to add it as a development dependency and provision an isolated database. Never run mutating E2E tests against production. Use seed scripts to create synthetic students, instructors/admins, courses, quizzes, and payment fixtures; reset only the disposable DB.

### Required suites

1. Public pages: `/courses`, course details, `/books`, `/about`; 200/empty/error cases.
2. Auth: register, login, logout, expired/invalid reset, single-use reset race; student/admin separation.
3. Enrollment/payment: manual request, SSLCOMMERZ verification fixture, admin final review, duplicate transaction, no auto-enrollment from unverified SMS.
4. Learning: enrollment guard, release times, lesson progress, quiz start/submit/timer, assignment submit/grade, certificate eligibility.
5. Protected content: material access by guest, unrelated student, enrolled student, owner admin, unrelated admin; private cache headers.
6. Admin: course ownership, draft/publish, student state, payments, books, settings, destructive confirmation.
7. Localization/theme: English/Bengali, light/dark, Dhaka dates/currency, no fixed-height clipping.
8. Responsive: 320/360/390/768/1024/1440/1920 widths; menu, forms, grids, player, tables, modals.
9. Accessibility: axe scan plus manual keyboard/focus/announcement checks.
10. Network resilience: slow/failed API, request retry, duplicate-submit protection, offline recovery.

## Concurrency/integration tests

- Reset: two simultaneous POSTs for the same valid token; exactly one succeeds; all previous sessions invalid; failure rolls back token/password/session state.
- Assignment: two submissions for one assignment/student; unique DB constraint yields one row and a consistent conflict response.
- Rate limit (after shared backend implementation): atomic concurrent requests, expiry, multi-instance/restart, backend outage policy.
- Worker (after durable claim design): parallel invocation, SMTP timeout, retry, stale lease, sent-but-crashed duplicate limitations.

Use a uniquely named disposable database and verify its host/database name before any destructive cleanup. No isolated test database was available in this phase; reset and assignment concurrent writes remain unverified.
