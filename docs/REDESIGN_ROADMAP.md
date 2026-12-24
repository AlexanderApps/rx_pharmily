# Redesign Roadmap

**Status: proposed, awaiting user approval. No UI has been changed.** Sequence and complexity below come from the codebase audit and design investigation. Effort figures are rough relative estimates (S / M / L / XL), not commitments; no dates or owners are set.

- Working branch: `reddesign/ui-overhaul`. Never commit to `main`.
- Constraint: preserve business logic, auth, database integration, data models and navigation behaviour unless a change is explicitly approved.
- Related plan: `web-native-plan.md` (repo root), which is partly implemented (see `CURRENT_ARCHITECTURE.md`). This roadmap supersedes its unticked checklist.

## Architecture decision (recommended, needs approval)

Retain Expo and build the desktop experience with web-specific components (`.web` siblings and web-only primitives sharing stores and tokens). A separate React web app is not justified on current evidence. Reasoning and the conditions that would change this are in `CURRENT_ARCHITECTURE.md`.

## Scope facts

- About 118 route files across 20 areas plus about 22 admin screens; feature-by-feature rollout, not big-bang.
- Most screens are phone-first and own their header, scroll container and width. Fix this with a shared web page frame rather than editing each screen.
- Two access models drive visibility (features and permissions). Every redesigned navigation and screen must keep `hasFeature`, `hasPermission`, `PermissionGate` and `isAdminRole`.
- No tests, no lint config and unknown `tsc` status: there is no regression safety net.

## Progress and decisions (updated as work lands)

All work below is **uncommitted** on `reddesign/ui-overhaul`. Each step was implemented by `frontend-developer` and reviewed by `qa-reviewer` by code review and `tsc` only. **Nothing has been run in a browser or on a device**, and there are no tests; manual checks are still owed.

**Decisions approved by the user ("use your recommendations")**
- Keep Expo with platform-specific components; no separate React web app.
- Breakpoint numbers stay 768 / 1280. The sidebar defaults to the 72px rail at `regular` when the user has no stored preference; a stored preference always wins. Expanded width is 240.
- The web sidebar gets a "Services" item (the native tab is **not** renamed until step 5). Workspace items are gated by the same per-category features as the Apps screen; KYC pending and rejected users keep today's full nav.
- Donations rose `#DB2777`, Ads indigo `#4F46E5` (in `FeatureColors` only, not yet used by screens). Font unchanged (no new dependency).

| Step | Status | Notes |
|---|---|---|
| 0 Baseline | Done | `tsc`: 281 errors in total; 58 in live app code before the redesign (56 now, none new). 17 packages are behind SDK 56 versions and `babel-preset-expo` is the wrong major (unchanged; needs approval). Lint and web export not run. Live DB security check not done. |
| 1 Tokens | Done, QA passed | Additive colour roles, `typography`, `radii`, `elevation`, `feature-colors`; `StatCard` now reads real tokens (visible dark-mode change); `use-theme` typing fix. |
| 2 Primitives | Done, QA passed with issues (fixed) | `IconButton`, `Badge`, `Chip` (unused so far), `state-layer`; a11y labels on sidebar and top bar; `StatusFilterTabs` uses `onPrimary` and `aria-pressed`. |
| 3 Web frame and shell | Done, QA passed with issues (account-menu fixes applied, not re-reviewed) | `PageHeader` frame mode (breadcrumbs, primary action, tabs) used on the RFQ landing only; sidebar state store, Services item, gating; account menu; skip link and landmarks; `useContentWidth` (no consumers yet). |
| 3 follow-up | Done, re-reviewed | Account menu keyboard model (`menuitemradio`, focus in/out, arrows) and dark-mode avatar initials contrast. |
| 4a DataTable and My RxRFQs | Done, QA passed with issues (fixed; fixes not re-reviewed) | Web `DataTable` (native stub), `FilterBar`, `ViewToggle`; My RxRFQs shows a Table/Cards toggle at regular width and up, with web-only search. Row activation navigates exactly like the card. No side panel and no routing change. Columns hide by content width (720 / 900). |
| 4b-1 MediScope and Donations tables | Done, QA passed with minor issues (code review and `tsc` only, not run in a browser) | My MediScope and My Donations get the same web table, filter bar and Table/Cards toggle as My RxRFQs. Shared `useListViewPreference` and `format-date` util extracted; RFQ hook now wraps the generic one. Donations has no expiry column (`DonationCardData` has no expiry field; adding one touches the store and needs approval). Table status maps are hand-copied from the cards (can drift). |
| 4b-2 Jobs and Ads tables | Not started | Owner lists for Jobs and Ads. |
| 4c SidePanel | Not started | Needs the `?selected=` routing decision. |
| 5 onward | Not started | |

