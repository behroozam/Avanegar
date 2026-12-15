import { describe, expect, it } from "vitest";
import { TranscriptMerger, collapseRepeats } from "./merger";

describe("TranscriptMerger", () => {
  it("removes words duplicated by window overlap", () => {
    const m = new TranscriptMerger();
    m.push("من امروز به خانه");
    m.push("به خانه رفتم و");
    const s = m.flush();
    expect(s.committed).toBe("من امروز به خانه رفتم و");
  });
  it("keeps genuine repetition inside a window", () => {
    const m = new TranscriptMerger();
    expect(m.push("خیلی خیلی خوب").partial).toBe("خیلی خیلی خوب");
  });
  it("replaces partial and commits older text", () => {
    const m = new TranscriptMerger();
    m.push("سلام دنیا");
    const s = m.push("دنیا خوبی");
    expect(s.committed).toBe("سلام دنیا");
    expect(s.partial).toBe("خوبی");
  });
  it("never rewrites committed text", () => {
    const m = new TranscriptMerger();
    m.push("الف ب");
    m.push("ب ج");
    const s = m.push("ج د");
    expect(s.committed.startsWith("الف ب")).toBe(true);
  });
  it("commits remaining partial on flush", () => {
    const m = new TranscriptMerger();
    m.push("سلام");
    expect(m.flush()).toEqual({ committed: "سلام", partial: "" });
  });
  it("replaces a truncated boundary word", () => {
    const m = new TranscriptMerger();
    m.push("امروز خوشحا");
    expect(m.push("خوشحالم واقعا").partial).toBe("خوشحالم واقعا");
  });
  it("collapses repetition loops", () => {
    expect(collapseRepeats("سلام ".repeat(10))).toBe("سلام");
    expect(collapseRepeats("a b a b a b a b a b")).toBe("a b");
  });
});
