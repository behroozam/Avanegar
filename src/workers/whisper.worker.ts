/// <reference lib="webworker" />
import { env, pipeline } from "@huggingface/transformers";
import {
  MODEL_ID,
  type BackendConfig,
  type ErrorKind,
  type WordChunk,
  type WorkerRequest,
  type WorkerResponse,
} from "./protocol";
import { opfsAvailable, opfsCache } from "./opfs-cache";

env.allowLocalModels = false;
if (opfsAvailable()) {
  env.useCustomCache = true;
  env.customCache = opfsCache;
} else {
  env.useBrowserCache = true;
}
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = {
    mjs: "/ort/ort-wasm-simd-threaded.asyncify.mjs",
    wasm: "/ort/ort-wasm-simd-threaded.asyncify.wasm",
  };
}

const post = (msg: WorkerResponse) => self.postMessage(msg);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let asr: any = null;
let activeConfig: BackendConfig | null = null;
let queue: Promise<void> = Promise.resolve();

async function detectConfig(): Promise<BackendConfig> {
  const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
  if (gpu) {
    try {
      const adapter = await gpu.requestAdapter();
      if (adapter) {
        return { device: "webgpu", dtype: adapter.features.has("shader-f16") ? "q4f16" : "q4" };
      }
    } catch {
      // fall through to WASM
    }
  }
  return { device: "wasm", dtype: "q8" };
}

function classify(e: unknown): ErrorKind {
  const m = String((e as Error)?.message ?? e).toLowerCase();
  return /out of memory|oom|allocation|device.?lost|memory/.test(m) ? "gpu-oom" : "load";
}

function createPipeline(config: BackendConfig) {
  const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status === "progress" && p.file) {
      post({ type: "progress", file: p.file, loaded: p.loaded ?? 0, total: p.total ?? 0 });
    }
  };
  return pipeline("automatic-speech-recognition", MODEL_ID, {
    device: config.device,
    dtype: { encoder_model: config.dtype, decoder_model_merged: config.dtype },
    progress_callback,
  });
}

async function load(force?: BackendConfig) {
  if (asr) {
    post({ type: "ready", config: activeConfig!, loadMs: 0 });
    return;
  }
  const t0 = performance.now();
  let config = force ?? (await detectConfig());
  let fallbackReason: string | undefined;
  try {
    post({ type: "status", message: `Loading model (${config.device}/${config.dtype})` });
    asr = await createPipeline(config);
  } catch (e) {
    if (config.device === "wasm") {
      post({ type: "error", kind: classify(e), message: String((e as Error)?.message ?? e) });
      return;
    }
    fallbackReason = String((e as Error)?.message ?? e);
    config = { device: "wasm", dtype: "q8" };
    post({ type: "status", message: `WebGPU failed, falling back to WASM: ${fallbackReason}` });
    try {
      asr = await createPipeline(config);
    } catch (e2) {
      post({ type: "error", kind: classify(e2), message: String((e2 as Error)?.message ?? e2) });
      return;
    }
  }
  activeConfig = config;
  post({ type: "ready", config, loadMs: performance.now() - t0, fallbackReason });
}

async function transcribe(id: number, audio: Float32Array, wordTimestamps?: boolean, maxNewTokens?: number) {
  if (!asr) {
    post({ type: "error", id, kind: "inference", message: "Model not loaded" });
    return;
  }
  const t0 = performance.now();
  try {
    const out = await asr(audio, {
      language: "fa",
      task: "transcribe",
      return_timestamps: wordTimestamps ? "word" : false,
      max_new_tokens: maxNewTokens ?? 128,
    });
    const o = Array.isArray(out) ? out[0] : out;
    const words: WordChunk[] | undefined = wordTimestamps
      ? (o.chunks ?? []).map((c: { text: string; timestamp: [number, number | null] }) => ({
          text: c.text,
          start: c.timestamp[0],
          end: c.timestamp[1] ?? c.timestamp[0],
        }))
      : undefined;
    post({ type: "result", id, text: String(o.text ?? "").trim(), words, inferMs: performance.now() - t0 });
  } catch (e) {
    post({ type: "error", id, kind: "inference", message: String((e as Error)?.message ?? e) });
  }
}

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  // Serialise all work so only one inference runs at a time.
  queue = queue.then(async () => {
    if (msg.type === "load") await load(msg.force);
    else if (msg.type === "transcribe")
      await transcribe(msg.id, msg.audio, msg.options?.wordTimestamps, msg.options?.maxNewTokens);
    else if (msg.type === "dispose") {
      await asr?.dispose?.();
      asr = null;
      activeConfig = null;
    }
  });
};