**Step 4a open items**
- At 768px with the sidebar expanded, content is about 528px, so the fixed columns (448px) leave Facility at its 160px minimum and the table overflows rather than crushing the column. No horizontal scroll fallback exists (it would break the sticky header). The default rail case at 768 is fine.
- Rows render without virtualisation; fine for tens of RFQs, probably sluggish at about 1000.
- Status badge mapping and date formatting are copied from `RxRfqCard` (private there). Export them from the card to remove the duplication.
- The Table status badges use container tones and look slightly different from the card's transparent tint (judged an improvement).
- The screen has no loading or error UI; the table supports `loading` but it is not wired.
- "Clear all" in `FilterBar` has no focus handling yet. Tab-to-close behaviour of the account menu is unverified in a browser.

**Open items from QA and the developers**
- Focus ring on the top-bar search shows after a mouse click (RNW `focused`, not `:focus-visible`).
- Light-mode count pill on the selected `StatusFilterTabs` chip is about 3.5:1 for small bold text (unchanged from before).
- `StatusFilterTabs` has a fixed `h-[52px]` that will clip under large text.
- The compact drawer has no Escape handler, and the hidden RFQ search button is focusable before scroll (both pre-existing).
- `menuitemradio` is passed through an `as object` cast because RN's `Role` type lacks it; whether RNW forwards it to the DOM is unverified.
- First-render `compact` layout flash on desktop comes from the static HTML; a fix risks hydration mismatches and was left alone.
- Chat unread badge not added: `unreadCount` is only populated once the chat screen opens, so it needs a new global fetch (approval item).
- `my-rfqs.tsx` not migrated to the page frame (its filter chips would be restyled).
- Header content uses 24px padding while RFQ page sections use 20px (4px misalignment at regular widths).
- Pre-existing app-code `tsc` errors remain (56), including likely real bugs such as `toast` undefined in `use-ads-data.ts`. Not part of the redesign; needs a separate decision.

## Proposed sequence

| # | Step | What | Complexity |
|---|---|---|---|
| 0 | **Baseline and decisions** | Run `npx tsc --noEmit`, `npm run lint` (needs ESLint config; decision), `npx expo-doctor`, `npx expo install --check`, `npx expo export -p web` (bundle size, SSR build). Review the live DB for the security finding. Decide the open items below. | S |
| 1 | **Tokens (additive)** | Extend `theme.ts` with the colour roles, type, radius and elevation modules and a `FeatureColors` map; fix `StatCard` token reads. No visual change yet. Keep old keys. | M |
| 2 | **Core primitives** | `Badge`, `IconButton`, `Button` variants, `Chip` / `StatusFilterTabs` update, state layers and focus-visible, accessibility props on shared components. Contrast checks. | M–L |
| 3 | **Web frame and shell** | Extend `PageHeader` (breadcrumbs, primary action, tabs), `WebTopBar` (account and theme menu, chat unread badge), sidebar rail by default at `regular`, skip link, retuned breakpoints and `useContentWidth`, Apps entry on web, sidebar gating decision. Migrate RFQ landing first. | L |
| 4 | **DataTable, FilterBar, SidePanel** | Web-only primitives with native stubs. Roll out on My RxRFQs and RFQ responses, then MediScope, Donations, Jobs, Ads owner lists, then Chat two-pane at `wide`. | XL |
| 5 | **Mobile refinement** | Apply tokens and M3-style components, Services regrouping, Home order, FAB, sheets, snackbar, text-scale fixes. Shared files, so re-check web. | L |
| 6 | **Admin workspace** | Sidebar admin group with count badges, queue tables and review panel, one queue at a time (highest volume first). | L |
| 7 | **Hardening** | Merge `index.tsx` and `index.web.tsx` logic, remove dead code and `temp` duplicates, remove unused dependencies, minimal test and lint baseline for pure utils. | M |

