import type { WordChunk } from "../workers/protocol";
import { normalizePersian } from "./persian-normalizer";

export interface Cue {
  start: number;
  end: number;
  text: string;
}

export interface CueOptions {
  maxChars: number;
  maxDuration: number;
  maxGap: number;
  minDuration: number;
}

const DEFAULTS: CueOptions = { maxChars: 42, maxDuration: 6, maxGap: 0.8, minDuration: 0.8 };
const SENTENCE_END = /[.!?؟…]$/;

/** Groups timed words into subtitle cues, breaking at sentence ends, pauses, length and duration limits. */
export function buildCues(words: WordChunk[], opts: Partial<CueOptions> = {}): Cue[] {
  const o = { ...DEFAULTS, ...opts };
  const clean: { text: string; start: number; end: number }[] = [];
  for (const w of words) {
    const text = w.text.trim();
    if (!text) continue;
    const prev = clean[clean.length - 1];
    // Punctuation the model emits as its own token belongs to the previous word.
    if (prev && /^[،؛؟.!?,:;…]+$/.test(text)) {
      prev.text += text;
      prev.end = Math.max(prev.end, w.end);
    } else clean.push({ text, start: w.start, end: Math.max(w.end, w.start) });
  }
  const cues: Cue[] = [];
  let cur: typeof clean = [];

  const flush = () => {
    if (!cur.length) return;
    cues.push({
      start: cur[0].start,
      end: cur[cur.length - 1].end,
      text: normalizePersian(cur.map((w) => w.text).join(" ")),
    });
    cur = [];
  };

  for (const w of clean) {
    if (cur.length) {
      const last = cur[cur.length - 1];
      const chars = cur.reduce((s, x) => s + x.text.length + 1, 0) + w.text.length;
      if (
        w.start - last.end > o.maxGap ||
        chars > o.maxChars ||
        w.end - cur[0].start > o.maxDuration ||
        (SENTENCE_END.test(last.text) && chars > 12)
      )
        flush();
    }
    cur.push(w);
  }
  flush();

  // Make cues readable and non-overlapping.
  for (let i = 0; i < cues.length; i++) {
    const next = cues[i + 1];
    if (cues[i].end - cues[i].start < o.minDuration) cues[i].end = cues[i].start + o.minDuration;
    if (next && cues[i].end > next.start) cues[i].end = Math.max(cues[i].start + 0.2, next.start);
  }
  return cues;
}

export function formatTime(sec: number, sep: "," | "." = ","): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(h)}:${p(m)}:${p(s)}${sep}${p(ms % 1000, 3)}`;
}

export function toSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${formatTime(c.start)} --> ${formatTime(c.end)}\n${c.text}\n`).join("\n");
}

export function toVtt(cues: Cue[]): string {
  return `WEBVTT\n\n${cues.map((c) => `${formatTime(c.start, ".")} --> ${formatTime(c.end, ".")}\n${c.text}\n`).join("\n")}`;
}

/**
 * Shifts chunk-relative word times by `offset`. Whisper often times the last words of a chunk at or past its
 * end, so those are clamped to the chunk instead of dropped; only words timed far beyond it are discarded.
 */
export function offsetWords(words: WordChunk[], offset: number, chunkSec: number): WordChunk[] {
  const clamp = (t: number) => Math.min(Math.max(t, 0), chunkSec);
  return words
    .filter((w) => w.start < chunkSec + 1.5)
    .map((w) => ({ text: w.text, start: clamp(w.start) + offset, end: clamp(w.end) + offset }));
}

/**
 * For models that give no timestamps: spreads the words of `text` over [start, end] (seconds, chunk-relative)
 * in proportion to their length, so every word stays inside the given span.
 */
export function estimateWords(text: string, start: number, end: number): WordChunk[] {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (!tokens.length || end <= start) return [];
  const weights = tokens.map((t) => t.length + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = start;
  return tokens.map((token, i) => {
    const d = ((end - start) * weights[i]) / total;
    const w = { text: token, start: t, end: t + d };
    t += d;
    return w;
  });
}

/** Parses SRT text into cues. */
export function parseSrt(srt: string): Cue[] {
  const t = (s: string) => {
    const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(s);
    return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : 0;
  };
  return srt
    .replace(/^\ufeff/, "")
    .split(/\r?\n\r?\n+/)
    .map((block) => block.split(/\r?\n/).filter(Boolean))
    .filter((l) => l.length >= 3 && l[1].includes("-->"))
    .map((l) => {
      const [a, b] = l[1].split("-->");
      return { start: t(a), end: t(b), text: l.slice(2).join(" ") };
    });
}
