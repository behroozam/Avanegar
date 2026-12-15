/**
 * Splits PCM into pieces of about `targetSec`, cutting at the quietest 50 ms point
 * within `searchSec` of each boundary so words are not cut in half.
 */
export function splitAtSilence(pcm: Float32Array, targetSec = 25, searchSec = 4, sr = 16000): Float32Array[] {
  const target = targetSec * sr;
  if (pcm.length <= target + searchSec * sr) return [pcm];
  const win = Math.round(0.05 * sr);
  const parts: Float32Array[] = [];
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
    parts.push(pcm.slice(start, best));
    start = best;
  }
  parts.push(pcm.slice(start));
  return parts;
}
