import { useCallback, useEffect, useRef, useState } from "react";
import { requestPersistentStorage } from "../lib/storage";
import { isTouchDevice, readDeviceSignals, resolveProfile, writeStoredProfile } from "../lib/profile";
import type { BackendConfig, ProfileId, WordChunk, WorkerRequest, WorkerResponse } from "../workers/protocol";

export interface Transcription {
  text: string;
  words?: WordChunk[];
}

export type ModelState = "idle" | "loading" | "ready" | "error";

export interface WhisperApi {
  state: ModelState;
  /** Selected profile (null until device detection finishes). */
  profile: ProfileId | null;
  config: BackendConfig | null;
  loadMs: number;
  progress: { loaded: number; total: number };
  message: string;
  error: string | null;
  webgpu: boolean | null;
  /** False when model files cannot be cached, so they are downloaded again next visit. */
  cacheOk: boolean;
  /** Phone or tablet, used to pick file limits. */
  touch: boolean;
  fallbackReason?: string;
  load: () => void;
  selectProfile: (id: ProfileId) => void;
  transcribe: (audio: Float32Array, maxNewTokens?: number) => Promise<string | null>;
  transcribeWords: (audio: Float32Array, maxNewTokens?: number) => Promise<Transcription | null>;
}

const safeLocalStorage = (): Storage | undefined => {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
};

export function useWhisper(): WhisperApi {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, (t: Transcription | null) => void>());
  const nextId = useRef(1);
  const files = useRef<Record<string, { loaded: number; total: number }>>({});
  const [state, setState] = useState<ModelState>("idle");
  const [profile, setProfile] = useState<ProfileId | null>(null);
  const [config, setConfig] = useState<BackendConfig | null>(null);
  const [loadMs, setLoadMs] = useState(0);
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [webgpu, setWebgpu] = useState<boolean | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string>();
  const [cacheOk, setCacheOk] = useState(true);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    let alive = true;
    void readDeviceSignals().then((sig) => {
      if (!alive) return;
      setWebgpu(sig.webgpu);
      setTouch(isTouchDevice(sig));
      setProfile(resolveProfile(sig, safeLocalStorage()));
    });

    const w = new Worker(new URL("../workers/whisper.worker.ts", import.meta.url), { type: "module" });
    worker.current = w;
    w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const m = ev.data;
      if (m.type === "progress") {
        files.current[m.file] = { loaded: m.loaded, total: m.total };
        const v = Object.values(files.current);
        setProgress({ loaded: v.reduce((s, x) => s + x.loaded, 0), total: v.reduce((s, x) => s + x.total, 0) });
      } else if (m.type === "status") setMessage(m.message);
      else if (m.type === "cache-unavailable") setCacheOk(false);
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
    return () => {
      alive = false;
      w.terminate();
    };
  }, []);

  const send = (m: WorkerRequest) => worker.current?.postMessage(m);

  const load = useCallback(() => {
    setState("loading");
    setError(null);
    void requestPersistentStorage(navigator.storage);
    send({ type: "load", profile: profile ?? "lite" });
  }, [profile]);

  const selectProfile = useCallback((id: ProfileId) => {
    writeStoredProfile(safeLocalStorage(), id);
    setProfile(id);
    files.current = {};
    setProgress({ loaded: 0, total: 0 });
    setConfig(null);
    setError(null);
    setFallbackReason(undefined);
    setState("idle");
    send({ type: "dispose" });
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

  return { state, profile, selectProfile, config, loadMs, progress, message, error, webgpu, cacheOk, touch, fallbackReason, load, transcribe, transcribeWords };
}
