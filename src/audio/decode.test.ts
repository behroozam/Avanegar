import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeTo16kMono, MemoryLimitError } from "./decode";

const blob = { arrayBuffer: async () => new ArrayBuffer(8) } as Blob;

const stubContext = (decode: () => Promise<unknown>) =>
  vi.stubGlobal("OfflineAudioContext", class { decodeAudioData = decode; });

afterEach(() => vi.unstubAllGlobals());

describe("decodeTo16kMono", () => {
  it("mixes channels down to mono", async () => {
    const ch = (v: number) => new Float32Array(4).fill(v);
    stubContext(async () => ({ numberOfChannels: 2, length: 4, getChannelData: (i: number) => (i ? ch(0.5) : ch(0.1)) }));
    const out = await decodeTo16kMono(blob);
    expect(Array.from(out).map((v) => +v.toFixed(2))).toEqual([0.3, 0.3, 0.3, 0.3]);
  });

  it("turns allocation failures into a MemoryLimitError", async () => {
    stubContext(async () => {
      throw new RangeError("Array buffer allocation failed");
    });
    await expect(decodeTo16kMono(blob)).rejects.toBeInstanceOf(MemoryLimitError);
  });

  it("keeps ordinary decode errors unchanged", async () => {
    stubContext(async () => {
      throw new Error("Unable to decode audio data");
    });
    await expect(decodeTo16kMono(blob)).rejects.toThrow("Unable to decode audio data");
  });
});
