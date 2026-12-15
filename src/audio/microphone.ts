export type MicErrorKind = "denied" | "no-device" | "unsupported" | "other";

export class MicError extends Error {
  constructor(
    public kind: MicErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export function resampleLinear(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input;
  const ratio = from / to;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const p = i * ratio;
    const i0 = Math.floor(p);
    const i1 = Math.min(i0 + 1, input.length - 1);
    out[i] = input[i0] + (input[i1] - input[i0]) * (p - i0);
  }
  return out;
}

export interface Microphone {
  stop: () => void;
}

/** Starts capture and delivers 16 kHz mono Float32 chunks. */
export async function startMicrophone(
  onChunk: (pcm: Float32Array) => void,
  onEnded: () => void,
): Promise<Microphone> {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError("unsupported", "Microphone API is unavailable");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (e) {
    const name = (e as DOMException).name;
    if (name === "NotAllowedError" || name === "SecurityError") throw new MicError("denied", "Permission denied");
    if (name === "NotFoundError" || name === "OverconstrainedError") throw new MicError("no-device", "No microphone");
    throw new MicError("other", String((e as Error).message));
  }
  let ctx: AudioContext;
  try {
    ctx = new AudioContext({ sampleRate: 16000 });
  } catch {
    ctx = new AudioContext();
  }
  await ctx.audioWorklet.addModule("/audio-processor.js");
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "audio-processor");
  const rate = ctx.sampleRate;
  node.port.onmessage = (ev: MessageEvent<Float32Array>) => onChunk(resampleLinear(ev.data, rate, 16000));
  source.connect(node);
  const track = stream.getAudioTracks()[0];
  track.onended = () => onEnded();
  return {
    stop: () => {
      track.onended = null;
      node.port.onmessage = null;
      source.disconnect();
      node.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}
