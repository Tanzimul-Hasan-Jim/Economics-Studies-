# Economics Studies — Security Audit

**Date:** 8 December 2026 (Asia/Dhaka)
**Method:** Static code review of authentication, authorization, payment, upload, file-serving, AI, and deployment paths. No penetration test was performed.

## Summary

The reviewed code contains meaningful protections: bcrypt password hashes, SHA-256 hashed session tokens, HttpOnly/SameSite cookies, server-side role checks, course-owner scoping, private file delivery, provider-side payment verification, admin payment review, constant-time comparison for the Android SMS webhook, and explicit image signature checks.

The highest-priority security concern evidenced in code is that request throttles are in-memory maps. This is not a shared control in a multi-instance/serverless deployment. Request size protection also relies on `Content-Length` in selected endpoints and is absent from several JSON endpoints. Findings below are code-review risks; no exploit was attempted.

## Findings

| ID | Severity | Evidence | Risk and recommended action |
|---|---|---|---|
| S-01 | **High** | `lib/request-guards.ts` stores rate limit buckets in a module `Map`; `app/api/assistant/route.ts` has another module map. | Per-process limits reset and do not aggregate across instances. Use atomic shared limits or provider controls before public scale; include IP/account keys carefully to avoid trusting spoofable forwarded headers. |
| S-02 | **Implemented for selected JSON routes** | `readBoundedJson()` enforces byte limits while streaming, including missing/understated Content-Length; it is used on login, registration JSON, reset/forgot-password, suspension appeal, assistant, quiz, progress, lesson questions, reviews, payment/order, assignment submission, and live announcement paths. Multipart parsing and remaining authenticated admin JSON routes keep their prior handling. | Selected untrusted bodies now return 413 when oversized and 400 on malformed/content-type failures. Extend to remaining routes and multipart at the framework boundary; run route integration tests with absent/misleading lengths. |
| S-03 | **Medium** | `lib/password-reset.ts` reads a reset token before entering a transaction; reset password, session deletion, and token deletion then happen inside a transaction. | Verify concurrent token redemption cannot both succeed under the DB isolation used. Claim/delete the valid token atomically before updating password. |
| S-04 | **Medium** | Assignment submission checks for an existing pair before writing; the inspected Prisma model has no unique pair constraint. | Concurrent submissions may race unless the store provides an equivalent atomic constraint. Add a unique constraint only after checking existing data and preparing a reversible migration. |
| S-05 | **Medium** | Android webhook authenticates a bearer secret but no replay timestamp/nonce is present in the inspected schema/request. Receipts deduplicate by transaction ID. | A captured authorized request can be replayed; current effects are receipt/matching and still require admin approval, which limits impact. Consider a signed timestamp/nonce and idempotency/audit policy. |
| S-06 | **Medium** | Registration profile image uses `saveSiteImage()`; admin profile/image routes should be checked for the same magic-byte validation present in `app/api/admin/site-images/route.ts`. `lib/site-image-store.ts` validates type and size, but the inspected snippet does not show signature checking there. | MIME can be client-supplied. Consolidate image validation so all upload endpoints verify actual bytes, dimensions, and resource limits. Do not treat the site-image handler's validation as proof every path does it. |
| S-07 | **Medium** | Admin upload checks browser-provided MIME type for MP4/WebM and byte size, but the inspected handler does not sniff video signatures. | A mislabeled payload can be stored with an incorrect content type. Validate container signatures or transcode/scan uploads where feasible; preserve safe streaming. |
| S-08 | **Low** | Login accepts passwords with minimum length 6, while registration/reset require 10. | This may intentionally support legacy accounts; inventory policy and enforce consistently without locking users out unexpectedly. |
| S-09 | **Low** | `next.config.mjs` sets `nosniff`, frame, referrer, and permissions headers. Public origin sends HSTS (`max-age=63072000; includeSubDomains; preload`) but no CSP header. | HSTS is verified; prepare CSP in Report-Only after inventorying scripts, video embeds, and payment flows. |

## Controls verified in reviewed code

- Passwords use bcrypt; session token values are random UUIDs and only their SHA-256 hashes are stored (`lib/auth.ts`).
- Cookies are HttpOnly, SameSite=Lax, path `/`; Secure is derived from HTTPS/proxy protocol (`app/api/auth/login/route.ts`).
- Admin handlers check authenticated role on the server. Course and assignment endpoints scope admin data to course ownership in reviewed routes.
- Protected lesson files require login, course enrollment/admin role, attachment to the course, and release availability; response is private/no-store.
- Assignment file access checks the submitter identity or admin course ownership.
- Gateway validation is server-to-server and checks transaction ID, amount, BDT, payment status, and risk level; a browser return alone does not mark payment verified.
- SMS receipts are explicitly treated as assistance and require manual admin review.
- Admin site image uploads have size and magic-byte checks; upload filenames use random UUIDs.
- Raster upload checks are now shared across profile/site image flows and include signatures, dimensions, and pixel caps; video uploads check basic MP4/WebM signatures.
- Public deployment response inspection found HSTS enabled and no CSP response header. A Report-Only CSP requires a third-party script/media inventory before rollout.
- Reset requests return a generic message for unknown accounts when SMTP is configured, helping reduce account enumeration.

## Security verification still needed

- `npm audit --omit=dev` initially found high GHSA-w3gc-668g-rf8f on `cross-spawn@7.1.0`; one-package update to 7.1.2 was applied, and the repeat audit reported zero vulnerabilities.
- Staging tests for IDOR across student/admin/instructor ownership for every nested route.
- CSRF review for cookie-authenticated state-changing handlers; inspect origin checks, SameSite behavior, and allowed cross-origin deployment patterns.
- Session lifecycle tests for logout, reset, expiration, device replacement, suspension, and role change.
- Upload fuzzing and content-disposition/content-type review for all formats and storage adapters.
- Verify deployed security headers and HTTPS/cookie behavior at the public origin.
- Review logs and error payloads for personal data minimization; do not log API keys, prompts, reset tokens, payment credentials, or full provider payloads.

## Safe remediation order

1. Shared throttling and bounded request parsing.
2. Atomic reset token use and database-enforced submission uniqueness after duplicate audit.
3. Uniform byte-level image/video validation.
4. Staging authorization/CSRF/session test matrix.
5. Deploy-aware CSP/HSTS and dependency review.

No secret values were read into this document. No production data was changed.
