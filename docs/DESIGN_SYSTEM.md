# Economics Studies — Design System Foundation

**Status:** Foundation is partially implemented in `styles/globals.css`: global visible focus outline and reduced-motion overrides are active. The larger shared component and visual migration remains incremental and needs browser review. Grounded in `styles/globals.css`, `tailwind.config.ts`, site settings, `app/layout.tsx`, and current Radix-style primitives.

## Design principles

1. Keep the Economics Studies identity: calm academic clarity, credible information hierarchy, practical learning focus.
2. Prefer readable content and clear actions over decoration. Avoid gradients as a default surface, excessive rounded cards, glass effects, and unneeded motion.
3. Share tokens and component states across public, student, and admin workspaces.
4. Bengali and English are first-class: test real copy, line wrapping, numerals, date/currency, and font fallbacks together.
5. Meet WCAG 2.2 AA as the target; validate rendered contrast and interaction rather than relying on token names.

## Existing foundation observed

- Tailwind CSS 3 with class-based dark mode and CSS-variable tokens (`--background`, `--foreground`, `--primary`, `--accent`, `--border`, `--ring`, `--radius`).
- Admin-configurable site colors are mapped to CSS custom properties in `app/layout.tsx`.
- Global fallback font stack specifies Noto Sans Bengali, Nirmala UI, Vrinda, Arial, sans-serif; English is not separately loaded as a web font in the inspected base CSS.
- Common UI primitives already include buttons, inputs, dialogs, drawers, tabs, tables, tooltips, skeletons, badges, and alerts.
- Some component primitives include visible focus rings. About-page animation respects reduced motion; focus visibility/reduced motion should be normalized across the site.

## Proposed semantic tokens

Maintain user-configurable brand colors while adding stable semantic roles:

| Role | Purpose | Guidance |
|---|---|---|
| `--color-canvas` | Main page background | Neutral, low glare; separate light/dark values. |
| `--color-surface` | Cards, menus, dialogs | Contrast clearly from canvas without ornamental gradients. |
| `--color-text` / `--color-text-muted` | Primary and supporting copy | Validate 4.5:1 for normal text and 3:1 for large text/UI boundaries. |
| `--color-brand` / `--color-brand-foreground` | Primary actions, active nav | Derive accessible foreground via existing contrast helper and test actual combinations. |
| `--color-accent` | Secondary emphasis | Do not overload with destructive/success states. |
| `--color-success`, `--color-warning`, `--color-danger`, `--color-info` | Status feedback | Pair color with text/icon; never rely on color alone. |
| `--color-border`, `--color-focus` | Separation and focus | Focus indicator must be visible on both themes and adjacent surfaces. |

## Typography

- Use a system sans stack with Bengali-capable fallback: `Noto Sans Bengali`, `Nirmala UI`, `Vrinda`, `Arial`, sans-serif. Verify which fonts are installed/embedded on target browsers before selecting a bundled font.
- Use one restrained display/serif face only for editorial headings if it renders Bengali copy safely; body, inputs, tables, numerals, and UI labels should use a consistent sans stack.
- Proposed scale: 12/14/16/18/20/24/30/36/48 px; body default 16 px, compact labels 14 px, footnotes not below 12 px.
- Body line height 1.5–1.7 for Bengali; headings 1.2–1.35. Avoid fixed heights for translated text.
- Bengali and English labels must remain semantically equivalent; date/currency should use locale-aware formatting and Asia/Dhaka timezone rules.

## Spacing, shape, elevation

- Use a 4 px base spacing scale: 4, 8, 12, 16, 24, 32, 40, 48, 64.
- Radius scale: 4 px (small controls), 8 px (inputs/cards), 12 px (larger panels), pill only for status chips/toggles.
- Shadows are reserved for overlays or elevated controls; borders establish most content grouping.
- Table cells and form rows must be comfortable on touch; avoid dense horizontal overflow on mobile.

## Interaction and motion

- Minimum target size 44×44 CSS px for primary touch controls (WCAG 2.2 AA target-size goal); inline links may use larger line boxes.
- All interactive states: default, hover (pointer only), active, focus-visible, disabled, loading, error, selected.
- Focus: visible 2 px ring with offset and sufficient contrast. Never remove outline without an equivalent.
- Motion durations: 120–180 ms for small state changes, 180–240 ms for panels; avoid scroll-jacking/parallax.
- Respect `prefers-reduced-motion` globally; ensure essential state is understandable without animation.
- Dialogs/drawers need focus trap, initial focus, Escape close when safe, and focus return. Destructive actions require explicit confirmation and clear consequences.

## Responsive behavior

- Breakpoints follow current Tailwind defaults unless measured UX requires change: 640, 768, 1024, 1280, 1536 px.
- Test actual requested widths: 320, 360, 390, 768, 1024, 1440, 1920 px.
- Prevent horizontal page overflow; allow deliberate table overflow with clear affordance.
- Navigation must preserve key destinations and give mobile menu an accessible expanded state.

## Reusable component contract

- **Button:** semantic variants (primary, secondary, outline, ghost, destructive); built-in disabled/loading; stable minimum height; no nested interactive elements.
- **Input/select/textarea:** visible label, hint, inline error linked with `aria-describedby`, invalid state, keyboard support, autocomplete where relevant.
- **Dialog/drawer:** title/description, focus management, escape/close rules, mobile full-height handling, confirmation for destructive effects.
- **Card/panel:** use for grouping information only; hierarchy comes from heading, spacing, and border.
- **Data table:** explicit column headings, responsive row/card fallback, loading/empty/error states, bulk actions scoped visibly.
- **Tabs/navigation:** semantic roles, active route state, arrow-key behavior where tab semantics apply.
- **Toast/status:** announce via polite live region; urgent errors should not disappear automatically.
- **Skeleton/empty/error:** match expected content dimensions, state what happened, next step, and retry action when valid.

## Adoption plan

1. Inventory existing tokens/variants and measure contrast.
2. Add semantic token aliases while preserving current theme and admin color settings.
3. Normalize button/input/focus/loading states in shared primitives.
4. Migrate one representative public page and one admin flow; test English/Bengali and both themes.
5. Expand route-by-route only after visual and accessibility review; avoid a full rewrite.
