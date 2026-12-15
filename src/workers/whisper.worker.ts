/// <reference lib="webworker" />
import { env, pipeline } from "@huggingface/transformers";
import {
  PROFILES,
  type BackendConfig,
  type ErrorKind,
  type ProfileId,
  type WordChunk,
  type WorkerRequest,
  type WorkerResponse,
} from "./protocol";
import { opfsAvailable, selectCache } from "./opfs-cache";

const post = (msg: WorkerResponse) => self.postMessage(msg);

env.allowLocalModels = false;
let cacheWarned = false;
const cache = selectCache({ opfs: opfsAvailable(), cacheStorage: typeof caches !== "undefined" ? caches : undefined }, () => {
  if (cacheWarned) return;
  cacheWarned = true;
  post({ type: "cache-unavailable" });
});
if (cache) {
  env.useCustomCache = true;
  env.customCache = cache;
} else {
  env.useBrowserCache = false;
  post({ type: "cache-unavailable" });
}
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = {
    mjs: "/ort/ort-wasm-simd-threaded.asyncify.mjs",
    wasm: "/ort/ort-wasm-simd-threaded.asyncify.wasm",
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let asr: any = null;
let activeConfig: BackendConfig | null = null;
let activeProfile: ProfileId = "large";
let queue: Promise<void> = Promise.resolve();

async function detectConfig(profile: ProfileId): Promise<BackendConfig> {
  const gpu = !PROFILES[profile].webgpu ? undefined : (navigator as Navigator & { gpu?: GPU }).gpu;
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

function createPipeline(profile: ProfileId, config: BackendConfig) {
  const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status === "progress" && p.file) {
      post({ type: "progress", file: p.file, loaded: p.loaded ?? 0, total: p.total ?? 0 });
    }
  };
  const p = PROFILES[profile];
  return pipeline("automatic-speech-recognition", p.modelId, {
    revision: p.revision,
    device: config.device,
    dtype: { encoder_model: config.dtype, decoder_model_merged: config.dtype },
    progress_callback,
  });
}

async function unload() {
  await asr?.dispose?.();
  asr = null;
  activeConfig = null;
}

async function load(profile: ProfileId, force?: BackendConfig) {
  if (asr && activeProfile === profile) {
    post({ type: "ready", profile, config: activeConfig!, loadMs: 0 });
    return;
  }
  await unload();
  const t0 = performance.now();
  let config = force ?? (await detectConfig(profile));
  let fallbackReason: string | undefined;
  try {
    post({ type: "status", message: `Loading model (${profile}, ${config.device}/${config.dtype})` });
    asr = await createPipeline(profile, config);
  } catch (e) {
    if (config.device === "wasm") {
      post({ type: "error", kind: classify(e), message: String((e as Error)?.message ?? e) });
      return;
    }
    fallbackReason = String((e as Error)?.message ?? e);
    config = { device: "wasm", dtype: "q8" };
    post({ type: "status", message: `WebGPU failed, falling back to WASM: ${fallbackReason}` });
    try {
      asr = await createPipeline(profile, config);
    } catch (e2) {
      post({ type: "error", kind: classify(e2), message: String((e2 as Error)?.message ?? e2) });
      return;
    }
  }
  activeConfig = config;
  activeProfile = profile;
  post({ type: "ready", profile, config, loadMs: performance.now() - t0, fallbackReason });
}

async function transcribe(id: number, audio: Float32Array, wordTimestamps?: boolean, maxNewTokens?: number) {
  if (!asr) {
    post({ type: "error", id, kind: "inference", message: "Model not loaded" });
    return;
  }
  const t0 = performance.now();
  // Models exported without cross-attentions cannot produce word timestamps.
  const wantWords = !!wordTimestamps && PROFILES[activeProfile].wordTimestamps;
  try {
    const out = await asr(audio, {
      language: "fa",
      task: "transcribe",
      return_timestamps: wantWords ? "word" : false,
      max_new_tokens: maxNewTokens ?? 128,
    });
    const o = Array.isArray(out) ? out[0] : out;
    const words: WordChunk[] | undefined = wantWords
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
    if (msg.type === "load") await load(msg.profile, msg.force);
    else if (msg.type === "transcribe")
      await transcribe(msg.id, msg.audio, msg.options?.wordTimestamps, msg.options?.maxNewTokens);
    else if (msg.type === "dispose") await unload();
  });
};
