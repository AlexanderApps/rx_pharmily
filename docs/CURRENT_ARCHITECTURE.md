# Current Architecture

Verified from the repository on the `reddesign/ui-overhaul` branch (codebase audit, no commands run, no live database access). For commands and working rules see `CLAUDE.md`. Labels: **Verified** (read in code), **Assumption** (inferred), **Unknown** (needs a command, the live DB or a human).

## Stack (package.json)

Expo SDK 56 (`expo` ~56.0.5), React Native 0.85.3, React 19.2.3, TypeScript ~6.0.3 (strict), Expo Router ~56.2.7, NativeWind 4 / Tailwind 3.4 (`preflight: false`, empty `theme.extend`), Zustand 5, `@supabase/supabase-js` 2, `react-native-web` ~0.21, `@gorhom/bottom-sheet`, Reanimated 4, `expo-notifications`, `expo-print` / `expo-sharing` (PDF), `expo-image`, `expo-video`, `libphonenumber-js`, `dayjs`, `timeago.js`. `app.json` enables `typedRoutes` and the React Compiler, and sets `web.output: "static"`.

**Dependency flags**
- `babel-preset-expo ^57.0.5` on an SDK 56 app (package.json:12). Verified mismatch; impact Unknown. Run `npx expo-doctor` and `npx expo install --check`.
- No direct imports found in `src` for `react-native-maps`, `expo-glass-effect`, `expo-symbols`, `@expo/ui`, `expo-clipboard`, `expo-web-browser`, `base64-arraybuffer` (candidates for removal after a repo-wide search and native build check). `prettier-plugin-tailwindcss` sits in `dependencies`. Both `dayjs` and `timeago.js` are used.

## Code layout

- About 71k lines of TS/TSX in 417 files under `src` (including dead folders). About 118 route files in `src/app`.
- `src/app/`: thin Expo Router screens. Top-level: `(tabs)`, `admin` (about 22), `ads`, `bookmarks`, `chat`, `donations`, `formulary`, `help`, `history`, `jobs`, `mediscope`, `notifications`, `posts`, `profile`, `rfqs`, `rxlink`, `settings`, `utilities`, `vitals`, plus `login`, `signup`, `accept-terms`, `account-restricted`. No `+not-found.tsx` and no `+html.tsx`.
- `(tabs)`: `index` (home), `services` (labelled "Apps" in the tab bar, "Services" in its header), `account`.
- `src/features/<feature>/{components,hooks,types,utils}`: ads, app-settings, auth, bookmarks, catalog, chat, content-moderation, donations, help, mediscope, moderation, notifications, ownership-transfer, payments, posts, profile, profile-updates, ratings, reference-data, rxjobs, rxlink, rxrfqs, splash, vitals.
- `src/shared/`: about 60 components, hooks, utils, `constants/theme.ts`.
- `src/lib/`: Supabase client, `supabase-store-helpers.ts`, 7 storage helpers, `read-local-file(.web).ts`.
- **Dead code (Verified by grep):** `src/models`, `src/_mock-data-backup`, `src/views/services`, `src/app.json`, `shared/components/page-header.tsx` is unused by the old plan but is the designed web title bar, and `app/mediscope/test-bottom-sheet.tsx` is a test screen shipped as a route. Root clutter: `product-combobox.txt`, `example/`, `dist/`, `src.zip` (gitignored).

## State and data access

- One Zustand store per feature (`features/*/hooks/use-*-data.ts`, 24 stores). Stores call Supabase directly, map snake_case rows to app types, and call each other. Only one non-store file calls `supabase.from` (`profile/components/kyc-section.tsx`); no file in `src/app` does.
- Largest stores: `use-profile-data.ts` 1,961 lines and 61 queries; `use-ads-data` 652; `use-notifications-data` 596; `use-chat-data` 585; `use-posts-data` 551; `use-rxrfq-data` 549; `use-reference-data` 546.
- RPCs in client code: `get_user_permissions`, `get_user_features`, `set_own_ad_lifecycle`, `toggle_ad_reaction`, `start_conversation`, `accept_terms`, `register_push_subscription`, four RxLink RPCs, `toggle_post_like`, `cast_poll_vote`. Edge function invoked from the client: `phone-verification`.
- Realtime is used only for notifications (`use-notifications-data.ts:393`). No chat realtime channel found; how chat refreshes is **Unknown**.
- `src/app/_layout.tsx` runs `initialize()`, then fires about 20 global fetches in parallel, registers push (native and web variants), subscribes to notifications, and wraps the app in `WebAppShell`, `Toast` and `ConfirmDialog`. All lists load into memory at login (pagination inside stores is **Unknown**).

## Authentication and redirects

