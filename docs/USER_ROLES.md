# User Roles

> Verified from `supabase/migrations` (RBAC seed `20260909`, `20260928`–`20260932`, multi-role `20260937`, feature grants `20260941`, `20260946`, superadmin migrations) and `src/features/auth/hooks/use-permissions.ts`, and re-read by the codebase audit. Later changes made through the admin screens live in the database and **are not visible from the repo**. Re-verify against the live database before relying on any grant below.

## Layers of access control

1. **`profiles.account_role`** (`user`, `admin`, `superadmin`): platform administration. `is_admin()` and `is_superadmin()` check this, and so do `isAdminRole` / `isSuperadminRole` in the client (`auth.types.ts`). Everything labelled "Admin" in the UI is `account_role`, not an entry in `roles[]`. A trigger (`sync_account_role_into_roles`) copies `admin` and `superadmin` into `profiles.roles` on insert or update of `account_role`.
2. **`profiles.roles`** (text array, default `['public']`): the stored multi-valued assignment. Access is the **union** of what every held role grants. A restrictive role (auditor) only restricts someone who holds only that role.
3. **`roles`** table: the catalog (superadmin-editable, seeded `public`, `pharmacist`, `pss`, `auditor`, `admin`, `superadmin`). Admin screens read it, so the UI hard-codes no role list.
4. **Features** (`role_features`): coarse "does this nav item or screen show". Resolved by `get_user_features` (self or admin only), used by `hasFeature()`.
5. **Permissions** (`permissions`, `role_permissions`): fine-grained actions such as `rxrfq.view` / `.create` / `.respond`. Resolved by `get_user_permissions`, used by `hasPermission()`.
6. **Per-user overrides** (`user_permission_overrides`): rare exceptions with a reason. `user_has_permission` checks the override first, then `bool_or` across held roles, then false.
7. **KYC status** (`unverified`, `pending`, `verified`, `rejected`) and **profession** (Pharmacist, Technician, MCA, Other): a migration backfilled `pharmacist` (verified Pharmacist) and `pss` (verified Technician or MCA). Afterwards `setUserProfession` (`use-profile-data.ts:1425`) seeds the role **client-side** on KYC approval. It is a one-time seed, so it can drift.

Client behaviour: `hasPermission` and `hasFeature` fail closed. Both are fetched once per session from `_layout.tsx`, and `hasFetched` / `hasFetchedFeatures` guard the first render.

## Role catalog (as seeded)

| Key | Label | Seeded intent |
|---|---|---|
| `public` | Public | Every signed-in user: base features only |
| `pharmacist` | Pharmacist | Verified pharmacists: all permissions in the catalog |
| `pss` | Pharmacy Support Staff | Verified technicians and MCAs: read-only marketplace, community posting, full chat, formulary, print/export |
| `auditor` | Auditor | Every `*.view` permission and a feature per category, read-only; granted independently of KYC |
| `admin` | Admin | Platform administration, all permissions as seeded |
| `superadmin` | Superadmin | Everything, plus editing roles, role defaults and the catalog |

## Seeded grants (starting point only)

- **Everyone (`public`):** the RxVital, RxHelp and RxLink permission categories. (Community posting and viewing were later restricted to verified users.)
- **`pss`** additionally: `rxrfq.view`, `donations.view`, `mediscope.view`, `jobs.view`, `chat.use`, `formulary.view`, `formulary.request`, `print.export`, `posts.view/create/comment/react`, `profile.request_update`, `ownership_transfer.request`. Not ads, and none of the create, respond, claim, post or apply actions on marketplace features.
- **`pharmacist`:** the whole catalog, including `rxrfq.create/respond`, `donations.create/claim`, `mediscope.create/respond`, `jobs.post/apply`, `ads.view/create`.
- **Feature-only grants** (no permission category): `home_feed` (full home feed and professional navigation) and `price_checker`.

Permission categories: RxRFQ, Donations, MediScope, Jobs, Ads, Community (posts), RxChat, Formulary, RxVital, RxHelp, RxLink, print/export, profile and ownership-transfer requests. The full current list lives in the `permissions` table (**Unknown** from the repo).

