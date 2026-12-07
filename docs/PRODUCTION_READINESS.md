# Production Readiness Checklist

**Status:** Review baseline; not a release certification.

## Verified from code/repository

- [x] App uses PostgreSQL/Prisma and schema validates.
- [x] Site images use S3-compatible object storage in configured deployment; ephemeral serverless local storage is rejected.
- [x] Protected learning material and submission routes perform authentication/ownership checks in inspected code.
- [x] Payment callback verification is server-to-server; admin review remains required.
- [x] Security headers in Next config include `nosniff`, frame, referrer, and permissions policy.
- [x] Type check, lint, unit tests, Prisma validation, production build passed on initial baseline; post-fix checks are being repeated.

## Must verify before production rollout

- [ ] Confirm actual hosting provider, Vercel plan, production/preview separation, and Node runtime.
- [ ] Configure a durable notification schedule with acceptable latency, retries, overlap control, and monitoring. Current config is daily while docs expect per-minute processing.
- [ ] Ensure non-empty production `SITE_URL`, `CRON_SECRET`, required DB URLs, SMTP, object storage, gateway and AI settings as appropriate. Local `SITE_URL`/`CRON_SECRET` were empty; never copy local secrets to a report.
- [ ] Confirm production `DATABASE_URL` uses pooled Neon endpoint and migrations use direct URL; verify branch identity before migration.
- [ ] Verify object storage bucket, access policy, backup/retention, media size handling, and restore procedure.
- [ ] Run reset/assignment concurrency tests and role-isolation E2E against isolated/staging PostgreSQL.
- [x] HSTS verified on the public Vercel origin (`max-age=63072000; includeSubDomains; preload`).
- [ ] CSP is absent on the public origin; inventory scripts/media/payment redirects and deploy `Content-Security-Policy-Report-Only` before enforcement.
- [ ] Establish uptime/error, DB latency, worker lag, SMTP delivery, payment review, upload failure, and AI budget monitoring with privacy-safe logs.
- [ ] Rehearse database and object storage restore; document RPO/RTO and who has access.
- [ ] Confirm payment gateway sandbox and administrator approval workflow; no live payment performed.
- [ ] Browser/test UX across required widths, EN/BN, themes, keyboard/screen-reader and reduced motion.
- [ ] Verify SEO metadata, sitemap, canonical URLs and social previews.

## Release gates

1. No critical/high security or data-integrity issue unresolved for the actual production mode.
2. All automated checks pass on the release commit.
3. Preview E2E and accessibility smoke suite pass with synthetic data.
4. Migration review includes target branch, backup, lock/impact estimate, duplicate check, and rollback/forward fix.
5. Deployment rollback and asset compatibility are documented.

This checklist intentionally does not claim production readiness until unchecked items are evidenced.
