import { describe, expect, it } from "vitest";
import { normalizePersian as n } from "./persian-normalizer";

describe("normalizePersian", () => {
  it("unifies Arabic Yeh and Kaf", () => {
    expect(n("\u0643\u062A\u0627\u0628 \u0639\u0644\u064A")).toBe("\u06A9\u062A\u0627\u0628 \u0639\u0644\u06CC");
  });
  it("normalises whitespace and punctuation spacing", () => {
    expect(n("سلام   دنیا ،  خوبی ؟")).toBe("سلام دنیا، خوبی؟");
  });
  it("adds ZWNJ after می/نمی and before ها", () => {
    expect(n("می رود")).toBe("می\u200cرود");
    expect(n("نمی خواهم")).toBe("نمی\u200cخواهم");
    expect(n("کتاب ها")).toBe("کتاب\u200cها");
  });
  it("cleans redundant ZWNJ", () => {
    expect(n("می\u200c\u200cرود \u200cخانه\u200c")).toBe("می\u200cرود خانه");
  });
  it("keeps colloquial forms and is idempotent", () => {
    const t = "می\u200cخوام برم خونه";
    expect(n(t)).toBe(t);
    expect(n(n("می رود  کتاب ها"))).toBe(n("می رود  کتاب ها"));
  });
  it("passes through empty and Latin text", () => {
    expect(n("")).toBe("");
    expect(n("hello   world")).toBe("hello world");
  });
});
