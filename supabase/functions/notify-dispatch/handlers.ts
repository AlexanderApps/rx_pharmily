// deno-lint-ignore-file no-explicit-any
import { supabaseAdmin, insertNotification, insertBroadcastNotification, notifyAdmins } from "./helpers.ts";
import type { WebhookPayload } from "./types.ts";
import { whoToTell } from "./who-to-tell.ts";

// ============================================================================
// RxRFQ — broadcast on publish, single-recipient on response.
// ============================================================================

async function handleRxrfqs(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  // Same transition check the client used: fire only the FIRST time
  // this RFQ goes live, not on every subsequent update that happens to
  // already be published (closing, extending a deadline, etc).
  if (record.status === "published" && old.status !== "published") {
    await insertBroadcastNotification(
      record.created_by,
      "rxrfq_new_entry",
      "New RxRFQ posted",
      `${record.code} — ${record.description || "a new request for quote"} was posted.`,
      { pathname: "/rfqs/rxrfq-market-details", params: { id: record.id } },
    );
  }
}

async function handleRxrfqResponses(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: rfq, error: rfqError } = await supabaseAdmin
    .from("rxrfqs")
    .select("id, code, created_by")
    .eq("id", record.rxrfq_id)
    .single();
  if (rfqError || !rfq) {
    console.error("[notify-dispatch] handleRxrfqResponses: RFQ lookup failed", rfqError);
    return;
  }

  const { data: vendor } = await supabaseAdmin
    .from("facilities")
    .select("name")
    .eq("id", record.vendor_facility_id)
    .single();

  await insertNotification(
    rfq.created_by,
    record.created_by,
    "rxrfq_response_received",
    "New response on your RxRFQ",
    `${vendor?.name ?? "A vendor"} responded to ${rfq.code}.`,
    { pathname: "/rfqs/rxrfq-details-screen", params: { id: rfq.id } },
  );
}

async function handleRxrfqAwardDecision(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  if (record.status !== "awarded" || old.status === "awarded") return;
  if (!record.awarded_vendor_id) return;

  // Despite the column name, awarded_vendor_id stores a
  // rxrfq_responses.id, not a facility id directly — confirmed against
  // the client-side awardRxRfqResponse implementation, which sets it to
  // the response's own id, not the vendor facility's.
  const { data: response, error: responseError } = await supabaseAdmin
    .from("rxrfq_responses")
    .select("id, created_by")
    .eq("id", record.awarded_vendor_id)
    .single();
  if (responseError || !response) {
    console.error("[notify-dispatch] handleRxrfqAwardDecision: response lookup failed", responseError);
    return;
  }

  await insertNotification(
    response.created_by,
    null,
    "rxrfq_award_decision",
    "Your quote was awarded",
    `Your response to ${record.code} was awarded.`,
    { pathname: "/rfqs/response-details", params: { id: response.id } },
  );
}

// ============================================================================
// Donations — broadcast immediately on creation (no draft/publish step).
// ============================================================================

async function handleDonations(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: facility } = await supabaseAdmin
    .from("facilities")
    .select("name")
    .eq("id", record.facility_id)
    .single();

  await insertBroadcastNotification(
    record.created_by,
    "donation_new_entry",
    "New donation posted",
    `${facility?.name ?? "A facility"} posted a new donation (${record.code}).`,
    { pathname: "/donations/donation-market-details", params: { id: record.id } },
  );
}

