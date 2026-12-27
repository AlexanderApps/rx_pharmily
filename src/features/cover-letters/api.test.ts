import { gistOf } from "./api";

it("skips the greeting, but not a letter of one line", () => {
  expect(gistOf("Dear hiring team,\n\nI am a registered pharmacist.\nI can start soon.")).toBe("I am a registered pharmacist. I can start soon.");
  expect(gistOf("I can start on Monday,")).toBe("I can start on Monday,");
  expect(gistOf("I am a pharmacist.\nKind regards,")).toBe("I am a pharmacist. Kind regards,");
});
