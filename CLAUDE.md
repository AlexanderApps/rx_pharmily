# CLAUDE.md

@AGENTS.md

RxPharmily is a pharmacy marketplace and professional network for Ghana. This branch rebuilds the app from scratch on the existing database. See [docs/PRODUCT_OVERVIEW.md](docs/PRODUCT_OVERVIEW.md) and [docs/USER_ROLES.md](docs/USER_ROLES.md) for what it does, and [docs/BACKEND_RULES.md](docs/BACKEND_RULES.md) before touching data.

## Layout of the code

- `src/app`: routes only. A route picks a frame and puts feature parts in it.
- `src/features/<name>`: `api.ts` (requests and query keys), `components`, `types`, `utils`.
- `src/shared/ui`: the parts every screen is built from. `src/shared/layout`: the frames and sizes. `src/shared/theme`: colours.
- `src/lib`: Supabase, errors, paging, uploads.
- A `.web.ts(x)` file replaces the plain one on the web. When you change one, check the other.

## Rules

- **Phones keep their current look.** The installed app always uses the phone layout. Large layouts are for the web from 768 px.
- **One bar on PC**, holding the title, page buttons, search, chat and alerts. One solid blue button per screen.
- **Colours by name**, from `src/shared/theme/colors.json`: `bg-card`, `text-quiet`, or `useTheme()` for icons. No colour codes in screens. A test checks that every pair is readable.
- **Only frames, tables and what opens over the page read the window size** (`useLayout`). A screen never decides its own width.
- **Every screen starts with a frame** from `src/shared/layout`: `Page`, `ListAndRecord`, `BrowseAndPanel`, `WorkTable` or `FormPage`. It is given a title, a way back and a list of actions, and puts them in the top bar on a PC and in the header, bottom bar or floating button on a phone. `/preview` (development only) shows them all with made-up data.
- **Pages for signed-in people live in `src/app/(app)`.** `SignedInGate` lets nobody through who is signed out, on a copy that is too old, suspended or hasn't agreed to the terms, so a page never checks that itself. It reads who is here with `useMe()`. A section goes inside a `FeatureGate`.
- **Notification addresses are mapped in `features/notifications/links.ts`.** The server sends the previous app's 21 addresses, and its test reads them from the server's code. A new kind of notification needs its page there.
- **A section with records follows `features/rxrfqs`:** `api.ts` holds every request and turns rows into plain records, a screen puts list and record in one frame, and `use-<record>.tsx` decides what this person can do. On a PC the section stays on `/<section>/record` (`dangerouslySingular` in the layout), so its list keeps its place.
- **A refused change gives no error.** The database just changes nothing, so ask for the changed row back and treat none as a refusal (`changeRow()` in `lib/change-rows.ts`, with `addRow()` and `replaceRows()` beside it).
- **A form follows `features/rxrfqs/form`.** `draft.ts` holds what is being written and says what is missing, as plain functions with tests. `useDraft` saves it, and `useUnsavedChangesGuard` asks before it is left. Ids are made here (`newId()`), so saving again after a lost connection never makes a second record. Everything is saved as a draft first, and publishing is the last step, because that is what alerts people.
- **A quote counts as sent once it has a `submitted_at`.** The previous app stores every quote with the status `draft`. Who won is on the request (`awarded_vendor_id` holds the id of the quote, not of the supplier), so ask `outcomeOf()`. Drafts of quotes stay on the device (`rxrfqs/quote/drafts-store.ts`), because a new row already alerts whoever asked.
- **MediScope follows the same pattern** (`features/mediscope`). A search without a closing time closes some days after it was made, a number an admin sets, so read `deadline`, never the column. A facility answers once and changes that answer. One made by the ERP connector can be closed here, but not rewritten.
- **Donations** (`features/donations`) show each item as a card of its own, and open the donation it is in. There is no draft: facilities are told when the row arrives, so items and limits follow at once with ids made here. Approving says yes first and then takes the amount off what is left, only if nobody changed that meanwhile. Items are switched off, never deleted, because claims point at them.
- **RxJobs** (`features/rxjobs`) belong to the person who posted them, not to their facility. Posting has no draft, because people looking for work are told when the row arrives. Applicants are told at every step, so `moveApplication` only moves someone on from where the screen showed them. On a PC the applicant who is picked shows beside the list; anywhere smaller each opens as a page.
- **RxAds** (`features/ads`) are paid outside the app, by mobile money with a reference. `saveAd` makes the payment row first and an admin marks it paid, so `shownStatus` splits the database's `pending` into "To pay" and "In review". Nothing ends an ad on its last day, so the date decides. A rejected ad is corrected and sent again on the same payment; nothing is refunded. The number to pay to is the `ad_payment` setting.
- **Community** (`features/posts`) has no admin step: a post is there for everyone as soon as it is sent. Likes and votes go through the database's own functions, show at once with `patchPost()` wherever the post is, and are then read again. On a PC `?new=` opens the dialog for a new post; a phone has `/community/new`.
- **Notifications** (`features/notifications`): every kind is in `kinds.ts`, with its section and icon. A new kind goes there and in `links.ts`.
- **Home** (`features/home`): `market.ts` puts the open records of every section in one list, newest first (`mergePages()`), without one's own. `waiting.ts` counts the answers that wait for this person, from each section's own "mine" list and under that section's query key, so a change there counts again. The sidebar shows the same numbers. A new section needs a line in `MARKET_SECTIONS` and `LOADS`.
- **RxChat** (`features/chat`): who a conversation is with is worked out in `toChat()`, because a facility's own staff see the name of whoever wrote to it. What is new goes by the last message and `last_read_at`, so it is right with and without the counting trigger in `supabase/pending/chats_arrive_live.sql`. A message shows at once from `outbox.ts` and keeps its id when it is sent again. `useLiveChats()` refreshes on new messages, with a slow look now and then in case the connection dropped. Another section sends a record with `sendInChat()` or `messageFacility()`: they put it in what is being written, and the person presses Send. A photo or video in a message is a place in private storage, so show it inside `ChatFile`, never by its `url`.
- **Photos, videos and comments** of ads and posts share `features/media` and `features/comments`. The tables keep no order, so rows are saved with ids that go up (`inOrder()`).
- **Bookmarks** (`features/bookmarks`) keep only a pointer and the words it was saved with, so the list asks each section for its records by id. One that comes back empty is shown as gone. On a PC the open one is the section's own record; a phone goes to the section.
- **History** (`features/history`) has no table. It reads each section's "mine" lists with no facilities in `Mine`, so it holds only what this person did, and `mergePages` puts them in one order. A new section needs a line in `SOURCES`.
- **Shared by sections with records:** `features/auth/mine.ts` (whose records count as mine), `features/audience` (who can see it), `shared/ui/list-head.tsx`, `shared/ui/check-list.tsx` and `shared/ui/extend-sheet.tsx`. An action that belongs to one kind of screen says so with `only`.
- **Ask with `confirm()`, tell with `toast`.** Never `Alert`. A failed toast stays until it is dealt with, so give it a "Try again".
- **Lists use `PagedListView`**, which brings loading, empty, failed and refreshing. Other screens use `StateView`, `ErrorView` and the skeletons.
- **Build from `src/shared/ui`.** `/parts` (development only) shows every part. A new part goes there first. A part's size differences are classes: the phone size first, then `web:md:` for large screens.
- **Status words** come from `src/shared/ui/status-words.ts`, never from the database's own names.
- A `Button` whose `onPress` returns a promise is busy until it finishes. Return the promise, so nothing is sent twice.
- **Loading data:** React Query. Requests go through `run()`, which throws an `AppError` whose message can be shown to people. Lists use `usePagedList`, 30 rows at a time. Every list handles loading, empty, failed and failed-to-load-more.
- **Zustand** is only for things that aren't on the server: the session, the theme, open panels.
- **Name the columns** in every `select`.
- `Alert` comes from `@/shared/utils/alert`. React Native's does nothing in a browser.
- No `any`.

## Working

- `npm run check` must pass before a commit.
- Commit in logical chunks. Never commit to `main`. Alexander pushes, and applies migrations himself.
- Never read or copy `.env`. Never create real records in the live database while testing.
- Say plainly what was and wasn't tested.
