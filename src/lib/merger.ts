const key = (w: string) => w.replace(/[\u200c.,!?;:،؛؟«»"'()…-]/g, "");
const tokens = (t: string) => t.split(/\s+/).filter(Boolean);

/** Collapses runs of an n-gram (n<=4) repeated more than `max` times in a row. */
export function collapseRepeats(text: string, max = 3): string {
  let w = tokens(text);
  for (let n = 1; n <= 4; n++) {
    const out: string[] = [];
    let i = 0;
    while (i < w.length) {
      let reps = 1;
      while (
        i + (reps + 1) * n <= w.length &&
        w.slice(i, i + n).every((x, j) => key(x) === key(w[i + reps * n + j]))
      )
        reps++;
      if (reps > max) {
        out.push(...w.slice(i, i + n));
        i += reps * n;
      } else {
        out.push(w[i++]);
      }
    }
    w = out;
  }
  return w.join(" ");
}

export interface TranscriptState {
  committed: string;
  partial: string;
}

/** Merges overlapping window results into committed and partial text. */
export class TranscriptMerger {
  private committed: string[] = [];
  private partial: string[] = [];

  push(text: string): TranscriptState {
    const incoming = tokens(collapseRepeats(text));
    if (incoming.length === 0) return this.state();
    const tail = [...this.committed, ...this.partial];
    let k = 0;
    for (let n = Math.min(8, tail.length, incoming.length); n > 0; n--) {
      if (tail.slice(tail.length - n).every((w, i) => key(w) === key(incoming[i]))) {
        k = n;
        break;
      }
    }
    let fresh = incoming.slice(k);
    // A word cut at the previous window edge is replaced by its complete form.
    if (k === 0 && tail.length > 0) {
      const last = key(tail[tail.length - 1]);
      const first = key(incoming[0]);
      if (last.length > 1 && first.length > last.length && first.startsWith(last)) {
        if (this.partial.length > 0) this.partial.pop();
        else this.committed.pop();
      }
    }
    this.committed.push(...this.partial);
    this.partial = fresh;
    return this.state();
  }

  flush(): TranscriptState {
    this.committed.push(...this.partial);
    this.partial = [];
    return this.state();
  }

  reset(): void {
    this.committed = [];
    this.partial = [];
  }

  state(): TranscriptState {
    return { committed: this.committed.join(" "), partial: this.partial.join(" ") };
  }
}
