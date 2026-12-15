import { describe, expect, it } from "vitest";
import { wer } from "./wer";

describe("wer", () => {
  it("is 0 for identical text", () => expect(wer("سلام دنیا", "سلام دنیا")).toBe(0));
  it("counts substitution", () => expect(wer("سلام دنیا خوبی", "سلام جهان خوبی")).toBeCloseTo(1 / 3));
  it("counts deletion", () => expect(wer("a b c d", "a b c")).toBeCloseTo(1 / 4));
  it("counts insertion", () => expect(wer("a b", "a x b")).toBeCloseTo(1 / 2));
  it("handles empty reference", () => {
    expect(wer("", "")).toBe(0);
    expect(wer("", "x")).toBe(1);
  });
  it("ignores punctuation and ZWNJ", () => expect(wer("می‌روم، خانه.", "می روم خانه")).toBe(0));
});