async function handleDonationResponses(payload: WebhookPayload) {
  const record = payload.record!;

  const { data: donation, error: donationError } = await supabaseAdmin
    .from("donations")
    .select("id, code, created_by")
    .eq("id", record.donation_id)
    .single();
  if (donationError || !donation) {
    console.error("[notify-dispatch] handleDonationResponses: donation lookup failed", donationError);
    return;
  }

  if (payload.type === "INSERT") {
    const { data: responder } = await supabaseAdmin
      .from("facilities")
      .select("name")
      .eq("id", record.responder_facility_id)
      .single();

    await insertNotification(
      donation.created_by,
      record.created_by,
      "donation_claim_received",
      "New claim on your donation",
      `${responder?.name ?? "A facility"} claimed items from ${donation.code}.`,
      { pathname: "/donations/donation-details", params: { id: donation.id } },
    );
    return;
  }

  if (payload.type === "UPDATE") {
    const old = payload.old_record!;
    if (old.status !== "pending" || record.status === "pending") return;

    await insertNotification(
      record.created_by,
      null,
      "donation_claim_decision",
      record.status === "approved" ? "Your claim was approved" : "Your claim was declined",
      `Your claim on ${donation.code} was ${record.status === "approved" ? "approved" : "declined"}.`,
      { pathname: "/donations/donation-market-details", params: { id: donation.id } },
    );
  }
}

// ============================================================================
// MediScope — same broadcast-on-publish shape as RxRFQ.
// ============================================================================

async function handleMediscopeRequests(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  if (record.status === "published" && old.status !== "published") {
    const { data: facility } = await supabaseAdmin
      .from("facilities")
      .select("name")
      .eq("id", record.facility_id)
      .single();

    await insertBroadcastNotification(
      record.created_by,
      "mediscope_new_entry",
      "New MediScope request",
      `${facility?.name ?? "A facility"} is searching for ${record.product}.`,
      { pathname: "/mediscope/mediscope-market-details", params: { id: record.id } },
    );
  }
}

async function handleMediscopeResponses(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: request, error: requestError } = await supabaseAdmin
    .from("mediscope_requests")
    .select("id, product, created_by")
    .eq("id", record.request_id)
    .single();
  if (requestError || !request) {
    console.error("[notify-dispatch] handleMediscopeResponses: request lookup failed", requestError);
    return;
  }

  const { data: vendor } = await supabaseAdmin
    .from("facilities")
    .select("name")
    .eq("id", record.vendor_facility_id)
    .single();

  await insertNotification(
    request.created_by,
    record.created_by,
    "mediscope_response_received",
    "New response on your MediScope request",
    `${vendor?.name ?? "A vendor"} responded to your search for ${request.product}.`,
    { pathname: "/mediscope/mediscope-details", params: { id: request.id } },
  );
}

// ============================================================================
// Jobs — broadcast immediately on posting (no draft step, same as
// donations), single recipient on both a new application and any
// status change to an existing one.
// ============================================================================

async function handleJobs(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  // company_name is only filled in for an employer that isn't registered here.
  // The others are found through the facility or organization the job is for.
  let company: string | null = record.company_name;
  const [table, employerId] = record.facility_id
    ? ["facilities", record.facility_id]
    : ["organizations", record.organization_id];
  if (!company && employerId) {
    const { data: employer } = await supabaseAdmin
      .from(table)
      .select("name")
      .eq("id", employerId)
      .single();
    company = employer?.name ?? null;
  }

  await insertBroadcastNotification(
    record.posted_by,
    "jobs_new_entry",
    "New job posted",
    `${company ?? "An employer"} posted "${record.title}".`,
    { pathname: "/jobs/job-market-details", params: { id: record.id } },
  );
}

async function handleJobApplications(payload: WebhookPayload) {
  const record = payload.record!;

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, title, posted_by")
    .eq("id", record.job_id)
    .single();
  if (jobError || !job) {
    console.error("[notify-dispatch] handleJobApplications: job lookup failed", jobError);
    return;
  }

  if (payload.type === "INSERT") {
    const { data: applicant } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", record.applicant_id)
      .single();

    await insertNotification(
      job.posted_by,
      record.applicant_id,
      "jobs_application_received",
      "New applicant",
      `${applicant?.full_name ?? "Someone"} applied to "${job.title}".`,
      { pathname: "/jobs/job-details", params: { id: job.id } },
    );
    return;
  }

  if (payload.type === "UPDATE") {
    const old = payload.old_record!;
    // Fires on every status change, not just the first one away from
    // "submitted" — each stage (reviewing, shortlisted, hired, rejected)
    // is its own meaningful update to the applicant, unlike a one-time
    // "published" event. Matches the client-side version's behavior
    // exactly (it never had a transition guard either).
    if (record.status === old.status) return;

    await insertNotification(
      record.applicant_id,
      null,
      "jobs_application_status",
      "Your application status changed",
      `Your application for "${job.title}" is now "${record.status}".`,
      { pathname: "/jobs/job-market-details", params: { id: job.id } },
    );
  }
}

