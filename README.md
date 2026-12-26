# RxPharmily (rebuild)

The new RxPharmily app for Android, iOS and the web. It shares its database with the current app, which lives on the `reddesign/ui-overhaul` branch.

## First time

1. Copy `.env` from the current app's folder into this one.
2. `npm install`

## Every day

| Command | What it does |
| --- | --- |
| `npm run web` | Opens the web app on port 8082, so the current app can run beside it on 8081 |
| `npm run android` | Builds and installs "RxPharmily Next" on a phone, beside the current app |
| `npm start` | Starts the server for a phone that already has it |
| `npm run check` | Type check, lint and tests. Run it before every commit |

`APP_VARIANT=release` builds the real app, with the package name people already have. `eas.json` sets it for preview and production builds.

## Before the release

- **Password reset** sends a code, not a link. In Supabase, under Authentication, Emails, the "Reset password" template has to contain `{{ .Token }}`.
- **Terms and Privacy Policy** (`src/features/legal/texts.ts`) still have parts in [brackets] to fill in.
