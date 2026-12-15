import { describe, expect, it } from "vitest";
import { speechSpan } from "./span";

const sr = 16000;

describe("speechSpan", () => {
  it("trims leading and trailing silence", () => {
    const pcm = new Float32Array(sr * 10);
    pcm.fill(0.3, sr * 2, sr * 8);
    const [a, b] = speechSpan(pcm);
    expect(a).toBeGreaterThan(1.8);
    expect(a).toBeLessThanOrEqual(2);
    expect(b).toBeGreaterThanOrEqual(8);
    expect(b).toBeLessThan(8.3);
  });
  it("returns the whole chunk when it is silent", () => {
    expect(speechSpan(new Float32Array(sr * 3))).toEqual([0, 3]);
  });
});
