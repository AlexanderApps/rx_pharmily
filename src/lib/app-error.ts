export type ErrorKind = "offline" | "signed-out" | "not-allowed" | "not-found" | "other";

const MESSAGES: Record<ErrorKind, string> = {
  offline: "You're offline. Check your connection and try again.",
  "signed-out": "You've been signed out. Sign in to continue.",
  "not-allowed": "You don't have access to this.",
  "not-found": "This isn't available any more.",
  other: "Something went wrong. Please try again.",
};

/** The one error the screens see. `message` can be shown to people as it is. */
export class AppError extends Error {
  readonly kind: ErrorKind;
  /** What the server said, for the console only. */
  readonly detail: string;

  constructor(kind: ErrorKind, detail: string) {
    super(MESSAGES[kind]);
    this.name = "AppError";
    this.kind = kind;
    this.detail = detail;
  }
}

interface ServerError {
  message?: string;
  code?: string;
  status?: number;
}

function kindOf({ message = "", code = "", status }: ServerError): ErrorKind {
  if (/failed to fetch|network request failed|load failed|networkerror/i.test(message)) return "offline";
  if (status === 401 || code === "PGRST301" || code === "PGRST303" || /jwt expired|not signed in/i.test(message)) {
    return "signed-out";
  }
  // 42501: the database's own security rules said no.
  if (status === 403 || code === "42501") return "not-allowed";
  // PGRST116: asked for one row and found none.
  if (status === 404 || code === "PGRST116") return "not-found";
  return "other";
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const source: ServerError = typeof error === "object" && error !== null ? error : { message: String(error) };
  return new AppError(kindOf(source), source.message ?? "Unknown error");
}

/** Closed, deleted or hidden since it was read. The older copy that is still at hand no longer counts. */
export const isGone = (error: unknown): boolean => !!error && toAppError(error).kind === "not-found";
