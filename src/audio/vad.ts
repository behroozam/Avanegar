export type VadEvent = { type: "start" | "end"; index: number };

export interface VadOptions {
  sampleRate: number;
  frameMs: number;
  minRms: number;
  noiseRatio: number;
  onsetFrames: number;
  hangoverMs: number;
  preRollMs: number;
}

const DEFAULTS: VadOptions = {
  sampleRate: 16000,
  frameMs: 30,
  minRms: 0.012,
  noiseRatio: 3,
  onsetFrames: 3,
  hangoverMs: 700,
  preRollMs: 300,
};

/** Energy-based voice activity detector with adaptive noise floor and hysteresis. */
export class EnergyVad {
  private o: VadOptions;
  private frameSize: number;
  private rest = new Float32Array(0);
  private consumed = 0;
  private noise = 0.004;
  private speechRun = 0;
  private silenceRun = 0;
  speaking = false;

  constructor(opts: Partial<VadOptions> = {}) {
    this.o = { ...DEFAULTS, ...opts };
    this.frameSize = Math.round((this.o.sampleRate * this.o.frameMs) / 1000);
  }

  push(samples: Float32Array): VadEvent[] {
    const events: VadEvent[] = [];
    const all = new Float32Array(this.rest.length + samples.length);
    all.set(this.rest);
    all.set(samples, this.rest.length);
    let pos = 0;
    while (pos + this.frameSize <= all.length) {
      let sum = 0;
      for (let i = 0; i < this.frameSize; i++) sum += all[pos + i] * all[pos + i];
      const rms = Math.sqrt(sum / this.frameSize);
      const frameStart = this.consumed;
      const loud = rms > Math.max(this.o.minRms, this.noise * this.o.noiseRatio);
      if (!this.speaking) {
        if (!loud) {
          this.noise = this.noise * 0.95 + rms * 0.05;
          this.speechRun = 0;
        } else if (++this.speechRun >= this.o.onsetFrames) {
          this.speaking = true;
          this.silenceRun = 0;
          const back = (this.speechRun - 1) * this.frameSize + (this.o.preRollMs * this.o.sampleRate) / 1000;
          events.push({ type: "start", index: Math.max(0, frameStart - back) });
        }
      } else if (loud) {
        this.silenceRun = 0;
      } else if (++this.silenceRun * this.o.frameMs >= this.o.hangoverMs) {
        this.speaking = false;
        this.speechRun = 0;
        events.push({ type: "end", index: frameStart + this.frameSize });
      }
      this.consumed += this.frameSize;
      pos += this.frameSize;
    }
    this.rest = all.slice(pos);
    return events;
  }

  /** Ends the current utterance immediately (e.g. when recording stops). */
  forceEnd(): VadEvent | null {
    if (!this.speaking) return null;
    this.speaking = false;
    this.speechRun = 0;
    return { type: "end", index: this.consumed };
  }
}
