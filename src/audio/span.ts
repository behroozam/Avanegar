/** Finds the part of a chunk that contains speech (leading and trailing silence trimmed), in seconds. */
export function speechSpan(pcm: Float32Array, sr = 16000, frameMs = 30): [number, number] {
  const frame = Math.round((sr * frameMs) / 1000);
  const n = Math.floor(pcm.length / frame);
  const dur = pcm.length / sr;
  if (n === 0) return [0, dur];
  const rms = new Float32Array(n);
  let peak = 0;
  for (let f = 0; f < n; f++) {
    let e = 0;
    for (let i = f * frame; i < (f + 1) * frame; i++) e += pcm[i] * pcm[i];
    rms[f] = Math.sqrt(e / frame);
    if (rms[f] > peak) peak = rms[f];
  }
  const thr = Math.max(0.008, peak * 0.1);
  let first = -1;
  let last = -1;
  for (let f = 0; f < n; f++) {
    if (rms[f] > thr) {
      if (first < 0) first = f;
      last = f;
    }
  }
  if (first < 0) return [0, dur];
  const pad = 0.1;
  return [Math.max(0, (first * frame) / sr - pad), Math.min(dur, ((last + 1) * frame) / sr + pad)];
}