// ============================================================================
// Ads — single recipient on the moderation decision and on new comments.
// Only pending→approved and pending→rejected notify — matches the
// client-side version exactly, which never wired suspend/ban to this
// category either.
// ============================================================================

async function handleAds(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  if (old.status !== "pending") return;
  if (record.status !== "approved" && record.status !== "rejected") return;

  await insertNotification(
    record.advertiser_id,
    record.reviewed_by ?? null,
    "ads_status_decision",
    record.status === "approved" ? "Your ad was approved" : "Your ad was rejected",
    record.status === "approved"
      ? `"${record.title}" is now live.`
      : `"${record.title}" was rejected${record.status_reason ? `: ${record.status_reason}` : "."}`,
    { pathname: "/ads/ad-details", params: { id: record.id } },
  );
}

async function handleAdComments(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: ad, error: adError } = await supabaseAdmin
    .from("ads")
    .select("id, title, advertiser_id")
    .eq("id", record.ad_id)
    .single();
  if (adError || !ad) {
    console.error("[notify-dispatch] handleAdComments: ad lookup failed", adError);
    return;
  }

  const { data: author } = await supabaseAdmin
    .from("profiles")
    .select("full_name")
    .eq("id", record.author_id)
    .single();

  await insertNotification(
    ad.advertiser_id,
    record.author_id,
    "ads_new_comment",
    "New comment on your ad",
    `${author?.full_name ?? "Someone"} commented on "${ad.title}".`,
    { pathname: "/ads/ad-details", params: { id: ad.id } },
  );
}

// ============================================================================
// Posts — single recipient, whoever wrote the post. insertNotification skips
// someone commenting on their own. Needs supabase/pending/authors_hear_about_comments.sql,
// which adds the category and the trigger.
// ============================================================================

async function handlePostComments(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: post, error: postError } = await supabaseAdmin
    .from("posts")
    .select("id, author_id")
    .eq("id", record.post_id)
    .single();
  if (postError || !post) {
    console.error("[notify-dispatch] handlePostComments: post lookup failed", postError);
    return;
  }

  const { data: author } = await supabaseAdmin
    .from("profiles")
    .select("full_name")
    .eq("id", record.author_id)
    .single();

  await insertNotification(
    post.author_id,
    record.author_id,
    "posts_new_comment",
    "New comment on your post",
    `${author?.full_name ?? "Someone"} commented on your post.`,
    { pathname: "/posts/post-details", params: { id: post.id } },
  );
}

// ============================================================================
// Chat — everyone else who can read the conversation, which for a facility or
// organization is all of its members. Needs
// supabase/pending/people_hear_about_chat_messages.sql, which adds the trigger.
// Unlike the others this one asks for the settings itself, because a phone rings
// for every row. A new one takes the place of the last one about the same
// conversation, so the list doesn't fill up with a single chat.
// ============================================================================

const READING_TIME_MS = 3000;

