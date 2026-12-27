// Named as in the database.

export type ReportType = "bug" | "user" | "content" | "other";
export type ReportStatus = "submitted" | "in_review" | "resolved" | "dismissed";

export type ConsultCategory = "New Facility Setup" | "Procurement Trends" | "Career Pivoting" | "Regulatory Advice" | "Other";
export type ConsultFormat = "chat" | "call" | "in_person";
export type ConsultStatus = "pending" | "accepted" | "completed" | "cancelled";

export type PharmacistQuestionCategory = "Drug Interaction" | "Dosage & Administration" | "Side Effects" | "Overdose / Emergency" | "General";
export type PharmacistQuestionStatus = "pending" | "answered" | "closed";
