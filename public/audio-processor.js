// Downmixes input to mono and posts batched Float32 frames to the main thread.
class AudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.batch = new Float32Array(2048);
    this.filled = 0;
  }

  process(inputs) {
    const channels = inputs[0];
    if (!channels || channels.length === 0) return true;
    const frames = channels[0].length;
    for (let i = 0; i < frames; i++) {
      let sum = 0;
      for (let c = 0; c < channels.length; c++) sum += channels[c][i];
      this.batch[this.filled++] = sum / channels.length;
      if (this.filled === this.batch.length) {
        const out = this.batch;
        this.port.postMessage(out, [out.buffer]);
        this.batch = new Float32Array(2048);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor("audio-processor", AudioProcessor);
