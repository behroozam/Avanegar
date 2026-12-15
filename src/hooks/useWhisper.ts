import { useCallback, useEffect, useRef, useState } from "react";
import type { BackendConfig, WordChunk, WorkerRequest, WorkerResponse } from "../workers/protocol";

export interface Transcription {
  text: string;
  words?: WordChunk[];
}

export type ModelState = "idle" | "loading" | "ready" | "error";

export interface WhisperApi {
  state: ModelState;
  config: BackendConfig | null;
  loadMs: number;
  progress: { loaded: number; total: number };
  message: string;
  error: string | null;
  webgpu: boolean | null;
  fallbackReason?: string;
  load: () => void;
  transcribe: (audio: Float32Array, maxNewTokens?: number) => Promise<string | null>;
  transcribeWords: (audio: Float32Array, maxNewTokens?: number) => Promise<Transcription | null>;
}

export function useWhisper(): WhisperApi {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, (t: Transcription | null) => void>());
  const nextId = useRef(1);
  const files = useRef<Record<string, { loaded: number; total: number }>>({});
  const [state, setState] = useState<ModelState>("idle");
  const [config, setConfig] = useState<BackendConfig | null>(null);
  const [loadMs, setLoadMs] = useState(0);
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [webgpu, setWebgpu] = useState<boolean | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string>();

  useEffect(() => {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    if (!gpu) setWebgpu(false);
    else gpu.requestAdapter().then((a) => setWebgpu(!!a), () => setWebgpu(false));

    const w = new Worker(new URL("../workers/whisper.worker.ts", import.meta.url), { type: "module" });
    worker.current = w;
    w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const m = ev.data;
      if (m.type === "progress") {
        files.current[m.file] = { loaded: m.loaded, total: m.total };
        const v = Object.values(files.current);
        setProgress({ loaded: v.reduce((s, x) => s + x.loaded, 0), total: v.reduce((s, x) => s + x.total, 0) });
      } else if (m.type === "status") setMessage(m.message);
      else if (m.type === "ready") {
        setConfig(m.config);
        setLoadMs(m.loadMs);
        setFallbackReason(m.fallbackReason);
        setState("ready");
      } else if (m.type === "result") {
        pending.current.get(m.id)?.({ text: m.text, words: m.words });
        pending.current.delete(m.id);
      } else if (m.type === "error") {
        if (m.id !== undefined) {
          pending.current.get(m.id)?.(null);
          pending.current.delete(m.id);
          setError(`خطا در تشخیص گفتار: ${m.message}`);
        } else {
          setState("error");
          setError(m.message);
        }
      }
    };
    return () => w.terminate();
  }, []);

  const send = (m: WorkerRequest) => worker.current?.postMessage(m);

  const load = useCallback(() => {
    setState("loading");
    setError(null);
    void navigator.storage?.persist?.();
    send({ type: "load" });
  }, []);

  const run = useCallback(
    (audio: Float32Array, maxNewTokens: number | undefined, wordTimestamps: boolean) =>
      new Promise<Transcription | null>((resolve) => {
        const id = nextId.current++;
        pending.current.set(id, resolve);
        worker.current?.postMessage(
          { type: "transcribe", id, audio, options: { maxNewTokens, wordTimestamps } } satisfies WorkerRequest,
          [audio.buffer],
        );
      }),
    [],
  );

  const transcribe = useCallback(async (audio: Float32Array, maxNewTokens?: number) => (await run(audio, maxNewTokens, false))?.text ?? null, [run]);
  const transcribeWords = useCallback((audio: Float32Array, maxNewTokens?: number) => run(audio, maxNewTokens, true), [run]);

  return { state, config, loadMs, progress, message, error, webgpu, fallbackReason, load, transcribe, transcribeWords };
}
