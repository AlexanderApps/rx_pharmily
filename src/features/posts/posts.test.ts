import { QueryClient } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { PartlySent } from "@/lib/change-rows";
import { afterLike, afterVote, fetchPosts, patchPost, postKeys, savePost, toPost, type PostRow } from "./api";
import { closingTime, newPostDraft, whatIsMissingInPost, type PostDraft } from "./draft";
import { percentOf, pollNote } from "./poll-result";

let mockRows: Record<string, unknown[]> = {};
let mockFail = "";
const mockAsked: string[] = [];

jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      const steps: string[] = [];
      const chain: Record<string, unknown> = {
        then: (done: (value: unknown) => unknown) => {
          mockAsked.push(`${table} ${steps.join("; ")}`);
          const answer = mockFail === table ? { data: null, error: { message: "broken" } } : { data: mockRows[table] ?? [], error: null };
          return Promise.resolve(answer).then(done);
        },
      };
      for (const step of ["select", "insert", "upsert", "delete", "eq", "in", "is", "not", "or", "ilike", "order", "limit", "abortSignal", "overrideTypes"])
        chain[step] = (...given: unknown[]) => {
          steps.push(`${step} ${given.map((one) => (typeof one === "string" ? one : JSON.stringify(one))).join(" ")}`);
          return chain;
        };
      return chain;
    },
  },
}));

const signal = new AbortController().signal;
const row = (over: Partial<PostRow> = {}): PostRow => ({
  id: "p1",
  author_id: "u1",
  type: "poll",
  status: "active",
  text: " Hello ",
  created_at: "2026-12-27T08:00:00Z",
  like_count: 4,
  comment_count: 2,
  author: { full_name: "Kofi Owusu", profession: "Pharmacist", avatar_color: null, avatar_url: null },
  media: [],
  poll: {
    id: "l1",
    question: "Open on 1 January?",
    closes_at: "2026-12-30T08:00:00Z",
    choices: [
      { id: "b", label: "No", vote_count: 1 },
      { id: "a", label: "Yes", vote_count: 3 },
    ],
    mine: [{ option_id: "a" }],
  },
  news: null,
  my_likes: [],
  ...over,
});

