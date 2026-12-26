# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 1. Project identity

RxPharmily is a pharmaceutical professional networking and business interaction platform. It supports B2B (RxRFQ, Donations, RxAds, MediScope, RxJobs), B2C (RxHelp, RxVitals, RxLink) and professional networking (Posts, Chat, profiles). Product and design detail belongs in `docs/` (see the end of this file).

## 2. Technology (from package.json and node_modules)

- Expo SDK 57 (`expo` 57.0.34), React Native 0.86.3, React 19.2.3, TypeScript 6 (strict), Expo Router 57 (file-based routing in `src/app`).
- Styling: NativeWind 4 with Tailwind 3.4 (`preflight: false`). Colour tokens are in `src/shared/constants/theme.ts`, and `src/global.css` holds the global styles.
- State: Zustand 5, one store per feature.
- Backend: `@supabase/supabase-js` 2, with AsyncStorage for the session.
- UI libraries: `@gorhom/bottom-sheet`, `react-native-reanimated` 4, `react-native-gesture-handler`, `react-native-svg`, `react-native-maps`, `expo-image`, `expo-glass-effect`, `@expo/ui`. Web support comes from `react-native-web`.
- The Expo docs for v57 differ from older versions. Read <https://docs.expo.dev/versions/v57.0.0/> before writing Expo code.

## 3. Architecture

- **Source root is `src/`.** The `@/*` alias maps to `./src/*`, and `@/assets/*` maps to the root `assets/`. Routes are in `src/app`, not the repo-root `app`.
- **Feature-sliced layout.** `src/features/<feature>/{components,hooks,types,utils}` holds domain code. `src/app/*` files are thin screens. `src/shared/{components,hooks,utils,types,constants}` is cross-feature code.
- **Data access.** Each feature's Zustand store (`features/*/hooks/use-*-data.ts`) calls Supabase directly and maps snake_case rows to app types. Shared helpers live in `src/lib/supabase-store-helpers.ts`, and `src/lib/*-storage.ts` wrap Supabase Storage buckets. Stores call one another (e.g. RFQ uses the notifications and profile stores).
- **Bootstrap.** `src/app/_layout.tsx` initializes auth, fires the global fetches, subscribes to notifications, handles redirects (`login`, `accept-terms`, `account-restricted`), and wraps the app in `WebAppShell`, `Toast` and `ConfirmDialog`. Add new global fetches there.
- **Permissions.** `features/auth/hooks/use-permissions` and `shared/components/permission-gate.tsx` gate features and roles. Admin screens are in `src/app/admin`.
- **Platform files.** Metro prefers `.web.tsx` / `.web.ts` over the base file, so the base file is native and the `.web` sibling is web (`(tabs)/_layout.web.tsx`, `bottom-sheet.web.tsx`, `pdf.web.ts`, …). When you change one, check its sibling.
- **Responsive layout.** `useBreakpoint` (`compact` 0 / `regular` 768 / `wide` 1280, in `shared/hooks/use-breakpoint.ts`) measures the viewport. `CONTENT_WIDTHS` in `max-width-layout.tsx` sets per-screen content width. They are separate concepts.
- **SSR.** Expo Router renders web once in Node. Guard `window` and AsyncStorage use at module load (see `isBrowserOrNative` in `lib/supabase.ts`).
- **Env.** `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` come from `.env`, and `lib/supabase.ts` throws without them. Restart the dev server after changing them.
- **Preserve existing behaviour.** Don't change business logic, auth, database integration, data models or navigation behaviour unless an approved change requires it. The redesign is mainly presentation and layout.

## 4. Platform-specific design

- **Desktop/web:** a professional, business-oriented SaaS experience inspired by Frappe, Linear and Stripe: dense, calm and precise.
- **Mobile:** keep the familiar navigation and interactions, and improve visuals and usability.
- **Shared system, not identical layouts.** Both platforms use the same design tokens and component vocabulary, but layouts are chosen per platform. Web changes must not alter native behaviour. `web-native-plan.md` is the existing plan for the web view.

## 5. Development standards

