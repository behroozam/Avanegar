import { describe, expect, it } from "vitest";
import { RingBuffer } from "./buffer";

describe("RingBuffer", () => {
  it("reads absolute ranges across wraparound", () => {
    const b = new RingBuffer(10);
    b.write(Float32Array.from({ length: 8 }, (_, i) => i));
    b.write(Float32Array.from({ length: 6 }, (_, i) => 8 + i));
    expect(Array.from(b.read(8, 14))).toEqual([8, 9, 10, 11, 12, 13]);
    expect(b.length).toBe(14);
  });
  it("drops data older than capacity", () => {
    const b = new RingBuffer(4);
    b.write(new Float32Array(10).fill(1));
    expect(b.oldest).toBe(6);
    expect(b.read(0, 10).length).toBe(4);
  });
  it("stays bounded for a long stream", () => {
    const b = new RingBuffer(16000);
    for (let i = 0; i < 1800; i++) b.write(new Float32Array(16000));
    expect(b.read(0, b.length).length).toBe(16000);
  });
});
