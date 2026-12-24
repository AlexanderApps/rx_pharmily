# Design Direction

Direction comes from the project brief. The "Current state" section is verified from code (design review; the app was not run). Items marked **Proposed** come from the design investigation and are **not approved**. Contrast ratios are estimates and must be checked with a tool before adoption.

## Principles

- **Desktop/web:** a Frappe-inspired business workspace (workflow-oriented modules, list-to-detail, status-driven records) with Linear visual refinement (calm, dense, fast, restrained colour) and Stripe presentation (precise spacing, clear hierarchy, readable data). Take principles, never copy assets or visuals.
- **Mobile:** the existing interface, refined, with Material 3-inspired interaction patterns. Keep Home / Services / Account, stack screens and bottom sheets. Prioritise discovery, messaging and quick actions.
- **Shared design system, not identical layouts.** Same tokens and component vocabulary; layouts chosen per platform.
- **Healthcare context:** clarity over decoration. RxVitals never labels readings normal, high or low, so no status colouring on readings. KYC documents and personal data are masked by default with a visible "who can see this" indicator.

## Current state (verified)

**Tokens and theming**
- Colour tokens only, in `src/shared/constants/theme.ts`: light and dark palettes (primary `#0066cc` light / `#6ba3ff` dark, secondary orange `#ff8c00`, success, warning, error, four background tiers, border, divider), plus `Fonts`, `Spacing` (2–64), `BottomTabInset`, `MaxContentWidth`. Read via `useTheme()`.
- No typography, radius, shadow, elevation or state tokens. No `onPrimary` or container tints. `tailwind.config.js` has an empty `theme.extend`, so colours reach components only as inline styles.
- `StatCard` reads `successBackground`, `infoBackground` and `warningBackground`, which do not exist in `theme.ts`, so it always uses hard-coded fallbacks and ignores dark mode.
- Dark theme: pure `#000000` background; `divider` is lighter than `border`, the reverse of light.
- Hard-coded hex literals: about 190–220 in about 50–60 files (two counting methods), worst in `services.tsx`, `pdf-template.ts`, `index.tsx`, `index.web.tsx`, admin index and the user guide. Some are legitimate white-on-fill.
- Feature colours conflict between surfaces: RxRFQ is blue on home and in `feed-feature-badge.tsx` but green in `services.tsx`; MediScope, Donations and Jobs likewise differ.
- Many arbitrary text sizes (`10px`, `11px`, `13.5px`), with no scale.
- `Fonts.sans` on web is `var(--font-display)` ("Spline Sans, Inter, …") but no font loading was found, so it probably falls back. **Open question.**

**Web shell (built)**
- `WebAppShell`: collapsible `WebSidebar` + `WebTopBar` + content, Cmd/Ctrl+K command palette, 480px column for login and signup, compact drawer. Active nav item has a tint plus a 3px bar. Native is a passthrough.
- Screens remain phone-shaped: each owns its header, scroll container and width. `ScreenHeader` or `PageHeader` appears in about 53 routes, but module landing screens (`rfqs/index.tsx`, `my-rfqs.tsx`, `chat/index.tsx`) build their own header and hide only the back arrow. `MaxWidthLayout` is applied in 6 places. The web back arrow is hidden with no replacement. The Apps screen is not reachable from the sidebar.
- Top bar: no page context, no account or theme menu, no unread badge, a non-editable fake search input with `outline: none`.
- Breakpoints: compact 0 / regular 768 / wide 1280 (placeholders). A 256px sidebar at 768 leaves about 512px. Grids pick columns from the viewport, not the content width. Before hydration the hook reports `compact`.

**Mobile**
- Native tabs (tab label "Apps", screen header "Services"), quick-action grid, bottom sheets, toasts, confirm dialogs, skeletons. Feedback is whole-element opacity. Cards are grey on white with an 18px radius and shadow plus hairline. Filter chips differ between `StatusFilterTabs` (primary fill) and `my-rfqs.tsx` (orange fill with white text).

**Shared pieces worth evolving:** `status-filter-tabs`, `action-button`, `stat-card`, `page-header`, `screen-header`, `empty-state`, skeletons, `input`, `filter-menu`, `bottom-sheet`, `confirm-dialog`, `toast`, `permission-gate`. Status badges already use icon + label + tint (`rxrfq-status-badge.tsx`), a good base. There is no generic sortable listing table; the `rxrfq-*-table` components are form editors.

**Accessibility today:** about 3 uses of accessibility props across `src`, no `maxFontSizeMultiplier`, icon-only buttons unlabelled, no focus styling, the compact drawer has no focus trap, and several estimated contrast failures (white on orange, white on dark-mode primary, warning text on its tint).

## Strengths to preserve

Permission-gated navigation, the `.web` platform split, the soft-tint badge idiom, persisted sidebar collapse, the command palette, existing responsive precedents (`RxRfqListContainer`, `AdminHubScreen`), and `StatusFilterTabs` counts.

## Proposed design system (additive; every existing key stays)

**Colour roles (light / dark, to be contrast-checked)**

| Role | Light | Dark |
|---|---|---|
| `canvas` (desktop page) | #F6F7F9 | #0E1013 |
| `surface` | #FFFFFF | #16181C |
| `surfaceRaised` | #FFFFFF | #1D2025 |
| `surfaceSunken` | #F0F1F4 | #121418 |
| `border` / `borderStrong` | #E3E5EA / #C4C8D0 | #2A2E35 / #3D424B |
| `divider` | #EEF0F3 | #22262C |
| `text` / `textSecondary` / `textMuted` | #111318 / #565B65 / #6B7280 | #F2F4F7 / #A7ADB8 / #8A919D |
| `primary` / `onPrimary` | #0066CC / #FFFFFF | #7DB0FF / #0B1B33 |
| `primaryContainer` / `onPrimaryContainer` | #E6F2FF / #004A99 | #14305A / #BCD6FF |
| `success` (+ container) | #047857 (#E7F6EF) | #34D399 (#12301F) |
| `warning` (+ container) | #B45309 (#FDF1DC) | #FBBF24 (#33250B) |
| `error` (+ container) | #B91C1C (#FCE8E8) | #FCA5A5 (#3A1717) |
| `focusRing` | #0066CC | #8DBBFF |

