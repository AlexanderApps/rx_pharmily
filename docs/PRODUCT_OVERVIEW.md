# Product Overview

RxPharmily is a pharmaceutical professional networking and business interaction platform supporting B2B, B2C and professional networking.

> **Sources and confidence.** The high-level framing comes from the project brief given in the Claude Code session. No written product brief exists in the repository. Everything below was read from routes, types, migrations (with their explanatory comments), stores and edge functions. The B2B / B2C / networking grouping of individual features is an initial assignment, not a confirmed product decision. Items marked **[Needs investigation]** are unverified or inferred.

## Who it is for

Pharmacy and healthcare professionals and the facilities and organizations they belong to, plus signed-in users who are not (yet) verified professionals. Verification is by KYC (government ID, pharmacist licence, business registration, facility permit). Unverified users get a reduced app; see [USER_ROLES.md](USER_ROLES.md).

Entities in the system:

- **Users** (profession: Pharmacist, Technician, MCA, Other; title; licence number; gender; region; location).
- **Facilities** (retail pharmacy, hospital, wholesale distributor, diagnostic lab, clinic, other). Members are `Owner` or `Member`. Facilities have delivery options (pickup, home delivery, courier, same-day), insurance information, price templates and ratings.
- **Organizations** (pharmacy chain, healthcare group, distributor network, other). Members are `Admin` or `Member`. Organizations have group chat.
- Users, facilities and organizations can each be KYC-verified, rated (1–5 with comment), moderated (banned or suspended) and have a public profile with per-field visibility settings.

## B2B: business interaction between facilities and professionals

| Feature | What the code shows |
|---|---|
| **RxRFQ** (`/rfqs`) | A facility posts a request for quotation (coded `RFQ-xxxx`) with line items from the product catalog, a deadline, incoterms, currency and category. **Visibility** is all or restricted by rules (region, facility type, specific facility). Vendors respond with priced items, shelf life and additional costs (delivery, insurance, handling, tax, other). The requester reviews responses and awards one. Status flow: draft, published, closed, awarded, cancelled, expired. Response status: draft, submitted, under review, accepted, rejected. PDF export. |
| **MediScope** (`/mediscope`) | A marketplace request for medicines. Vendors respond with full or partial availability. Statuses: draft, published, fulfilled, closed, cancelled, expired. Default deadline length is an admin setting. |
| **Donations** (`/donations`) | Facilities list items for donation (with quantity, unit of measure, custom products allowed). Others claim items, and the donor approves or rejects. Visibility rules apply. Listing statuses: opened, hidden, closed. |
| **RxJobs** (`/jobs`) | Job listings (locum shift, full-time, part-time, MSL/industrial, hospital specialist; immediate or standard urgency; categories). Applicants apply with reusable **cover letter templates**. Application status: submitted, reviewing, shortlisted, rejected, hired. |
| **RxAds** (`/ads`) | Paid advertising (medication, medical device, service, equipment, other) with image or video media, reactions (like/dislike) and comments. Admin moderation lifecycle: pending, approved, rejected, suspended, banned. Payment records exist (unpaid, paid, refunded; admin payments screen). |
| **Formulary** (`/formulary`) | The shared product catalog. Users submit formulary requests (pending, accepted, rejected). Admins review and can merge duplicates. **[Needs investigation]**: exact product intent. |
| **Price templates and Price Checker** (`/profile/price-templates`, `/utilities/price-checker`) | Facilities upload price lists (product, rate, unit). The price checker lets a member select their facility's lists and search an item to compare prices across lists. Read-only utility with its own feature grant. |
| **Bookmarks** (`/bookmarks`) | Save RFQs, MediScope requests, donations and jobs. |

## B2C: public-facing and personal-use features

These are granted to every signed-in user (the `public` role), according to the permission seed migrations. **[Needs investigation]**: whether "B2C" is the right product label for each.

| Feature | What the code shows |
|---|---|
| **RxHelp** (`/help`) | *Ask Your Pharmacist* (question categories: drug interaction, dosage and administration, side effects, overdose/emergency, general; status pending, answered, closed). *Consult* requests for facility setup, procurement trends, career pivoting, regulatory advice (chat, call or in-person; pending, accepted, completed, cancelled). Also FAQ, user guide, EULA, privacy policy, information terms, and a report form (bug, user, content, other). |
| **RxVitals** (`/vitals`) | A personal, at-home record of vital signs: blood pressure, blood glucose (with fasting/random/post-meal context), heart rate, temperature, weight, oxygen saturation. By design it never interprets readings (no normal/high/low, no alerts). Readings can be exported as a PDF to share with a medical professional. |
| **RxLink** (`/rxlink`) | A medication search service. A user submits a request with a comment and prescription or medication images (stored in a private bucket). Admins acknowledge, respond in a message thread, reject with a reason, or resolve. Either side can close. Statuses: pending, acknowledged, responded, rejected, resolved. |

## Professional networking

| Feature | What the code shows |
|---|---|
| **Community / Posts** (`/posts`) | Text, poll and news posts with images or video, likes, comments (moderated) and poll votes. Posting is restricted to verified users. |
| **RxChat** (`/chat`) | 1:1 chat, facility group chat and organization group chat. Messages support text, image and video, and can link a snapshot of an RFQ, MediScope request, donation or job. Statuses: sending, sent, delivered, read, failed. Soft delete. |
| **Profiles** (`/profile`) | User, facility and organization profiles; create or find a facility or organization; membership requests; KYC; phone verification (SMS via an edge function, with admin approval); profile-update requests for locked fields; ownership transfer requests. |
| **Home feed** | A ranked "for you" feed mixing posts, ads, MediScope, donations, jobs and RFQs, with shortcuts to features. Users without the `home_feed` feature see a minimal shortcut screen. |
| **Notifications** | In-app (realtime), push (mobile) and web push, with per-category on/off settings (about 28 categories across RFQ, donations, MediScope, jobs, ads, RxHelp, RxLink and more). Delivery is driven by the `notify-dispatch` and `send-push` edge functions. |
| **Global search / command palette** (web) | Cmd/Ctrl+K opens a search that navigates and creates, filtered by permission. |

## Platform administration (`/admin`)

Moderation of ads, posts and content (RFQs, responses, MediScope, jobs, applications, donations); account moderation (ban, suspend, revoke verification); reports; KYC review; facility and organization creation requests; profile-update merge; ownership-transfer requests; RxLink requests; formulary requests and merge; products; reference data (regions, facility types, currencies, incoterms and similar lookups); payments; FAQ management; app settings (show user title in brackets, MediScope default deadline days, show ratings); role management, role permissions, permission overrides.

## Cross-cutting rules visible in the code

- Marketplace features require KYC verification. Unverified users with a pending or rejected KYC still see the full navigation so they can pursue verification.
- Access is controlled by roles, features and permissions (see [USER_ROLES.md](USER_ROLES.md)), enforced in the UI and by RLS.
- Users must accept terms (`accept-terms`). Banned or suspended accounts are redirected to `account-restricted`.
- Several distinct "request, review, approve/reject" workflows share a pattern: KYC, facility/organization creation and membership, profile updates, ownership transfer, formulary, RxLink, ads.

## Open questions

- Target markets, languages and the regulatory context. **[Needs investigation]**
- Monetisation beyond the payment records tied to ads. **[Needs investigation]**
- Product roadmap beyond the redesign. **[Needs investigation]**
- Whether public (unverified) users are an intended end-consumer audience, or a staging state before verification. **[Needs investigation]**