async function handleMessages(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const message = payload.record!;
  const chatId = message.conversation_id;

  // Someone with the chat open marks it read as it arrives.
  await new Promise((resolve) => setTimeout(resolve, READING_TIME_MS));

  const { data: chat, error: chatError } = await supabaseAdmin
    .from("conversations")
    .select("facility_id, organization_id, facility:facilities!facility_id(name), organization:organizations!organization_id(name)")
    .eq("id", chatId)
    .single();
  if (chatError || !chat) {
    console.error("[notify-dispatch] handleMessages: chat lookup failed", chatError);
    return;
  }

  const [participants, colleagues, members] = await Promise.all([
    supabaseAdmin.from("conversation_participants").select("user_id, last_read_at").eq("conversation_id", chatId),
    chat.facility_id
      ? supabaseAdmin.from("facility_memberships").select("user_id").eq("facility_id", chat.facility_id)
      : { data: [], error: null },
    chat.organization_id
      ? supabaseAdmin.from("organization_memberships").select("user_id").eq("organization_id", chat.organization_id)
      : { data: [], error: null },
  ]);
  const failed = participants.error ?? colleagues.error ?? members.error;
  if (failed) {
    console.error("[notify-dispatch] handleMessages: reader lookup failed", failed);
    return;
  }
  const readerIds = [participants, colleagues, members].flatMap(({ data }) => (data ?? []).map((row: any) => row.user_id as string));

  const [people, settings, waiting] = await Promise.all([
    // The accounts that ERP systems use aren't people.
    supabaseAdmin.from("profiles").select("id, full_name").in("id", [...new Set(readerIds), message.sender_id]).eq("is_connector", false),
    supabaseAdmin.from("notification_settings").select("user_id").eq("category", "chat_new_message").eq("enabled", false).in("user_id", readerIds),
    supabaseAdmin
      .from("notifications")
      .select("user_id, created_at")
      .eq("category", "chat_new_message")
      .eq("read", false)
      .eq("link_params->>id", chatId)
      .in("user_id", readerIds),
  ]);
  const missing = people.error ?? settings.error ?? waiting.error;
  if (missing) {
    console.error("[notify-dispatch] handleMessages: people lookup failed", missing);
    return;
  }

  const names = new Map((people.data ?? []).map((row: any) => [row.id as string, row.full_name as string]));
  const recipients = whoToTell({
    senderId: message.sender_id,
    sentAt: message.created_at,
    readerIds: readerIds.filter((id) => names.has(id)),
    lastRead: (participants.data ?? []) as any[],
    waiting: (waiting.data ?? []) as any[],
    offIds: (settings.data ?? []).map((row: any) => row.user_id as string),
  });
  if (!recipients.length) return;

  const { error: clearError } = await supabaseAdmin
    .from("notifications")
    .delete()
    .eq("category", "chat_new_message")
    .eq("link_params->>id", chatId)
    .in("user_id", recipients);
  if (clearError) console.error("[notify-dispatch] handleMessages: clearing the last ones failed", clearError);

  const team = (chat as any).facility?.name ?? (chat as any).organization?.name;
  const sender = names.get(message.sender_id) ?? "Someone";
  await Promise.all(
    recipients.map((id) =>
      insertNotification(
        id,
        message.sender_id,
        "chat_new_message",
        team ? `${sender}, ${team}` : sender,
        messageWords(message),
        { pathname: "/chat/thread", params: { id: chatId } },
      ),
    ),
  );
}

const LONGEST_WORDS = 140;

function messageWords(message: Record<string, any>): string {
  const text = (message.text ?? "").trim();
  if (text) return text.length > LONGEST_WORDS ? `${text.slice(0, LONGEST_WORDS - 1)}…` : text;
  if (message.linked_entity_title) return `Sent you "${message.linked_entity_title}".`;
  return message.media_type === "video" ? "Sent a video." : "Sent a photo.";
}

// ============================================================================
// RxHelp — consult and pharmacist-question responses, both single
// recipient via a parent-table lookup. Neither response table tracks
// who responded beyond a name string (consultant_name/pharmacist_name),
// since only admins can respond at all — matches the client-side
// version, which used the same name fields rather than a user id.
// ============================================================================

