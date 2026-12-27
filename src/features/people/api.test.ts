import { toPerson } from "./api";

const card = {
  id: "p1",
  full_name: "Kofi Owusu",
  title: "Dr. (PharmD)",
  profession: "Pharmacist",
  kyc_status: "verified",
  avatar_color: null,
  email: "kofi@example.com",
  phone: "+233240000000",
  public_show_email: false,
  public_show_phone: true,
  avg_rating: "4.80",
  rating_count: 12,
};

test("what someone keeps to themselves is left out, also from their own look at it", () => {
  expect(toPerson(card, null)).toMatchObject({ email: null, phone: "+233240000000" });
});

test("the title stands before the name, without what it was earned for", () => {
  expect(toPerson(card, null).fullName).toBe("Dr. Kofi Owusu");
  expect(toPerson({ ...card, title: "Other" }, null).fullName).toBe("Kofi Owusu");
  expect(toPerson({ ...card, title: null }, null).fullName).toBe("Kofi Owusu");
});

test("numbers arrive as text, and nobody has rated a new person", () => {
  expect(toPerson(card, null)).toMatchObject({ rating: 4.8, ratingCount: 12 });
  expect(toPerson({ ...card, avg_rating: null, rating_count: null }, null)).toMatchObject({ rating: 0, ratingCount: 0 });
});