Root redirect effect (`_layout.tsx:151-169`), in order: no session to `/login`; session on an auth screen to `/(tabs)`; restricted to `/account-restricted`; not restricted but on that screen to `/(tabs)`; terms not accepted to `/accept-terms`; terms accepted but on that screen to `/(tabs)`. `isCurrentlyRestricted` treats an expired, uncleared suspension as unrestricted.

- There is **no KYC redirect**. KYC is enforced by permission: `PermissionGate` ("Verification required") and per-feature grants.
- There is **no route-level guard for `/admin`**. Each admin screen checks `isAdminRole` / `isSuperadminRole` itself (confirmed in about 15 of 22 files). RLS is the real protection.
- Push notification taps: no `addNotificationResponseReceivedListener` or `Linking.getInitialURL` found, so tap-to-deep-link is not implemented by that mechanism (Verified absence).
- `use-auth-data.ts` comments still say the profile store is mock data (stale). `applyProfileToStore` hard-codes display role labels.

## Navigation

- Root `Stack` with `headerShown: false` and `animation: "none"`. Several routes (`rfqs`, `history`, `bookmarks`, `rxlink`, `utilities`) have no explicit `Stack.Screen` and take the defaults.
- Native tabs use `NativeTabs` from `expo-router/unstable-native-tabs` (unstable API). On web, `app-tabs.web.tsx` hides the tab bar and the sidebar is the navigation.
- **The Apps (services) screen is not linked from the web sidebar**, so it is unreachable from web navigation.

## Web vs native

Eight `.web` files: `(tabs)/_layout.web.tsx`, `(tabs)/index.web.tsx`, `app-tabs.web.tsx`, `bottom-sheet.web.tsx`, `bs/bs-primitives.web.tsx`, `use-color-scheme.web.ts`, `pdf.web.ts`, `read-local-file.web.ts`. `Platform.OS === "web"` is also used inline 93 times in 66 files.

- `(tabs)/_layout.web.tsx` is behaviourally identical to `_layout.tsx`. `index.web.tsx` (503 lines) and `index.tsx` (568) are near-duplicate home screens, and a comment records a past drift bug.
- **`WebAppShell`** (web only): `WebSidebar` + `WebTopBar` + content, Cmd/Ctrl+K command palette, login and signup in a 480px column without chrome. The shell deliberately adds no scroll container or padding.
- **`WebSidebar`**: 72 or 256px wide, collapse state in `localStorage` (`rxpharmily:sidebar-collapsed`), compact drawer. Nav is three hard-coded arrays (Primary, Workspace, Utilities) plus a single Admin Hub link.
- **Sidebar gating differs from the Apps screen.** The sidebar shows the full workspace nav if `hasFeature("home_feed")` or KYC is pending or rejected, otherwise only RxLink, RxVitals and RxHelp. It does not check per-category features. `services.tsx` gates each tile on its own category feature. (This corrects an earlier version of this doc.)
- **`WebTopBar`**: search trigger, optional refresh, chat link, notification bell. No page title, breadcrumbs or account menu.
- `useBreakpoint`: compact 0 / regular 768 / wide 1280, placeholders per the code comment; it reports `compact` until hydrated. `MaxWidthLayout`: narrow 720 / standard 1040 / wide 1400, a no-op on native, **used in only 6 places** (home plus four list containers). All other screens are unconstrained.
- `ScreenHeader` (about 51 route files) hides the back arrow on web, so web has no in-page back control apart from the browser's. `PageHeader` (the web title bar) exists but is unused.
- `bottom-sheet.web.tsx` renders a centred `Modal` dialog with the same imperative handle. 56 files import `BottomSheetModal` from `@gorhom/bottom-sheet` directly; whether they work on web is an **Assumption** to verify in a web run.
- `pdf.web.ts` opens a Blob URL popup and calls `window.print()`.
- `web-native-plan.md` status (from code evidence): breakpoints done, max-width wrapper done but sparsely adopted, sidebar persistence done, bottom-sheet-to-modal done at primitive level, grids on 4 lists done, titlebar removal partial, hover/cursor/text-select partial, toast **Unknown**. Its checklist is unticked and stale.
- SSR: Expo Router renders web once in Node; hydration guards exist in `useBreakpoint`, `use-color-scheme.web` and `lib/supabase.ts`. Whether the static export builds cleanly is **Unknown**.

## Backend (Supabase)

