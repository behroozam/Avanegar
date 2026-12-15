/**
 * Splits PCM into pieces of about `targetSec`, cutting at the quietest 50 ms point
 * within `searchSec` of each boundary so words are not cut in half.
 */
export function splitAtSilence(pcm: Float32Array, targetSec = 25, searchSec = 4, sr = 16000): Float32Array[] {
  return splitRanges(pcm, targetSec, searchSec, sr).map(([a, b]) => (a === 0 && b === pcm.length ? pcm : pcm.slice(a, b)));
}

/** Same cuts as `splitAtSilence` but as [start, end) sample ranges, so callers can copy one chunk at a time. */
export function splitRanges(pcm: Float32Array, targetSec = 25, searchSec = 4, sr = 16000): [number, number][] {
  const target = targetSec * sr;
  if (pcm.length <= target + searchSec * sr) return [[0, pcm.length]];
  const win = Math.round(0.05 * sr);
  const parts: [number, number][] = [];
  let start = 0;
  while (pcm.length - start > target + searchSec * sr) {
    const lo = start + target - searchSec * sr;
    const hi = start + target + searchSec * sr;
    let best = start + target;
    let bestE = Infinity;
    for (let p = lo; p + win <= hi; p += win) {
      let e = 0;
      for (let i = 0; i < win; i++) e += pcm[p + i] * pcm[p + i];
      if (e < bestE) {
        bestE = e;
        best = p + (win >> 1);
      }
    }
    parts.push([start, best]);
    start = best;
  }
  parts.push([start, pcm.length]);
  return parts;
}