## How the UI resolves access today

| Surface | Rule | Source |
|---|---|---|
| Native Apps (services) tiles | Each tile needs its own category feature, e.g. `hasFeature("RxRFQ")` | `(tabs)/services.tsx:47-132` |
| Web sidebar | Full workspace nav if `hasFeature("home_feed")` **or** KYC is pending or rejected; otherwise only RxLink, RxVitals, RxHelp. Price Checker uses `price_checker`. Admin Hub needs `isAdminRole`. Per-category features are **not** checked | `web-sidebar.tsx:106-121`, `328-347` |
| Feature actions | `PermissionGate` / `hasPermission`; shows "Verification required" with a link to the profile screen | `permission-gate.tsx` |
| Admin screens | Each screen checks `isAdminRole`; superadmin screens (app settings, payments, products) check `isSuperadminRole`. No layout-level guard on `/admin` | per screen |
| Restricted accounts | Root redirect to `/account-restricted` | `_layout.tsx:151-169` |
| Terms | Root redirect to `/accept-terms` | `_layout.tsx:149` |

**Known inconsistency:** the sidebar and the Apps screen can disagree. A role that has `home_feed` but lacks a category feature (for example a PSS without Ads) sees the item in the sidebar and then hits a `PermissionGate` dead end. There is no KYC redirect: KYC status matters only via permissions and the sidebar rule. **Decision needed:** align the sidebar with the category features, or record the difference as intended.

## Protected columns and a gap

- `account_role` is protected by trigger (`protect_account_role_column`: at most 5 superadmins, at least 1 remaining). KYC decision columns are protected by trigger (`20260805000100`).
- **Gap (Verified in repo, live DB Unknown):** no protective trigger was found for `profiles.roles`, `is_banned`, `is_suspended` or `suspended_until`, while the "users update own profile" policy allows self-updates (`initial schema.sql:271-275`). See `CURRENT_ARCHITECTURE.md`, "Security finding". `setUserRoles` strips `admin` and `superadmin` client-side, which is not a server control.

## Facility and organization membership (separate from roles)

- Facility member: `Owner` or `Member`. Owners manage the facility, and some profile fields are locked and changed only through approved update requests.
- Organization member: `Admin` or `Member`. Their powers in practice are **Unknown**.
- Field-level visibility on profiles depends on the viewer's relationship (`use-*-viewer-role.ts`, `*-field-visibility.ts`).

## Admin tooling for roles

`/admin/role-management` (assign a user's roles), `/admin/role-permissions` (role defaults, superadmin), `/admin/permission-overrides` (per-user exceptions).

## What each role should see in the redesign (proposed, not agreed)

| Role | Desktop | Mobile |
|---|---|---|
| Public / unverified | Reduced sidebar (RxLink, RxVitals, RxHelp) plus a clear verification prompt with status | Same three services; verification banner on Home |
| Pharmacist | Full workspace, tables with create and respond actions | Full Apps screen |
| PSS | Full workspace, read-focused; action buttons hidden or shown locked, not dead | Same, with locked states |
| Auditor | Read-only workspace; no create actions | Same |
| Admin | Workspace plus Admin group with queue counts | Admin hub |
| Superadmin | Admin plus role, catalog and settings screens | Admin hub |

The design must keep `hasFeature`, `hasPermission`, `PermissionGate` and `isAdminRole` checks exactly as they are, and show locked states instead of dead ends.

## Needs investigation

- The live `roles`, `role_permissions`, `role_features` and `permissions` data.
- Whether `get_user_base_role()` (deprecated shim) and the `is_pharmacist` / `is_pss` flags are still used. Nothing in `src` was found calling the shim, but that search was not exhaustive.
- Whether `Procurement Officer` and `Facility Admin` (the `user_role` enum) carry access meaning. Comments call them display labels.
- Whether every admin screen has its own role check (about 15 of 22 confirmed).
- Whether unverified-but-not-pending users are an audience for the desktop app.
