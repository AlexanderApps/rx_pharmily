export interface Comment {
  id: string;
  authorId: string;
  name: string;
  color: string | null;
  imageUrl: string | null;
  text: string;
  createdAt: string;
}

export interface CommentRow {
  id: string;
  author_id: string;
  text: string;
  created_at: string;
  author: { full_name: string; avatar_color: string | null; avatar_url: string | null } | null;
}

export const COMMENT_COLUMNS =
  "id, author_id, text, created_at, author:profiles!author_id(full_name, avatar_color, avatar_url)";

/** Only the last ones are loaded. The ad or post itself says how many there are. */
export const MOST_COMMENTS = 50;
export const LONGEST_COMMENT = 1000;

export const toComment = (row: CommentRow): Comment => ({
  id: row.id,
  authorId: row.author_id,
  name: row.author?.full_name ?? "Person not available",
  color: row.author?.avatar_color ?? null,
  imageUrl: row.author?.avatar_url ?? null,
  text: row.text.trim(),
  createdAt: row.created_at,
});
