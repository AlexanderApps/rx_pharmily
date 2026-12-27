// What happens, in order, when someone deletes their account. The server's own parts come in from
// outside, so that this can be tested without one (src/features/security/delete-account.test.ts).

export interface FileRef {
  bucket: string;
  name: string;
}

export interface Server {
  /** Whose sign-in this is. Null when it isn't valid any more. */
  whoIs(token: string): Promise<{ id: string; email: string } | null>;
  isPassword(email: string, password: string): Promise<"yes" | "no" | "failed">;
  /** Empties the account in the database, all or nothing, and gives the files to remove. */
  emptyAccount(id: string): Promise<{ files: FileRef[] } | { refused: string }>;
  /** Ends the sign-in on every device, and forgets the email and password. */
  endSignIn(id: string): Promise<boolean>;
  removeFiles(bucket: string, names: string[]): Promise<boolean>;
}

export interface Answer {
  status: number;
  body: { ok: true } | { ok: false; error: string };
}

const refuse = (status: number, error: string): Answer => ({ status, body: { ok: false, error } });

/** What the storage takes at once. */
const AT_ONCE = 100;

export async function deleteAccount(server: Server, token: string, password: unknown): Promise<Answer> {
  const person = token ? await server.whoIs(token) : null;
  if (!person) return refuse(401, "signed_out");
  if (typeof password !== "string" || !password) return refuse(400, "wrong_password");
  const isRight = await server.isPassword(person.email, password);
  if (isRight === "no") return refuse(403, "wrong_password");
  if (isRight === "failed") return refuse(503, "try_again");

  const emptied = await server.emptyAccount(person.id);
  if ("refused" in emptied) {
    const isKnown = emptied.refused === "hand_over_first" || emptied.refused === "is_staff";
    return isKnown ? refuse(409, emptied.refused) : refuse(500, "try_again");
  }
  // Asking again finishes this: an account that is empty already stays as it is.
  if (!(await server.endSignIn(person.id))) return refuse(500, "try_again");

  // The account is gone by now, so a file that stays behind is for the log, not for the person.
  const byBucket = new Map<string, string[]>();
  for (const { bucket, name } of emptied.files) byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), name]);
  for (const [bucket, names] of byBucket) {
    for (let start = 0; start < names.length; start += AT_ONCE) {
      const some = names.slice(start, start + AT_ONCE);
      const isDone = await server.removeFiles(bucket, some).catch(() => false);
      if (!isDone) console.error(`[delete-account] files left in ${bucket}: ${some.join(", ")}`);
    }
  }
  return { status: 200, body: { ok: true } };
}