`secondary` orange becomes an accent only, never a fill behind white text. Replace `color + "18"` opacity hacks with container tokens. A single `FeatureColors` map replaces the conflicting per-screen colours (use the home and badge set: RxRFQ blue, MediScope purple, Jobs green, RxLink teal, RxChat cyan). Donations (red) and Ads (amber) collide with error and warning, so a **brand decision** is needed (suggested rose and indigo).

**Type scale** (weights 400/500/600/700): `display` 28/36 (mobile titles), `headline` 24/32, `title` 20/28 (desktop page title), `title-sm` 16/24, `body-lg` 16/24, `body` 14/20, `body-sm` 13/18 (tables, sidebar), `label` 12/16, `caption` 11/16 (minimum). Tabular numerals for money, quantities, counts and deadlines. Confirm and actually load the font (Inter, or the system stack).

**Spacing** 2, 4, 8, 12, 16, 24, 32, 48, 64. Desktop page padding 24, card padding 16, table rows 36 (compact) or 48 (comfortable).

**Radii** xs 4, sm 8, md 12, lg 16, xl 28 (sheets, mobile dialogs), full. Desktop cards 8–12; mobile 16.

**Elevation** 0 border only (desktop default), 1 `0 1 2` (mobile cards), 2 menus, 3 dialogs. Dark mode uses surface steps and borders rather than shadows.

**States** (state layers instead of opacity): hover overlay 6% (web, pointer cursor); focus-visible 2px ring + 2px offset (never remove the outline without a replacement); pressed overlay 10% (Android ripple); disabled 38% with a reason where actionable; error border + icon + message + `aria-invalid`; selected container tint + check icon; loading skeletons; locked = lock icon + message + next step.

**Material 3 mapping (mobile):** navigation bar = `AppTabs` (keep three tabs); small top app bar = standardised `ScreenHeader`; search bar = full-width pill, 48px; FAB and extended FAB for permission-gated create; filter chips = one 32px component with a 44px hit target and a check when selected; outlined cards radius 16; bottom sheet with handle, 28px top radius, snap 50% / 90%; dialogs radius 28; snackbar above the tab bar; segmented buttons for 2–3 views; 56–72px two-line list rows.

**Desktop patterns (Frappe-inspired workspace):**
- A web **page frame**: breadcrumb + title + one primary labelled button + optional tabs, inside `MaxWidthLayout` (forms 720, detail 1040, lists up to 1400 or 1600). Extend `PageHeader` backwards-compatibly (about 53 users).
- A generic **DataTable** + **FilterBar** + right-hand **SidePanel** (420px) with a Table / Cards view toggle. Table default for owner lists at `regular` and up; cards for browse and the home feed. Full detail routes stay reachable.
- Per module (inferred from routes, verify per screen): RxRFQ owner table and a response-comparison table (lowest price marked by icon and text); MediScope and Donations tables (Donations show relative and absolute expiry); Jobs list plus detail split at `wide`; Ads owner table with moderation status; Chat two-pane at `wide`; Community single 680px feed column; Admin queue table + review panel with sidebar sub-navigation and count badges.
- Top bar becomes global only: search, refresh, chat with unread badge, notifications, account and theme menu. Add a skip link.

**Breakpoints (Proposed):** compact 0–767 (drawer), regular 768–1279 (sidebar collapsed to a 72px rail by default, overlay panel), wide 1280+ (240px sidebar, inline panel). Compute grid columns from content width (viewport minus sidebar, 320px minimum card). Fix the pre-hydration `compact` flash.

**Accessibility target (Proposed, to confirm):** WCAG 2.2 AA. Status never by colour alone; 44×44pt touch targets; required `accessibilityLabel` on icon buttons (new `IconButton`); table semantics and `aria-sort`; drawer and dialog focus traps with Esc and focus return; respect reduced motion; let body text scale to 200%; cap dense chrome at a 1.3 multiplier; fixed heights such as `StatusFilterTabs` `h-[52px]` must go.

## Decisions requiring approval

1. Side-panel selection changes web navigation, and a `?selected=` query parameter touches routing.
2. Retuning breakpoint values changes where layouts switch.
3. Feature colours for Donations and Ads; font choice and loading.
4. "Apps" vs "Services" naming and regrouping the Services screen.
5. Any rejection-reason requirement or audit history in admin queues (product and data-model change).
6. Any new global fetch for sidebar badges (belongs in `_layout.tsx`).
7. WCAG 2.2 AA as the formal target.
8. Whether native tablets are a target.

## Content shapes the design must serve

Marketplace lists and details with status badges, deadlines, response lists and multi-step item-table forms; admin request-review-approve queues (KYC, facility and organization requests, moderation, formulary, ownership transfer, profile updates, RxLink); messaging (1:1, facility and organization groups, linked entity cards); personal records and PDF export (RxVitals); a ranked mixed home feed.

## Still open

- Per-module designs for MediScope, Donations, Jobs, Ads, Community and chat threads were inferred, not read screen by screen. Only the RFQ card data shape was verified.
- Reference designs, screenshots or brand assets: none found in the repo.
- Dark mode behaviour on web (canvas colour) and density defaults (shared workstations?).
