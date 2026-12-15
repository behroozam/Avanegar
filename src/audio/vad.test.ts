import { describe, expect, it } from "vitest";
import { EnergyVad } from "./vad";

const tone = (sec: number, amp: number) =>
  Float32Array.from({ length: sec * 16000 }, (_, i) => amp * Math.sin(i * 0.3));
const silence = (sec: number) => new Float32Array(sec * 16000).fill(0.001);

function run(chunks: Float32Array[]) {
  const v = new EnergyVad();
  return chunks.flatMap((c) => v.push(c));
}

describe("EnergyVad", () => {
  it("ignores silence", () => expect(run([silence(3)])).toEqual([]));
  it("detects start and end of speech", () => {
    const ev = run([silence(1), tone(1, 0.3), silence(2)]);
    expect(ev.map((e) => e.type)).toEqual(["start", "end"]);
    expect(ev[0].index).toBeLessThan(16000 + 100);
    expect(ev[0].index).toBeGreaterThan(16000 - 6000);
  });
  it("does not end on a short pause", () => {
    const short = new Float32Array(8000).fill(0.001);
    const ev = run([tone(1, 0.3), short, tone(1, 0.3), silence(2)]);
    expect(ev.map((e) => e.type)).toEqual(["start", "end"]);
  });
});
