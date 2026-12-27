import { statusOf, titleOfRequest, toRequest } from "./api";

it("names a request by what they look for", () => {
  expect(titleOfRequest("Metformin 850 mg, slow release. Any brand is fine.")).toBe("Metformin 850 mg, slow release");
  expect(titleOfRequest("Bisoprolol 2.5 mg please")).toBe("Bisoprolol 2.5 mg please");
  expect(titleOfRequest("Insulin pens\nFor my mother")).toBe("Insulin pens");
  expect(titleOfRequest("I am looking for the eye drops that my mother uses for her glaucoma every night")).toBe(
    "I am looking for the eye drops that my mother uses for her…",
  );
  expect([titleOfRequest(null), titleOfRequest("  ")]).toEqual(["Photos only", "Photos only"]);
});

it("is closed for them as soon as they closed it", () => {
  const closedAt = "2026-12-27T10:00:00Z";
  expect(statusOf({ status: "responded", requester_closed_at: closedAt })).toBe("resolved");
  expect(statusOf({ status: "responded", requester_closed_at: null })).toBe("responded");
  expect(statusOf({ status: "rejected", requester_closed_at: closedAt })).toBe("rejected");
});

it("starts the talk with what they wrote, and puts the rest in order", () => {
  const request = toRequest(
    {
      id: "r",
      code: "RL-1",
      comment: "Metformin",
      status: "responded",
      created_at: "2026-12-27T10:02:00Z",
      requester_closed_at: null,
      rejection_reason: "old",
      photos: [
        { id: "b", storage_path: "me/b.jpg", image_type: "medication", created_at: "2026-12-27T10:02:02Z" },
        { id: "a", storage_path: "me/a.jpg", image_type: "medication", created_at: "2026-12-27T10:02:01Z" },
      ],
      messages: [
        { id: "2", sender_id: "me", message: "Two", created_at: "2026-12-27T10:44:00Z" },
        { id: "1", sender_id: "admin", message: "One or two?", created_at: "2026-12-27T10:40:00Z" },
      ],
    },
    "me",
  );
  expect(request.messages.map(({ text, isMine }) => [text, isMine])).toEqual([["Metformin", true], ["One or two?", false], ["Two", true]]);
  expect(request.photos.map((photo) => photo.id)).toEqual(["a", "b"]);
  expect(request).toMatchObject({ kind: "medication", reason: null });
});
