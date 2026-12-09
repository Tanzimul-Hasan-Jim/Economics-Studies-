# Localization route verification checklist

This checklist separates implemented translation coverage from browser-verified coverage. A route is marked verified only when tested in the application in both languages.

| Route | Scope | Status | Evidence / follow-up |
|---|---|---|---|
| `/` | Public home and shared navigation/footer | Route rendered EN/BN; full copy audit pending | `e2e/route-localization-audit.spec.ts`; screenshots captured in `docs/screenshots/local-db-qa/routes/`. Administrator-authored homepage content is not translated or overwritten. |
| `/about` | Public about content | Route rendered EN/BN; copy depends on configured administrator content | `e2e/route-localization-audit.spec.ts`; screenshots captured. Admin-authored text intentionally remains unchanged. |
| `/courses` | Catalog, quick selection, filters | Browser verified (EN/BN); DB-backed catalog verified | `e2e/localization.spec.ts`, `e2e/local-database-qa.spec.ts`; database-backed search and course links use synthetic QA records. |
| `/courses/[id]` | Course details, enrollment actions and demo video | Browser verified (EN/BN, light/dark, desktop/mobile); database-backed details/video and calendar legends verified | `e2e/localization.spec.ts`, `e2e/local-database-qa.spec.ts`; selected course calendar labels and empty states now use the shared catalog. |
| `/courses/[id]/enroll` | Enrollment/payment flow | Route rendered EN/BN; purchase/submit flow not exercised | `e2e/route-localization-audit.spec.ts`; no payment submission performed. |
| `/books` | Book catalog and filters | Browser verified (EN/BN, both themes, mobile/desktop); DB-backed catalog and level filter verified | `e2e/book-cards.spec.ts`, `e2e/localization.spec.ts`, `e2e/local-database-qa.spec.ts`. |
| `/books/[id]` | Book details and purchase | DB-backed details rendered EN/BN; purchase flow not exercised | `e2e/local-database-qa.spec.ts`, `e2e/route-localization-audit.spec.ts`; no order/payment submitted. |
| `/assistant` | AI Tutor interface and language preference | Browser verified (EN/BN) | `e2e/localization.spec.ts`; Gemini prompt language contract is unit-verified. Provider response generation is not exercised because no authorized Gemini key is configured. |
| `/login`, `/signup` | Authentication forms | Routes rendered EN/BN; form submission not exercised | `e2e/route-localization-audit.spec.ts`; creates no account. |
| `/forgot-password`, `/reset-password` | Authentication recovery | Routes rendered EN/BN; email/reset submission not exercised | `e2e/route-localization-audit.spec.ts`; no outbound email or credential changes. |
| `/dashboard` | Student dashboard | Route rendered EN/BN with synthetic student session | `e2e/route-localization-audit.spec.ts`; interactions/content copy audit pending. |
| `/dashboard/my-courses` | Student course listing | DB-backed route rendered EN/BN | `e2e/local-database-qa.spec.ts`, `e2e/route-localization-audit.spec.ts`; student actions and full copy audit pending. |
| `/dashboard/assignments` | Assignment UI | Route rendered EN/BN with synthetic student session | `e2e/route-localization-audit.spec.ts`; assignment interactions/content copy audit pending. |
| `/learn/[courseId]` | Learning player, lesson Q&A, quiz actions | Route rendered EN/BN with synthetic student session; lesson-question heading and refresh control checked in both languages | `e2e/route-localization-audit.spec.ts`; course/lesson titles and lesson text are administrator-authored and remain unchanged. Q&A submit and quiz actions were not submitted. |
| `/quizzes/[courseId]/[weekIndex]` | Exam and results | Route rendered EN/BN; attempt/submission flow not exercised | `e2e/route-localization-audit.spec.ts`; answer key remains unsubmitted/unrevealed. |
| `/certificates/[courseId]` | Certificate view/print | Route rendered EN/BN | `e2e/route-localization-audit.spec.ts`; print/download interaction pending. |
| `/leaderboard/[courseId]` | Leaderboard | Route rendered EN/BN | `e2e/route-localization-audit.spec.ts`; broader result data coverage pending. |
| `/profile` | Profile forms | Route rendered EN/BN with synthetic student session | `e2e/route-localization-audit.spec.ts`; profile edits not submitted. |
| `/live-updates` | Notices and announcements | Route rendered EN/BN | `e2e/route-localization-audit.spec.ts`; authored announcement copy intentionally remains original. |
| `/admin` | Admin dashboard and modules | Partial; About, book editor/orders, payments, login security, lesson Q&A, notices, course setup and course catalog core verified in EN/BN. Assignment, student and instructor key forms now use the shared catalog; Bengali core views browser-checked. | `e2e/local-database-qa.spec.ts`; screenshots include EN/BN About and course editor plus BN assignments, students and instructors. Assignment review/status copy, remaining enrollment/removal actions, curriculum and quiz editor controls, and full EN/BN interaction coverage remain pending. |
| `/admin/preview/courses` | Admin course preview list | Route rendered EN/BN with synthetic admin session | `e2e/route-localization-audit.spec.ts`; preview interactions and full copy audit pending. |
| `/admin/preview/courses/[courseId]` | Admin course preview | Route rendered EN/BN with synthetic admin session | `e2e/route-localization-audit.spec.ts`; preview interactions and full copy audit pending. |

## Current verification limits

- `e2e/route-localization-audit.spec.ts` visited 24 distinct routes in EN and BN (48 route visits), checked HTTP status, non-empty body, `<html lang>`, and uncaught page errors. It is a route/render check, not a complete text-by-text proof that every route is free of hardcoded UI copy. Several admin course-curriculum/quiz editor controls still need full localization and interaction review.
- AI language behavior was checked with mocked UI responses and a unit contract for Gemini prompt construction; no authorized Gemini key was available for live verification.
- Chrome/Chromium, Firefox and WebKit automated tests are browser-engine tests on a Windows host, not physical-device Safari/Chrome tests.
- The local QA database is isolated at `127.0.0.1:55432/economics_studies_test`. It contains only synthetic QA fixtures created by `scripts/seed-localization-qa.mjs`.
- No production database, credentials, records, deployment, or paid Gemini service were accessed.