async function handleConsultResponses(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: request, error: requestError } = await supabaseAdmin
    .from("consult_requests")
    .select("id, code, subject, created_by")
    .eq("id", record.request_id)
    .single();
  if (requestError || !request) {
    console.error("[notify-dispatch] handleConsultResponses: request lookup failed", requestError);
    return;
  }

  // They wrote back. Whoever answered before goes on with it, and until then it is for every
  // admin. "sender_id" comes with 20261230000300_people_and_admins_write_back.sql, and is
  // empty for what an admin wrote before that.
  if (record.sender_id && record.sender_id === request.created_by) {
    const { data: earlier, error: earlierError } = await supabaseAdmin
      .from("consult_responses")
      .select("sender_id")
      .eq("request_id", request.id)
      .neq("sender_id", request.created_by);
    if (earlierError) console.error("[notify-dispatch] handleConsultResponses: earlier answers lookup failed", earlierError);
    const answeredBy = [...new Set((earlier ?? []).map((row: any) => row.sender_id as string))];
    const title = "New message about advice";
    const body = `There is a new message about request ${request.code}.`;
    const link = { pathname: "/help/consult-details", params: { id: request.id, for: "admin" } };
    if (!answeredBy.length) {
      await notifyAdmins(record.sender_id, "help_new_entry", title, body, link);
      return;
    }
    for (const adminId of answeredBy) {
      await insertNotification(adminId, record.sender_id, "help_new_entry", title, body, link);
    }
    return;
  }

  await insertNotification(
    request.created_by,
    null,
    "consult_response_received",
    "Consultant replied",
    `${record.consultant_name} replied to your request: "${request.subject}".`,
    { pathname: "/help/consult-details", params: { id: request.id } },
  );
}

async function handlePharmacistAnswers(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: question, error: questionError } = await supabaseAdmin
    .from("pharmacist_questions")
    .select("id, medication_name, created_by")
    .eq("id", record.question_id)
    .single();
  if (questionError || !question) {
    console.error("[notify-dispatch] handlePharmacistAnswers: question lookup failed", questionError);
    return;
  }

  await insertNotification(
    question.created_by,
    null,
    "pharmacist_response_received",
    "Your question was answered",
    `${record.pharmacist_name} answered your question${question.medication_name ? ` about ${question.medication_name}` : ""}.`,
    { pathname: "/help/question-details", params: { id: question.id } },
  );
}

// ============================================================================
// RxHelp — something an admin has to answer or look into. Needs
// 20261230000100_admins_hear_about_help.sql, which adds the kind and the triggers.
// Only what it is about is told, because a phone shows it on a locked screen.
// "for" sends the new app to the admin's page. The previous one ignores it, and its
// own pages let an admin answer.
// ============================================================================

const QUESTION_ABOUT: Record<string, string> = {
  "Drug Interaction": "mixing medicines",
  "Dosage & Administration": "how to take a medicine",
  "Side Effects": "side effects",
};

async function handlePharmacistQuestions(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;
  await notifyAdmins(
    record.created_by,
    "help_new_entry",
    "New question for a pharmacist",
    `Someone asked about ${QUESTION_ABOUT[record.category] ?? "something else"}, and waits for an answer.`,
    { pathname: "/help/question-details", params: { id: record.id, for: "admin" } },
  );
}

async function handleConsultRequests(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;
  await notifyAdmins(
    record.created_by,
    "help_new_entry",
    "New request for advice",
    `${record.code} waits for an answer.`,
    { pathname: "/help/consult-details", params: { id: record.id, for: "admin" } },
  );
}

async function handleReportTickets(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;
  const about: Record<string, string> = { bug: "a problem in the app", user: "a person", content: "a post" };
  await notifyAdmins(
    record.created_by,
    "help_new_entry",
    "New report",
    `Someone reported ${about[record.type] ?? "something"}.`,
    { pathname: "/admin/reports", params: { id: record.id } },
  );
}

async function handleRxlinkRequests(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  await insertBroadcastNotification(
    record.created_by,
    "rxlink_new_entry",
    "New RxLink request",
    `A new medication search request (${record.code}) needs a response.`,
    { pathname: "/admin/rxlink-requests", params: { id: record.id } },
    { adminOnly: true },
  );
}

