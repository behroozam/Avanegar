import { RingBuffer } from "./buffer";
import { EnergyVad } from "./vad";
import { TranscriptMerger, type TranscriptState } from "../lib/merger";

const SR = 16000;

export interface LiveOptions {
  windowSec: number;
  overlapSec: number;
  minTailSec: number;
}

export interface LiveDeps {
  transcribe: (audio: Float32Array, maxNewTokens: number) => Promise<string | null>;
  onUpdate: (state: TranscriptState, info: { lagging: boolean; speaking: boolean }) => void;
}

interface Job {
  start: number;
  end: number;
  final: boolean;
}

/** Pseudo-streaming: VAD-gated overlapping windows, one inference at a time. */
export class LiveTranscriber {
  private buffer = new RingBuffer(SR * 120);
  private vad = new EnergyVad();
  private merger = new TranscriptMerger();
  private o: LiveOptions;
  private utterStart = -1;
  private lastEnd = 0;
  private inFlight = false;
  private pendingFinal: Job | null = null;
  private lagging = false;

  constructor(
    private deps: LiveDeps,
    opts: Partial<LiveOptions> = {},
  ) {
    this.o = { windowSec: 4, overlapSec: 1, minTailSec: 0.3, ...opts };
  }

  push(chunk: Float32Array): void {
    this.buffer.write(chunk);
    for (const e of this.vad.push(chunk)) {
      if (e.type === "start") {
        this.utterStart = e.index;
        this.lastEnd = e.index;
      } else this.endUtterance(e.index);
    }
    this.pump();
  }

  /** Finishes the current utterance and resolves once all work is done. */
  async stop(): Promise<void> {
    const e = this.vad.forceEnd();
    if (e) this.endUtterance(this.buffer.length);
    this.pump();
    while (this.inFlight || this.pendingFinal) await new Promise((r) => setTimeout(r, 50));
  }

  reset(): void {
    this.merger.reset();
  }

  private endUtterance(end: number) {
    if (this.utterStart < 0) return;
    const hasNew = end - this.lastEnd >= this.o.minTailSec * SR;
    this.pendingFinal = {
      start: Math.max(this.utterStart, this.lastEnd - this.o.overlapSec * SR),
      end: hasNew ? end : this.lastEnd,
      final: true,
    };
    this.utterStart = -1;
  }

  private pump() {
    if (this.inFlight) return;
    if (this.pendingFinal) {
      const job = this.pendingFinal;
      this.pendingFinal = null;
      void this.run(job);
      return;
    }
    const step = (this.o.windowSec - this.o.overlapSec) * SR;
    if (this.utterStart >= 0 && this.buffer.length - this.lastEnd >= step) {
      const end = this.buffer.length;
      const job = { start: Math.max(this.utterStart, this.lastEnd - this.o.overlapSec * SR), end, final: false };
      this.lastEnd = end;
      void this.run(job);
    }
  }

  private emit() {
    this.deps.onUpdate(this.merger.state(), { lagging: this.lagging, speaking: this.vad.speaking });
  }

  private async run(job: Job) {
    this.inFlight = true;
    try {
      const sec = (job.end - job.start) / SR;
      if (sec * SR > this.o.minTailSec * SR) {
        this.lagging = sec > this.o.windowSec * 2;
        const audio = this.buffer.read(Math.max(job.start, job.end - 30 * SR), job.end);
        const text = await this.deps.transcribe(audio, Math.min(224, Math.round(16 * sec + 16)));
        if (text) this.merger.push(text);
      }
      if (job.final) this.merger.flush();
    } catch {
      if (job.final) this.merger.flush();
    } finally {
      this.inFlight = false;
      this.emit();
      this.pump();
    }
  }
}