- `supabase/` is canonical: `config.toml`, a linked project in `.temp`, migrations from `20260804135602_initial schema.sql` (file name contains a space) to `20260954000000_organization_memberships.sql`, and three edge functions (`notify-dispatch`, `send-push`, `phone-verification`).
- `src/supabase/` is an older diverged copy (different initial migration name, no `add_superadmin_role`). It sits inside the `tsconfig` include glob. Both READMEs are identical and stale ("no edge functions"). **Decision needed** on its fate; no file-level diff has been done.
- RLS helpers: `is_admin()`, `is_superadmin()`, `is_facility_member()`, `is_facility_owner()`, `is_organization_admin()`, `can_view_rxrfq()`, `can_view_mediscope()`, `user_has_permission()`.
- `pg_cron` schedules three jobs inside migrations: notification retention (`20260907`), suspension expiry (`20260923`), chat soft delete (`20260935`). Extension availability on the live DB is **Unknown**.
- Protective triggers cover KYC decision columns, `account_role`, `roles`, bans, ratings and phone approval. See "Server-side enforcement" below.
- Client env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (`.env` is gitignored and was not read). Whether the live DB matches the repo (the newest migrations applied, production project identity) is **Unknown**.

### Server-side enforcement (migrations `20261225000200`-`20261225000700`)

The database enforces what the app shows or hides:

- Creating jobs, applications, ads, posts and comments needs the matching permission; reading RxRFQs, donations, MediScope, jobs and the community needs the `*.view` permission (or being the owner, facility staff, or having responded).
- Only admins change `profiles.roles`, bans, suspensions and phone approval. Ratings are calculated.
- Banned or suspended accounts can't write anything (trigger `block_restricted_accounts`). **A new table needs this trigger too.**
- A banned facility or organization can't be acted for, and its listings are hidden.
- Jobs can only be posted for your own facility or organization.
- Only the server and admins create notifications (`20261225001200`). New ones belong in `notify-dispatch` or a trigger, not in the app. New-listing alerts are dropped for anyone who can't open the listing (`20261225001300`).

**Open:** `profiles` is readable in full by every signed-in user, including email, phone, licence number and location. `public_show_email` and `public_show_phone` are only applied by the app.

## Build and release

`eas.json` has development, preview and production profiles; no web hosting config found (web deploy **Unknown**). `app.config.js` contains a plain-text Google Maps key (restriction status **Unknown**, and `react-native-maps` is not imported in `src`) and placeholder `extra` values. `google-services.json` is committed; whether `android/` is tracked is **Unknown** (it is in `.gitignore`).

## Testing and quality

No test runner, no test files, no ESLint config at the root (what `npm run lint` does is **Unknown**). `tsc` status is **Unknown**. 178 `any` / `@ts-expect-error` uses in 68 files. There is no regression safety net.

## Feature completeness (estimates from file inventory, not runtime; Assumption)

RxRFQ about 90%; Donations, MediScope, RxJobs, RxAds, RxVitals, Posts, Notifications, Profiles, Admin about 85%; RxHelp, RxLink, Chat about 80%. All features are Supabase-backed; no mock stores remain apart from stale comments.

## Technical assessment: Expo with platform-specific components, or a separate React web app

**Recommendation: retain the Expo architecture and build the desktop experience with web-specific components. A separate React web app is not justified on current evidence.** This is a recommendation for the user to approve.

Evidence for staying:
- The backend is client-direct Supabase and business logic is in Zustand stores and Postgres, so nothing is lost either way, but a separate app would have to re-implement about 24 stores, 118 routes and the permission and redirect logic, with two codebases to keep in sync.
- The web shell, sidebar, command palette, dialog-style sheets, PDF fallback, push registration and responsive grids already work on Expo web.
- The limits met so far are small and have workarounds: style props not covered by RN types (`position: fixed`, `100dvh`, `dataSet`), `FlatList` column remounts, one nested-scroll conflict, three platform forks. They are screen-design problems more than framework problems.
- The real blocker to a polished desktop UX is that every screen is phone-shaped and owns its own header, scroll container and width. That needs per-screen redesign in either framework.

Trade-offs accepted: bundle weight on web (Reanimated, gesture-handler and others; size **Unknown**, measure with `npx expo export -p web`), and React Native Web accessibility output and focus management (keyboard behaviour of custom modals is unverified).

What would change the recommendation: a need for SEO on public pages, a very heavy data-grid UX that `FlatList` cannot serve, an accessibility bar that RN-web cannot meet, or a separate release cadence. A cheaper fallback for a single area (for example admin) would be a separate surface later, not now.

Recommended shape: shared stores and tokens; web-only primitives (`DataTable`, `SidePanel`, `PageHeader` with breadcrumbs, `FilterBar`) under `shared/components` with `.web` siblings and native passthrough stubs where needed; `.web.tsx` screen variants only where layouts truly diverge; native files untouched.

## Stale items corrected in this revision

- Sidebar gating (above). Apps screen unreachable on web (new). `src/models`, `_mock-data-backup`, `src/views` are dead (resolved). Cron scheduling is `pg_cron` in migrations (resolved). Missing ESLint config (confirmed). The auth store "mock" comments (stale).
- `docs/DEVELOPMENT_GUIDELINES.md` has not been re-checked for staleness by any agent in this round.