beforeEach(() => {
  mockRows = {};
  mockFail = "";
  mockAsked.length = 0;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterAll(() => queryClient.clear());

describe("reading", () => {
  it("knows my own vote and like, and keeps the choices in their order", () => {
    const post = toPost(row({ my_likes: [{ user_id: "me" }] }));
    expect(post).toMatchObject({ text: "Hello", isLiked: true, isTakenDown: false, poll: { mine: "a" } });
    expect(post.poll?.choices.map((one) => one.label)).toEqual(["Yes", "No"]);
  });

  it("only opens real addresses, and takes the article alone or in a list", () => {
    const article = { title: "Rules", summary: "", image_url: null, source_url: "javascript:alert(1)" };
    expect(toPost(row({ poll: null, news: [article] })).news?.url).toBeNull();
    expect(toPost(row({ poll: [], news: { ...article, source_url: "example.com/a" } }))).toMatchObject({
      poll: null,
      news: { url: "https://example.com/a" },
    });
  });

  it("asks for what is shown to everyone, or for my own whatever became of it", async () => {
    await fetchPosts("me", { isMine: false, types: ["poll"], text: "" }, null, signal);
    expect(mockAsked[0]).toContain("eq status active");
    expect(mockAsked[0]).toContain('in type ["poll"]');
    expect(mockAsked[0]).toContain("eq my_likes.user_id me");
    await fetchPosts("me", { isMine: true, types: [], text: "" }, null, signal);
    expect(mockAsked[1]).toContain("eq author_id me");
    expect(mockAsked[1]).not.toContain("eq status active");
  });

  it("searches people, questions and headlines too", async () => {
    mockRows = { profiles: [{ id: "u1" }], polls: [{ post_id: "p8" }], news_articles: [{ post_id: "p9" }] };
    await fetchPosts("me", { isMine: false, types: [], text: "kofi" }, null, signal);
    expect(mockAsked.at(-1)).toContain('or text.ilike."%kofi%",author_id.in.(u1),id.in.(p8,p9)');
  });
});

describe("reacting", () => {
  const post = toPost(row());

  it("shows a like and a vote before the server has answered", () => {
    expect(afterLike(post)).toMatchObject({ isLiked: true, likes: 5 });
    expect(afterLike(afterLike(post))).toEqual(post);
    expect(afterVote(post, "b").poll).toMatchObject({ mine: "b", choices: [{ votes: 2 }, { votes: 2 }] });
    expect(afterVote(post, "a")).toBe(post);
  });

  it("changes it everywhere it is shown", () => {
    const client = new QueryClient();
    const list = postKeys.list("me", { isMine: false, types: [], text: "" });
    client.setQueryData(list, { pages: [{ items: [post, { ...post, id: "p2" }], next: null }], pageParams: [null] });
    client.setQueryData(postKeys.one("p1", "me"), post);
    patchPost(client, "p1", afterLike);
    expect(client.getQueryData(list)).toMatchObject({ pages: [{ items: [{ likes: 5 }, { likes: 4 }] }] });
    expect(client.getQueryData(postKeys.one("p1", "me"))).toMatchObject({ likes: 5 });
    client.clear();
  });

  it("says how a poll stands", () => {
    const poll = post.poll!;
    const now = new Date("2026-12-27T08:00:00Z");
    expect(pollNote(poll, now)).toBe("4 votes · 3 days left");
    expect(pollNote({ ...poll, mine: null }, now)).toBe("Vote to see the result · 3 days left");
    expect(pollNote({ ...poll, closesAt: null }, now)).toBe("4 votes");
    expect(pollNote(poll, new Date("2027-01-01"))).toBe("4 votes · closed");
    expect([percentOf(1, 3), percentOf(0, 0)]).toEqual([33, 0]);
  });
});

describe("writing", () => {
  const draft = (over: Partial<PostDraft>): PostDraft => ({ ...newPostDraft("text"), id: "p1", ...over });
  const choices = (...labels: string[]) => labels.map((label, index) => ({ id: `c${9 - index}`, label }));

  it("says what is missing for each kind", () => {
    expect(whatIsMissingInPost(draft({}))).toEqual({ text: "Write something, or add a photo." });
    expect(whatIsMissingInPost(draft({ text: "Hi" }))).toEqual({});
    expect(Object.keys(whatIsMissingInPost(draft({ type: "poll", choices: choices("Yes", " ") })))).toEqual(["question", "choices"]);
    expect(whatIsMissingInPost(draft({ type: "poll", question: "?", choices: choices("Yes", "yes ") })).choices).toContain("same");
    expect(whatIsMissingInPost(draft({ type: "news", link: "a b", title: "T", summary: "S" })).link).toContain("Check");
  });

  it("closes a poll some days after it was sent, or never", () => {
    expect(closingTime({ days: 1 }, Date.UTC(2026, 11, 27))).toBe("2026-12-28T00:00:00.000Z");
    expect(closingTime({ days: null })).toBeNull();
  });

  it("saves the choices in the order they were written, without empty ones", async () => {
    await savePost(draft({ type: "poll", pollId: "l1", question: " Open? ", choices: choices("Yes", "", "No") }), "me");
    expect(mockAsked.map((one) => one.split(" ")[0])).toEqual(["posts", "polls", "poll_options", "poll_options"]);
    expect(mockAsked[2]).toContain('[{"id":"c7","poll_id":"l1","label":"Yes"},{"id":"c9","poll_id":"l1","label":"No"}]');
  });

  it("says so when only the post itself arrived", async () => {
    mockFail = "news_articles";
    await expect(savePost(draft({ type: "news", link: "example.com" }), "me")).rejects.toBeInstanceOf(PartlySent);
  });
});
