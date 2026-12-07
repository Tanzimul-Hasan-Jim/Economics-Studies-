# Professional UX Audit — Code-Based Baseline

**Date:** 8 December 2026 (Asia/Dhaka)
**Status:** Static interaction/code review only. Browser tooling was not installed; no screenshots or visual verification are claimed.

## Journey map and observed concerns

| Journey | Current path/evidence | Friction or risk to inspect/fix | Status |
|---|---|---|---|
| Discover courses | `/` permanently redirects to `/courses`; catalog fetches settings and courses client-side. | A dedicated branded homepage may be valuable, but the redirect is an explicit product decision and cannot change without approval. Verify loading/error state and request waterfall in browser. | Code observed; visual/runtime unknown. |
| Compare and enroll | Course catalog → course detail → enroll page → manual or gateway route. | Make tuition, admission state, payment/reference, approval status, and next step explicit; ensure duplicate-submit/loading behavior. Never present client-side success as paid. | Payment server rechecks verified in code; visual UX unknown. |
| Browse/read books | `/books` cards → details → order; PDF route requires sign-in and approved order. | Explain printed/digital format, stock, cost, order status, and sign-in barrier before PDF. Current book preview ratio is 2:3; browser crop/legibility unverified. | Code observed; visual/runtime unknown. |
| Create account / sign in | `/signup`, `/login`, reset flow; role selector for student/admin. | Check password manager/autocomplete, phone field keyboard, Bengali error copy, focus after invalid submit, and reset enumeration-safe messaging. | Static code only. |
| Learn course | Dashboard → my courses → `/learn/[courseId]` → progress, Q&A, quizzes. | Verify low-bandwidth recovery, video resume persistence, release-time explanations, keyboard player controls, quiz timer announcement, and lost-network state. | Not browser verified. |
| Submit assignment | Dashboard assignments → Google Drive link submission → grading/feedback. | External Drive sharing requirements and one-attempt rule need clear warning; prevent duplicate clicks and show submission state. DB unique constraint exists; UI behavior not viewed. | Code/store behavior partly inspected. |
| Admin operations | `/admin`, tabbed editors, payment review, course builder. | Large multi-module workspace needs clear navigation, unsaved-change protection, confirmation for deletes, filters, and accessible data table behavior. No audit log/version history evidence was observed. | Static route/component scan only. |
| Contact/support | WhatsApp button loads support URL via API. | If URL is missing/API fails, ensure control is hidden or offers a meaningful alternative; no dead link. | Component fetch/error exists; rendered behavior unknown. |

## Accessibility and localization checks still required

- Keyboard-only: tab order, skip link, visible focus, no keyboard traps, dialog return focus, menu close, quiz options, tab navigation.
- Screen reader: heading order, landmarks, form labels/errors, status announcements, image alternatives, live announcements, tables.
- Contrast: every text/status/control in light/dark themes including admin-custom colors.
- Reduced motion: globally respect user setting; some About animations do, while all other effects require review.
- Bengali: font fallback availability, conjunct rendering, no clipped fixed-height labels, long headings, form errors, numeric/date/currency formatting.
- Zoom/reflow: 200%/400% zoom and narrow viewport without lost actions or two-dimensional page scrolling except data tables.
- Slow network: loading feedback, retries, request cancellation, stale state, offline/timeout recovery.
- Forms: validation before submit, retained values, keyboard/mobile input type, disabled state, retry without duplicate create/payment.
- Destructive actions: explicit confirmation with target and consequence; safe cancel.

## Responsive test matrix

Required widths: **320, 360, 390, 768, 1024, 1440, 1920 px**. Check header/menu, course/book grid, tables, forms, player, modals/drawers, admin tabs, and Bengali overflow at each relevant breakpoint. No screenshot evidence exists in this audit.

## Priority follow-up

1. Add Playwright to a dedicated branch/CI after installing browser tooling and provisioning a disposable DB.
2. Capture screenshots for public catalog/course/books/about, login/signup, student dashboard/player, admin dashboard, at mobile and desktop widths in EN/BN and light/dark.
3. Run axe or equivalent, then manually test keyboard and screen reader flows.
4. Resolve high-severity user journey issues before a premium visual pass; keep `/` redirect unchanged unless approved.