- TypeScript throughout (strict). Follow the existing naming (kebab-case files, `use-*` hooks, `*.types.ts`) and the feature folder layout.
- Import `Alert` from `@/shared/utils/alert`, never from `react-native`: React Native Web's version does nothing in a browser.
- Prefer reusable components in `shared/components`, and check there before creating a new one.
- Avoid new dependencies unless clearly justified, and avoid duplicating business logic.
- Reuse the existing stores and hooks. Keep UI, business logic and data access separate: screens compose, stores and hooks hold logic and data.
- Follow Expo Router conventions (file-based routes, `_layout`, groups, platform extensions).
- Everything must work on web and mobile.

## 6. Supabase safety

- Never put the service-role key or other secrets in client code. Only the anon key is client-side. Edge functions in `supabase/functions` are the place for privileged logic.
- Don't modify production database schemas without explicit approval.
- Preserve existing RLS policies. Never disable or bypass authentication or authorisation to make a feature work.
- Prefer reversible, reviewed migrations.
- `supabase/` is the canonical CLI project (migrations, functions). `src/supabase/` is an older, diverged copy, so confirm before editing it.

## 7. Design standards

- Use consistent tokens for colour, typography, spacing, radii and component states (default, hover, focus, pressed, disabled, error). Source colours from `theme.ts` and `useTheme` instead of hard-coding hex values, and support light and dark themes.
- **Desktop:** information-dense workflows, tables, filters, contextual panels, responsive navigation.
- **Mobile:** touch targets, readability, concise information, quick actions.

## 8. Commands and testing

- `npm start`, `npm run android`, `npm run ios`, `npm run web` — run the app.
- `npm run lint` — `expo lint`.
- `npx tsc --noEmit` — type check.
- There is no test runner configured. State this plainly rather than implying tests passed.

After significant changes: run lint and the type check, run any available tests, check Expo web, check mobile, verify existing functionality, and report untested areas honestly.

## 9. Git and change management

- Never commit directly to `main`. Work on the redesign branch (currently `reddesign/ui-overhaul`).
- Don't discard existing user changes. Don't run destructive Git operations without explicit approval.
- Present significant architectural changes for approval first.

## 10. Agent collaboration

Use the specialist agents defined in `.claude/agents/` when their expertise is relevant. The main agent coordinates and remains responsible for the final implementation.

- `codebase-auditor`: read-only. Inspects architecture, functionality, dependencies, debt and risks. Cannot edit.
- `ui-ux-designer`: read-only. Analyses screens and proposes the design system and platform-specific UX. Cannot edit or implement.
- `frontend-developer`: implements approved designs without changing business logic, Supabase integration or behaviour. Does not touch `supabase/`.
- `qa-reviewer`: independently re-derives the diff and re-runs checks. It does not trust the developer's summary, and it cannot edit.

Typical flow: audit, design, approval, implement, independent QA. Auditor, designer and QA return reports to the main agent, which decides what to save under `docs/`. Agent definitions load at session start, so restart the session after editing them. The `/agents` wizard no longer exists; edit the files in `.claude/agents/` directly.

## Further documentation

Detailed product specs and design guidance live in `docs/`. Keep this file short and link there instead of expanding it. Anything marked "Needs investigation" in those files is unverified.

- [docs/PRODUCT_OVERVIEW.md](docs/PRODUCT_OVERVIEW.md): B2B, B2C and networking features, entities, admin tooling.
- [docs/CURRENT_ARCHITECTURE.md](docs/CURRENT_ARCHITECTURE.md): code layout, state and data flow, web shell, Supabase backend.
- [docs/USER_ROLES.md](docs/USER_ROLES.md): roles, features, permissions and how access is resolved.
- [docs/DESIGN_DIRECTION.md](docs/DESIGN_DIRECTION.md): design principles, current UI state, open design decisions.
- [docs/REDESIGN_ROADMAP.md](docs/REDESIGN_ROADMAP.md): proposed (not agreed) redesign sequence and open decisions.
- [docs/DEVELOPMENT_GUIDELINES.md](docs/DEVELOPMENT_GUIDELINES.md): conventions, reusable patterns, verification checklist.
