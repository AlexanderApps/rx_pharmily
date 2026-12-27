import { deleteAccount, type Server } from "../../../supabase/functions/delete-account/delete-account";

function setUp(more: Partial<Server> = {}) {
  const steps: string[] = [];
  const server: Server = {
    whoIs: async (token) => (token === "good" ? { id: "ama", email: "ama@example.com" } : null),
    isPassword: async (_email, password) => (password === "right" ? "yes" : "no"),
    emptyAccount: async (id) => {
      steps.push(`empty ${id}`);
      return { files: Array.from({ length: 130 }, (_, at) => ({ bucket: at < 120 ? "post-media" : "kyc-documents", name: `f${at}` })) };
    },
    endSignIn: async (id) => {
      steps.push(`end ${id}`);
      return true;
    },
    removeFiles: async (bucket, names) => {
      steps.push(`${bucket} ${names.length}`);
      return true;
    },
    ...more,
  };
  return { server, steps };
}

it("empties the account, ends the sign-in and then removes the files", async () => {
  const { server, steps } = setUp();
  expect(await deleteAccount(server, "good", "right")).toEqual({ status: 200, body: { ok: true } });
  expect(steps).toEqual(["empty ama", "end ama", "post-media 100", "post-media 20", "kyc-documents 10"]);
});

it.each([
  ["", "right", 401, "signed_out"],
  ["old", "right", 401, "signed_out"],
  ["good", "wrong", 403, "wrong_password"],
  ["good", undefined, 400, "wrong_password"],
])("touches nothing for %s and %s", async (token, password, status, error) => {
  const { server, steps } = setUp();
  expect(await deleteAccount(server, token, password)).toEqual({ status, body: { ok: false, error } });
  expect(steps).toEqual([]);
});

it("passes on why the database refuses, and leaves the sign-in alone", async () => {
  const refuse = (refused: string) => setUp({ emptyAccount: async () => ({ refused }) });
  for (const [reason, status, error] of [["hand_over_first", 409, "hand_over_first"], ["is_staff", 409, "is_staff"], ["deadlock", 500, "try_again"]] as const) {
    const { server, steps } = refuse(reason);
    expect(await deleteAccount(server, "good", "right")).toEqual({ status, body: { ok: false, error } });
    expect(steps).toEqual([]);
  }
});

it("asks to try again when the sign-in didn't end, and doesn't mind a file that stays", async () => {
  expect((await deleteAccount(setUp({ endSignIn: async () => false }).server, "good", "right")).body).toEqual({ ok: false, error: "try_again" });
  const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
  const broken = setUp({
    removeFiles: async () => {
      throw new Error("storage");
    },
  });
  expect((await deleteAccount(broken.server, "good", "right")).status).toBe(200);
  expect(quiet).toHaveBeenCalled();
  quiet.mockRestore();
});