async function handleRxlinkResponses(payload: WebhookPayload) {
  if (payload.type !== "INSERT") return;
  const record = payload.record!;

  const { data: request, error: requestError } = await supabaseAdmin
    .from("rxlink_requests")
    .select("id, code, created_by")
    .eq("id", record.request_id)
    .single();
  if (requestError || !request) {
    console.error("[notify-dispatch] handleRxlinkResponses: request lookup failed", requestError);
    return;
  }

  // They wrote again. Whoever answered before goes on with it, and until then it is for every
  // admin who asked to hear about new requests.
  if (record.sender_id === request.created_by) {
    const { data: earlier, error: earlierError } = await supabaseAdmin
      .from("rxlink_responses")
      .select("sender_id")
      .eq("request_id", request.id)
      .neq("sender_id", request.created_by);
    if (earlierError) console.error("[notify-dispatch] handleRxlinkResponses: earlier answers lookup failed", earlierError);
    const answeredBy = [...new Set((earlier ?? []).map((row: any) => row.sender_id as string))];
    const title = "New message on an RxLink request";
    const body = `There is a new message about request ${request.code}.`;
    const link = { pathname: "/admin/rxlink-requests", params: { id: request.id } };
    if (!answeredBy.length) {
      await insertBroadcastNotification(record.sender_id, "rxlink_new_entry", title, body, link, { adminOnly: true });
      return;
    }
    for (const adminId of answeredBy) {
      await insertNotification(adminId, record.sender_id, "rxlink_new_entry", title, body, link);
    }
    return;
  }

  await insertNotification(
    request.created_by,
    record.sender_id,
    "rxlink_response_received",
    "New response on your RxLink request",
    `An admin responded to your request ${request.code}.`,
    { pathname: "/rxlink/request-details", params: { id: request.id } },
  );
}

// ============================================================================
// Formulary requests — single recipient, decision on an existing row.
// ============================================================================

async function handleFormularyRequests(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  // Only a genuine decision — pending moving to something else — not
  // every incidental field update a request row might go through.
  if (old.status !== "pending" || record.status === "pending") return;

  const decisionText =
    record.status === "merged"
      ? `"${record.product_name}" is now available in the product catalog.`
      : record.status === "approved"
        ? `"${record.product_name}" was approved and is awaiting catalog cleanup.`
        : `"${record.product_name}" was not approved${record.review_comment ? `: ${record.review_comment}` : "."}`;

  await insertNotification(
    record.created_by,
    record.reviewed_by ?? null,
    "formulary_request_decision",
    record.status === "approved" || record.status === "merged"
      ? "Formulary request approved"
      : "Formulary request declined",
    decisionText,
    { pathname: "/formulary" },
  );
}

// ============================================================================
// Facility membership requests — single recipient both ways: the
// facility's admin on a new request, the requester on the decision.
// ============================================================================

async function handleFacilityMembershipRequests(payload: WebhookPayload) {
  const record = payload.record!;

  if (payload.type === "INSERT") {
    const { data: facility } = await supabaseAdmin
      .from("facilities")
      .select("id, name, admin_user_id")
      .eq("id", record.facility_id)
      .single();
    if (!facility) return;

    const { data: requester } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", record.requested_by)
      .single();

    await insertNotification(
      facility.admin_user_id,
      record.requested_by,
      "facility_membership_request_received",
      "New membership request",
      `${requester?.full_name ?? "Someone"} wants to join ${facility.name}.`,
      { pathname: "/profile/facility-profile", params: { id: facility.id } },
    );
    return;
  }

  if (payload.type === "UPDATE") {
    const old = payload.old_record!;
    if (old.status !== "pending" || record.status === "pending") return;

    const { data: facility } = await supabaseAdmin
      .from("facilities")
      .select("id, name, admin_user_id")
      .eq("id", record.facility_id)
      .single();

    await insertNotification(
      record.requested_by,
      facility?.admin_user_id ?? null,
      "facility_membership_decision",
      record.status === "approved" ? "Membership request approved" : "Membership request declined",
      record.status === "approved"
        ? `You're now a member of ${facility?.name ?? "the facility"}.`
        : `Your request to join ${facility?.name ?? "the facility"} was not approved${record.review_comment ? `: ${record.review_comment}` : "."}`,
      { pathname: "/profile/facility-profile", params: { id: record.facility_id } },
    );
  }
}

