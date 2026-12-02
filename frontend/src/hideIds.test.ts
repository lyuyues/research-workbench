import { describe, expect, it } from "vitest";
import { hideIds } from "./common";

describe("hideIds", () => {
  it("drops task IDs from text people read, keeps everything else", () => {
    expect(hideIds("Next: S-MEET1120-10 split the UX items; O-10.5 send the demo links")).toBe("Next: split the UX items; send the demo links");
    expect(hideIds("Answer the draft (S-MEET1120-10, 10 min)")).toBe("Answer the draft (10 min)");
    expect(hideIds("Answer the draft \uFF08S-MEET1120-10\uFF0C10 min\uFF09")).toBe("Answer the draft \uFF0810 min\uFF09");
    expect(hideIds("V-AN-8 confirm quiz")).toBe("confirm quiz");
    expect(hideIds("P4 Analysis + P5 Writing · Alpha/evaluation/x.md · S-1 slide")).toBe("P4 Analysis + P5 Writing · Alpha/evaluation/x.md · slide");
  });
});
