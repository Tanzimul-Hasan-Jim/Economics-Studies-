# Economics Studies — Performance Baseline

**Date:** 8 December 2026 (Asia/Dhaka)

## Status

This file records a **repository/code baseline**, not measured browser or production performance. Lighthouse, Web Vitals, database query plans, bundle analyzer, and load tests were not run. No target is claimed as achieved.

## Static inventory

| Measure | Observed value | Method / interpretation |
|---|---:|---|
| App/component/lib source files | 179 | File scan; excludes generated dependencies and UI primitive detail from client ratio. |
| Counted source lines | ~19,138 | Text line count across application/component/lib source files. |
| Files with `use client` | 54 | Static directive scan. |
| Lines in client-marked files | ~8,987 (~47%) | File-level line share, not shipped JavaScript size; server-only code may coexist in imports. |
| Root layout rendering mode | Forced dynamic | `app/layout.tsx` reads locale cookie and database-backed settings, and exports `force-dynamic`. |
| Next.js | `^15.5.29` | `package.json`; exact resolution is in `package-lock.json`. |
| Visible automated test script | 11 Node test modules after current work | Includes localization, landing config, Google Drive, instructor schedule, course progress, course text, bounded JSON parsing, media validation, runtime safety, notification batching, and assistant context selection. |
| Browser E2E script | Not present in package scripts | Static package script review. |

Read-only fetches to the known public origin returned 200 for `/courses`, `/books`, `/about`, `/login`, and `/signup`; each returned a private/no-store cache policy. This confirms route availability but does not measure TTFB, cache effectiveness, LCP, INP, or CLS. The private/no-store policy reduces shared-cache opportunities on public pages and is a measurement/review item, not a demonstrated performance defect.

## Likely measurement priorities (not measured defects)

1. **Public route LCP/INP/CLS:** `/courses`, course detail, `/books`, `/about`, signup/login. Record cold and warm navigation, desktop/mobile, English/Bengali, reduced motion.
2. **Root rendering/DB availability:** the dynamic root layout reads settings for every route. Measure TTFB and DB query count before changing caching.
3. **Course catalog network waterfall:** `/courses/page.tsx` fetches catalog settings and courses from client code; measure payload size, request timing, and rerenders.
4. **Client JavaScript:** measure actual route chunks with Next build output/analyzer before deciding what to move to Server Components.
5. **AI tutor:** record context bytes/tokens, DB query count, provider latency, timeout rate, and cost using synthetic/staging accounts only.
6. **Notifications/admin polling:** count background polls per active user/admin and API DB work; test hidden-tab behavior and multiple open tabs.
7. **DB query plans:** inspect representative catalog, dashboard, notification, assignment, payment-review, and lesson question queries against a staging dataset before adding indexes.

## Baseline protocol for Phase 1 follow-up

- Use a production-like preview with synthetic data, not production writes.
- Capture Chrome Lighthouse/Web Vitals on fixed browser/device/network settings; record route, language, timestamp, build SHA, and cache state.
- Capture Next build route/chunk output and a bundle analyzer report if installed/approved; do not add a dependency without need.
- Use Prisma query logging only in a controlled staging run; redact identifiers and values.
- Run DB `EXPLAIN (ANALYZE, BUFFERS)` only against read-only representative queries in staging, never on production without a separately approved plan.
- Compare p50/p75/p95 for at least repeated runs; report sample count and environment. Keep before/after artifacts.

## Targets from request

Requested objectives were LCP ≤2.5s, INP ≤200ms, CLS ≤0.1, and Lighthouse performance ≥90 where feasible. They remain **unmeasured targets**. Do not claim these values until real traces support them.