Steps 1–2 can be done on both platforms with low risk. Step 4 is the highest-value and highest-risk step. Verification after every step: `tsc`, lint, web at 375 / 768 / 1024 / 1280 / 1440 / 1920 in light and dark, keyboard-only pass, native smoke check, and an independent `qa-reviewer` pass. No test runner exists, so tests cannot be reported as passing.

## Technical risks

1. **No safety net** (no tests, no lint config, `tsc` unknown). Mitigation: step 0 baseline, small steps, `qa-reviewer` after each.
2. **Shared files affect both platforms** (NativeWind classes, `theme.ts`, shared components). Mitigation: additive tokens, platform guards, check `.web` siblings.
3. **Routing change** for the side panel (`?selected=`) and master-detail. Needs approval; keep deep-link routes working.
4. **Duplicated home screens** (`index.tsx` and `index.web.tsx`) have drifted before. Redesign both or merge first.
5. **Gorhom `BottomSheetModal` imported directly in 56 files**; web behaviour of those unverified.
6. **Dependency drift:** `babel-preset-expo ^57` on SDK 56, TypeScript 6 tool compatibility, unstable `NativeTabs`.
7. **Web bundle weight and SSR build** unknown until measured.
8. **Accessibility on react-native-web** (focus management in custom modals) unverified.
9. **Security gap** on `profiles.roles` and moderation columns (verify live DB; requires an approved migration, outside the redesign).
10. **Large files** (`use-profile-data.ts` 1,961 lines, `facility-profile.tsx` 1,024) are high change risk. Do not refactor inside the redesign.
11. **Sidebar versus Apps gating mismatch** may create dead ends if not decided.
12. **Per-module designs are inferred** for MediScope, Donations, Jobs, Ads, Community and Chat threads; confirm against real types before building.
13. **Backend copies:** `src/supabase/` is stale and inside the TS glob; editing the wrong copy is a risk. Do not touch without approval.

## Estimated overall complexity

Large. Rough order of magnitude (assumption, with one developer and the agent workflow): tokens and primitives (steps 1–2) are small-to-medium; the web frame (step 3) is large because it touches about 52 screens that hide their back arrow; tables and panels (step 4) are the biggest because each module needs real data columns; mobile refinement and admin are each large but more mechanical. The mobile work is the lower risk because navigation and logic stay unchanged.

## Open decisions (need the user)

1. Approve the Expo-retained architecture.
2. Approve the proposed token set, especially feature colours for Donations and Ads, and the font.
3. Approve breakpoint retuning and the side-panel and routing behaviour.
4. "Apps" vs "Services" naming; Services regrouping.
5. Sidebar gating: align with category features, or keep as is.
6. Whether to run the security check on the live DB and approve a migration (separate from the redesign).
7. Whether to add an ESLint config and a minimal test runner (new tooling).
8. Whether `src/supabase/` should be removed or excluded.
9. Whether native tablets are a target, and whether admin should ever become a separate surface.
10. Feature rollout priority after RFQ, and definition of done per screen.
11. WCAG 2.2 AA as the formal target.
