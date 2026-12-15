/** Rolling buffer addressed by absolute sample index. */
export class RingBuffer {
  private data: Float32Array;
  private total = 0;

  constructor(private capacity: number) {
    this.data = new Float32Array(capacity);
  }

  get length(): number {
    return this.total;
  }

  get oldest(): number {
    return Math.max(0, this.total - this.capacity);
  }

  write(chunk: Float32Array): void {
    for (let i = 0; i < chunk.length; i++) this.data[(this.total + i) % this.capacity] = chunk[i];
    this.total += chunk.length;
  }

  read(start: number, end: number): Float32Array {
    const s = Math.max(start, this.oldest);
    const e = Math.min(end, this.total);
    const out = new Float32Array(Math.max(0, e - s));
    for (let i = 0; i < out.length; i++) out[i] = this.data[(s + i) % this.capacity];
    return out;
  }
}
