import { AppError, toAppError } from "./app-error";
import { run } from "./run";

describe("toAppError", () => {
  it.each([
    [{ message: "TypeError: Failed to fetch" }, "offline"],
    [{ message: "Network request failed" }, "offline"],
    [{ message: "JWT expired", code: "PGRST303" }, "signed-out"],
    [{ message: "new row violates row-level security policy", code: "42501" }, "not-allowed"],
    [{ message: "JSON object requested", code: "PGRST116" }, "not-found"],
    [{ message: "column does not exist", code: "42703", status: 400 }, "other"],
  ])("sorts %j as %s", (error, kind) => {
    expect(toAppError(error).kind).toBe(kind);
  });

  it("never shows the server's own words to people", () => {
    const error = toAppError({ message: "column rxrfqs.secret does not exist" });
    expect(error.message).not.toContain("rxrfqs");
    expect(error.detail).toContain("rxrfqs");
  });
});

describe("run", () => {
  beforeEach(() => jest.spyOn(console, "warn").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("returns the data", async () => {
    await expect(run("test", Promise.resolve({ data: [1], error: null }))).resolves.toEqual([1]);
  });

  it("throws instead of passing a failure off as an empty list", async () => {
    const request = Promise.resolve({ data: null, error: { message: "denied", code: "42501" } });
    await expect(run("test", request)).rejects.toMatchObject({ kind: "not-allowed" });
  });

  it("throws the same kind of error when the request itself fails", async () => {
    await expect(run("test", Promise.reject(new TypeError("Failed to fetch")))).rejects.toBeInstanceOf(AppError);
  });
});