// Organization membership requests — the same, for an organization.
async function handleOrganizationMembershipRequests(payload: WebhookPayload) {
  const record = payload.record!;
  const isNew = payload.type === "INSERT";
  if (!isNew && (payload.type !== "UPDATE" || payload.old_record!.status !== "pending" || record.status === "pending")) {
    return;
  }

  const { data: org } = await supabaseAdmin
    .from("organizations")
    .select("id, name, admin_user_id")
    .eq("id", record.organization_id)
    .single();
  if (!org) return;
  const link = { pathname: "/profile/organization-profile", params: { id: org.id } };

  if (isNew) {
    const { data: requester } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", record.requested_by)
      .single();
    await insertNotification(
      org.admin_user_id,
      record.requested_by,
      "facility_membership_request_received",
      "New membership request",
      `${requester?.full_name ?? "Someone"} wants to join ${org.name}.`,
      link,
    );
    return;
  }

  const isApproved = record.status === "approved";
  await insertNotification(
    record.requested_by,
    record.reviewed_by ?? null,
    "facility_membership_decision",
    isApproved ? "Membership request approved" : "Membership request declined",
    isApproved
      ? `You're now a member of ${org.name}.`
      : `Your request to join ${org.name} was not approved${record.review_comment ? `: ${record.review_comment}` : "."}`,
    link,
  );
}

// ============================================================================
// Facility/organization creation decisions — single recipient, decision
// on an existing row. Both tables share the same shape (requested_by,
// status: pending/approved/rejected), so these two handlers are nearly
// identical — kept separate rather than merged into one parameterized
// function, since the two tables' resulting-entity columns differ
// (resulting_facility_id vs whatever the organization table's
// equivalent is) and a shared handler would need to branch on that
// anyway.
// ============================================================================

async function handleFacilityCreationRequests(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  if (old.status !== "pending" || record.status === "pending") return;

  await insertNotification(
    record.requested_by,
    record.reviewed_by ?? null,
    "facility_creation_decision",
    record.status === "approved" ? "Facility approved" : "Facility request declined",
    record.status === "approved"
      ? `"${record.name}" has been created. Submit KYC documents to get it verified.`
      : `"${record.name}" was not approved${record.review_comment ? `: ${record.review_comment}` : "."}`,
    record.status === "approved" && record.resulting_facility_id
      ? { pathname: "/profile/facility-profile", params: { id: record.resulting_facility_id } }
      : { pathname: "/profile" },
  );
}

async function handleOrganizationCreationRequests(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  if (old.status !== "pending" || record.status === "pending") return;

  await insertNotification(
    record.requested_by,
    record.reviewed_by ?? null,
    "organization_creation_decision",
    record.status === "approved" ? "Organization approved" : "Organization request declined",
    record.status === "approved"
      ? `"${record.name}" has been created. Submit KYC documents to get it verified.`
      : `"${record.name}" was not approved${record.review_comment ? `: ${record.review_comment}` : "."}`,
    record.status === "approved" && record.resulting_organization_id
      ? { pathname: "/profile/organization-profile", params: { id: record.resulting_organization_id } }
      : { pathname: "/profile" },
  );
}

// ============================================================================
// Facility-to-organization link requests — single recipient both ways:
// the target organization's admin on a new request, the requesting
// facility's owner on the decision (they're the one who submitted it,
// not the org admin who decides it).
// ============================================================================

async function handleFacilityOrganizationRequests(payload: WebhookPayload) {
  const record = payload.record!;

  if (payload.type === "INSERT") {
    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("id, name, admin_user_id")
      .eq("id", record.organization_id)
      .single();
    const { data: facility } = await supabaseAdmin
      .from("facilities")
      .select("name")
      .eq("id", record.facility_id)
      .single();
    if (!org) return;

    await insertNotification(
      org.admin_user_id,
      record.requested_by,
      "facility_organization_request_received",
      "New facility-to-organization request",
      `${facility?.name ?? "A facility"} wants to join ${org.name}.`,
      { pathname: "/profile/organization-profile", params: { id: org.id } },
    );
    return;
  }

  if (payload.type === "UPDATE") {
    const old = payload.old_record!;
    if (old.status !== "pending" || record.status === "pending") return;

    const { data: facility } = await supabaseAdmin
      .from("facilities")
      .select("name")
      .eq("id", record.facility_id)
      .single();
    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("name")
      .eq("id", record.organization_id)
      .single();

    await insertNotification(
      record.requested_by,
      record.reviewed_by ?? null,
      "facility_organization_decision",
      record.status === "approved" ? "Facility joined organization" : "Facility-to-organization request declined",
      record.status === "approved"
        ? `${facility?.name ?? "The facility"} now belongs to ${org?.name ?? "the organization"}.`
        : `${facility?.name ?? "The facility"}'s request to join ${org?.name ?? "the organization"} was not approved${record.review_comment ? `: ${record.review_comment}` : "."}`,
      { pathname: "/profile/facility-profile", params: { id: record.facility_id } },
    );
  }
}

