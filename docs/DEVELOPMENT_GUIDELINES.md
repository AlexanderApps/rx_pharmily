# Development Guidelines

The authoritative short version is `CLAUDE.md`. This file expands on it.

## Commands

`npm start`, `npm run android`, `npm run ios`, `npm run web`, `npm run lint`, `npx tsc --noEmit`. No test runner exists.

## Conventions observed in the repo

- TypeScript (strict), kebab-case file names, `use-*` hooks, `*.types.ts` type files, `@/` import alias to `src/`.
- Feature folders: `components`, `hooks`, `types`, `utils`. Route files in `src/app` stay thin.
- Platform variants via `.web.tsx` / `.web.ts` siblings: change both when behaviour should match.
- Expo v57 docs differ from older versions: <https://docs.expo.dev/versions/v57.0.0/>.
- Code comments in this repo are long and explain *why*, including past bugs. Read them before changing the code they describe, and match that style when adding non-obvious logic.

## Patterns to reuse

- **Data:** a feature's Zustand store (`use-*-data.ts`). Use `requireUserId` from `lib/supabase-store-helpers`. Map DB rows to app types inside the store.
- **Access control:** `usePermissionsStore` (`hasFeature`, `hasPermission`), `PermissionGate`, and the command registry's `permission` / `adminOnly` fields. Check `hasFetchedFeatures` before hiding UI so it doesn't flash empty.
- **Feedback:** `toast` (`use-toast`) and `useConfirm` / `ConfirmDialog`. Use `use-unsaved-changes-guard` for forms.
- **Layout:** `MaxWidthLayout` with `CONTENT_WIDTHS`; `useBreakpoint` for viewport tiers.
- **Theme:** `useTheme()` colours, not literals.
- **Uploads:** the `src/lib/*-storage.ts` helpers, with `read-local-file` for web/native file reading.
- **Notifications:** new notification categories need the `NotificationCategory` type, settings, a migration and a `notify-dispatch` handler. **[Needs investigation]**: confirm the full checklist from `notify-dispatch/README.md`.

## Rules

- Reuse existing components, stores and hooks. Add dependencies only with justification.
- Keep UI, business logic and data access separate. Do not duplicate business logic.
- Work on web and mobile. Guard `window` and storage use for server rendering. Web-only changes must not change native behaviour.
- Never expose service-role credentials client-side. Do not change production schemas without explicit approval. Preserve RLS. Never bypass auth or authorisation. Prefer reversible, reviewed migrations. Edit `supabase/`, not `src/supabase/`, unless told otherwise.
- Never commit to `main`. No destructive Git operations without approval. Present significant architectural changes for approval.

## Verification checklist (after significant changes)

Lint, type check, web check, mobile check, existing-functionality check. Report anything untested. With no automated tests, say explicitly what was verified manually and what was not.

## Needs investigation

- Lint configuration: no ESLint config file was found at the repo root.
- Code review and PR process.
- Environment and secrets management beyond `.env`. A Google Maps key is committed in `app.config.js`.
- Whether `src/_mock-data-backup`, `example/`, `dist/` and `src.zip` can be ignored.
