import { describe, expect, it } from "vitest";
import { buildCues, estimateWords, offsetWords, parseSrt, formatTime, toSrt, toVtt } from "./srt";

const w = (text: string, start: number, end: number) => ({ text, start, end });

describe("srt", () => {
  it("formats timestamps", () => {
    expect(formatTime(3661.5)).toBe("01:01:01,500");
    expect(formatTime(0.0004, ".")).toBe("00:00:00.000");
  });
  it("splits cues on long pauses and sentence ends", () => {
    const cues = buildCues([
      w(" سلام", 0, 0.5),
      w(" دنیا.", 0.5, 1.2),
      w(" حال", 1.3, 1.8),
      w(" شما", 1.8, 2.2),
      w(" خوب", 5, 5.5),
    ]);
    expect(cues.map((c) => c.text)).toEqual(["سلام دنیا.", "حال شما", "خوب"]);
    expect(cues[0].start).toBe(0);
  });
  it("limits cue length and duration", () => {
    const words = Array.from({ length: 30 }, (_, i) => w(` کلمه${i}`, i * 0.5, i * 0.5 + 0.4));
    const cues = buildCues(words);
    expect(cues.length).toBeGreaterThan(2);
    expect(cues.every((c) => c.text.length <= 48 && c.end - c.start <= 6.5)).toBe(true);
  });
  it("keeps cues ordered and non-overlapping", () => {
    const cues = buildCues([w("الف", 0, 0.1), w("ب", 0.2, 0.3), w("ج", 3, 3.1)]);
    for (let i = 1; i < cues.length; i++) expect(cues[i].start).toBeGreaterThanOrEqual(cues[i - 1].end);
  });
  it("renders SRT and VTT", () => {
    const cues = [{ start: 1, end: 2.5, text: "سلام" }];
    expect(toSrt(cues)).toBe("1\n00:00:01,000 --> 00:00:02,500\nسلام\n");
    expect(toVtt(cues)).toContain("WEBVTT");
    expect(toVtt(cues)).toContain("00:00:01.000 --> 00:00:02.500");
  });
  it("offsets chunk words, clamping chunk-end overshoot and dropping far-out words", () => {
    const out = offsetWords([w("الف", 1, 2), w("ب", 9.97, 11), w("ج", 13, 14)], 25, 10);
    expect(out).toEqual([w("الف", 26, 27), w("ب", 34.97, 35)]);
  });
  it("round-trips SRT", () => {
    const cues = [
      { start: 1.5, end: 3, text: "سلام دنیا" },
      { start: 3.2, end: 5.25, text: "خوبی؟" },
    ];
    expect(parseSrt("\ufeff" + toSrt(cues))).toEqual(cues);
  });
  it("attaches standalone punctuation to the previous word", () => {
    const cues = buildCues([w(" شبکه", 0, 0.5), w("،", 0.5, 0.55), w(" پردازنده", 0.6, 1.2)]);
    expect(cues[0].text).toBe("شبکه، پردازنده");
  });
});

describe("estimateWords", () => {
  it("keeps words ordered and inside the span", () => {
    const words = estimateWords("سلام دنیا این یک آزمایش است", 1, 6);
    expect(words.map((x) => x.text)).toEqual(["سلام", "دنیا", "این", "یک", "آزمایش", "است"]);
    expect(words[0].start).toBeCloseTo(1);
    expect(words[words.length - 1].end).toBeCloseTo(6);
    words.slice(1).forEach((x, i) => expect(x.start).toBeCloseTo(words[i].end));
  });
  it("gives longer words more time and handles empty input", () => {
    const [a, b] = estimateWords("الف بسیارطولانی", 0, 10);
    expect(b.end - b.start).toBeGreaterThan(a.end - a.start);
    expect(estimateWords("  ", 0, 5)).toEqual([]);
  });
  it("produces cues that stay within the chunk", () => {
    const cues = buildCues(offsetWords(estimateWords("یک دو سه چهار پنج شش هفت هشت نه ده", 0.5, 9.5), 25, 10));
    expect(cues[0].start).toBeGreaterThanOrEqual(25);
    expect(cues[cues.length - 1].end).toBeLessThanOrEqual(25 + 10 + 0.8);
  });
});
