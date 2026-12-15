/** Thrown when the device cannot hold the decoded audio in memory. */
export class MemoryLimitError extends Error {
  constructor() {
    super("Out of memory while decoding audio");
    this.name = "MemoryLimitError";
  }
}

const isMemoryFailure = (e: unknown) =>
  e instanceof RangeError || /memory|allocation|array length/i.test(String((e as Error)?.message ?? e));

/**
 * Decodes straight to 16 kHz so the browser never holds the full-rate (44.1/48 kHz) audio,
 * then mixes down to mono and releases the multi-channel buffer.
 */
export async function decodeTo16kMono(file: Blob): Promise<Float32Array> {
  try {
    const data = await file.arrayBuffer();
    const ctx = new OfflineAudioContext(1, 1, 16000);
    const decoded = await ctx.decodeAudioData(data);
    const n = decoded.numberOfChannels;
    if (n === 1) return decoded.getChannelData(0).slice();
    const mono = new Float32Array(decoded.length);
    for (let c = 0; c < n; c++) {
      const ch = decoded.getChannelData(c);
      for (let i = 0; i < mono.length; i++) mono[i] += ch[i] / n;
    }
    return mono;
  } catch (e) {
    if (isMemoryFailure(e)) throw new MemoryLimitError();
    throw e;
  }
}
