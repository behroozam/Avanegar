import { describe, expect, it } from "vitest";
import { splitAtSilence } from "./split";

describe("splitAtSilence", () => {
  it("keeps short audio whole", () => expect(splitAtSilence(new Float32Array(16000 * 10)).length).toBe(1));
  it("cuts in a quiet gap and loses no samples", () => {
    const sr = 16000;
    const pcm = new Float32Array(sr * 60).fill(0.3);
    pcm.fill(0, sr * 27, sr * 27.5);
    const parts = splitAtSilence(pcm);
    expect(parts.reduce((s, p) => s + p.length, 0)).toBe(pcm.length);
    expect(parts[0].length).toBeGreaterThan(sr * 27);
    expect(parts[0].length).toBeLessThan(sr * 27.5);
    expect(parts.every((p) => p.length <= sr * 30)).toBe(true);
  });
});

describe("splitRanges", () => {
  it("covers the audio contiguously and matches splitAtSilence", async () => {
    const { splitRanges } = await import("./split");
    const pcm = new Float32Array(16000 * 70).fill(0.2);
    const ranges = splitRanges(pcm);
    expect(ranges[0][0]).toBe(0);
    expect(ranges[ranges.length - 1][1]).toBe(pcm.length);
    ranges.slice(1).forEach(([a], i) => expect(a).toBe(ranges[i][1]));
    expect(splitAtSilence(pcm).map((p) => p.length)).toEqual(ranges.map(([a, b]) => b - a));
  });
});
