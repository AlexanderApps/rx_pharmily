# Backend rules

The database is shared with the current app, which people are using. Until the switch, the rebuild may add to it but never remove or rename anything. Alexander applies every migration himself.

## What the database enforces (migrations `20261225000200` to `20261225001300`)

The database enforces what the app shows or hides:

- Creating jobs, applications, ads, posts and comments needs the matching permission; reading RxRFQs, donations, MediScope, jobs and the community needs the `*.view` permission (or being the owner, facility staff, or having responded).
- Only admins change `profiles.roles`, bans, suspensions and phone approval. Ratings are calculated.
- Banned or suspended accounts can't write anything (trigger `block_restricted_accounts`). **A new table needs this trigger too.**
- A banned facility or organization can't be acted for, and its listings are hidden.
- Jobs can only be posted for your own facility or organization.
- Only the server and admins create notifications (`20261225001200`). New ones belong in `notify-dispatch` or a trigger, not in the app. New-listing alerts are dropped for anyone who can't open the listing (`20261225001300`).

## Private contact details

`profiles`, `facilities` and `organizations` hold email, phone, licence and registration numbers. `supabase/pending/lock_private_columns.sql` will stop the app reading those columns directly, once everyone has updated. So in new code:

- never `select("*")` from those three tables; name the columns, and only ones that file grants;
- read your own profile with `my_profile()`, another person's with `profile_card()`;
- read facilities and organizations with their contact details through `visible_facilities()` and `visible_organizations()`.

## Notification links

The 19 addresses in `supabase/functions/notify-dispatch/handlers.ts` are also opened by phones with the current app. Don't change them on the server. The new app maps each one to its new page.
