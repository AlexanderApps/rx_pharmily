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

## The local test database

A whole Supabase on your own computer, with made-up people and records. Nothing in it reaches the live one.

**Once**

1. Install Docker Desktop and start it.
2. Copy `supabase/functions/.env.example` to `supabase/functions/.env`.
3. `npm run db:start`. The first time takes a while, because it downloads everything.
4. Make a file `.env.development.local` in this folder with the two lines below. `npm run web` and `npm run android` then use the local database. Builds never read it, so they go on using the live one.

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH
```

These are the same on every computer. `supabase status` shows them too, as "Project URL" and "Publishable". Restart `npm run web` after making, changing or renaming the file. The console then says which database is in use. To develop with the live one, rename the file.

**Every day**

| What | How |
| --- | --- |
| Start and stop | `npm run db:start`, `npm run db:stop`. Your changes stay |
| Start over with the made-up records | `npm run db:reset` |
| Look into the tables | http://127.0.0.1:54323 |
| Read the emails it "sent", such as a password code | http://127.0.0.1:54324 |
| Try a new migration | `npm run db:reset`, and only then `supabase db push` |
| Use it on a phone with a cable | `npm run db:phone` after plugging in |

Everyone's password is `rxpharmily`:

| Email | Who |
| --- | --- |
| `superadmin@example.com`, `admin@example.com` | They run RxPharmily |
| `buyer@example.com` | Owns Ridgeview Pharmacy: requests, a donation claim, a job |
| `supplier@example.com` | Owns Harbour Chemists: a quote, a donation, ads |
| `staff@example.com` | Works at Ridgeview Pharmacy. The phone number still has to be confirmed |
| `jobseeker@example.com` | A pharmacist without a facility |
| `new@example.com` | Not verified |

The records are in `supabase/seed.sql`. **Never run `supabase db reset --linked`**: it empties the live database.

## Wiping the live database

`supabase/pending/wipe_test_data.sql` removes the test data before others come in. The steps are at the top of the file. It first only shows what would go, and it can't be undone after that, so make the backup.

## The release, step by step

The version is 2.0.0, one above the previous app's 1.1.0. Raise `version` in `app.json` for every release after it.

**1. Get everything ready**

- [ ] `npx supabase db push --dry-run`, then `npx supabase db push`. The dry run afterwards lists nothing.
- [ ] In Supabase, under Authentication, Emails, the "Reset password" template contains `{{ .Token }}`. The app asks for a code, not a link.
- [ ] `npx supabase secrets list` shows `VERIFICATION_PROVIDER` and `PRELUDE_API_TOKEN`.
- [ ] The [brackets] in `src/features/legal/texts.ts` (Terms and Privacy Policy) are filled in.
- [ ] The real mobile money number is in `supabase/pending/ad_payment_number.sql`, and that file has been run.
- [ ] The test data is gone from the live database. See "Wiping the live database".
- [ ] `npx eas env:list --environment preview` and `--environment production` both show `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. A cloud build doesn't get `.env`.

**2. Try the real app on a phone**

- [ ] `npx eas build -p android --profile preview`, and install it over the previous app.
- [ ] You are still signed in, and light or dark is as you left it.
- [ ] A tapped notification opens its record, with the app open and closed.
- [ ] A phone code arrives by SMS. A photo goes through in RxChat. A quote opens as a PDF.
- [ ] It says so when there is no connection, and goes on when it is back.

**3. Release**

- [ ] The web version: `npx expo export -p web` writes it to `dist`. The host has to send every address it doesn't know to `/+not-found.html`, or old links and web notifications end in an error.
- [ ] The phone version: `npx eas build -p android --profile production`.
- [ ] Once people can get both: Admin, App settings, "Oldest version that still works", `2.0.0`. It shuts the previous app out, so this comes last.

**4. Afterwards**

- [ ] `supabase/pending/lock_private_columns.sql`, when everyone has the new app. It hides private emails and phone numbers in the database too.