// ============================================================================
// KYC decisions on a user's own profile — the recipient IS the row.
// ============================================================================

async function handleProfiles(payload: WebhookPayload) {
  if (payload.type !== "UPDATE") return;
  const record = payload.record!;
  const old = payload.old_record!;

  if (record.kyc_status === old.kyc_status) return;
  if (record.kyc_status !== "verified" && record.kyc_status !== "rejected") return;

  await insertNotification(
    record.id,
    record.kyc_reviewed_by ?? null,
    "kyc_decision",
    record.kyc_status === "verified" ? "You are verified" : "Verification needs attention",
    record.kyc_status === "verified"
      ? "Your submission has been verified."
      : `Your submission was not approved${record.kyc_rejection_reason ? `: ${record.kyc_rejection_reason}` : "."}`,
    { pathname: "/profile/user-profile" },
  );
}

// ============================================================================
// Router — dispatches by table name. See README.md for the full mapping
// of every remaining NotificationCategory to its trigger table/condition
// and how to add a handler for it following these same patterns.
// ============================================================================

export async function dispatch(payload: WebhookPayload): Promise<void> {
  switch (payload.table) {
    // Both watch the same table's UPDATE event for different, mutually
    // exclusive transitions (draft→published vs →awarded) — each
    // handler checks its own condition and no-ops if it doesn't match,
    // so calling both unconditionally here is safe and not wasteful.
    case "rxrfqs":
      await handleRxrfqs(payload);
      await handleRxrfqAwardDecision(payload);
      return;
    case "rxrfq_responses":
      return handleRxrfqResponses(payload);
    case "donations":
      return handleDonations(payload);
    case "donation_responses":
      return handleDonationResponses(payload);
    case "mediscope_requests":
      return handleMediscopeRequests(payload);
    case "mediscope_responses":
      return handleMediscopeResponses(payload);
    case "jobs":
      return handleJobs(payload);
    case "job_applications":
      return handleJobApplications(payload);
    case "ads":
      return handleAds(payload);
    case "ad_comments":
      return handleAdComments(payload);
    case "comments":
      return handlePostComments(payload);
    case "messages":
      return handleMessages(payload);
    case "consult_responses":
      return handleConsultResponses(payload);
    case "pharmacist_answers":
      return handlePharmacistAnswers(payload);
    case "rxlink_requests":
      return handleRxlinkRequests(payload);
    case "rxlink_responses":
      return handleRxlinkResponses(payload);
    case "pharmacist_questions":
      return handlePharmacistQuestions(payload);
    case "consult_requests":
      return handleConsultRequests(payload);
    case "report_tickets":
      return handleReportTickets(payload);
    case "formulary_requests":
      return handleFormularyRequests(payload);
    case "facility_membership_requests":
      return handleFacilityMembershipRequests(payload);
    case "organization_membership_requests":
      return handleOrganizationMembershipRequests(payload);
    case "facility_creation_requests":
      return handleFacilityCreationRequests(payload);
    case "organization_creation_requests":
      return handleOrganizationCreationRequests(payload);
    case "facility_organization_requests":
      return handleFacilityOrganizationRequests(payload);
    case "profiles":
      return handleProfiles(payload);
    default:
      console.warn(`[notify-dispatch] no handler registered for table "${payload.table}"`);
  }
}
