import { useEffect, useRef, useState } from "react";
import { decodeTo16kMono } from "../audio/decode";
import { wer } from "../lib/wer";
import type { BackendConfig, ProfileId, WorkerRequest, WorkerResponse } from "../workers/protocol";

interface Row {
  label: string;
  value: string;
}

export default function Bench() {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, (r: WorkerResponse) => void>());
  const nextId = useRef(1);
  const [log, setLog] = useState<string[]>([]);
  const [ready, setReady] = useState<{ profile: ProfileId; config: BackendConfig; loadMs: number; fallbackReason?: string } | null>(null);
  const [progress, setProgress] = useState<Record<string, { loaded: number; total: number }>>({});
  const [text, setText] = useState("");
  const [reference, setReference] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [force, setForce] = useState<string>("auto");
  const [profile, setProfile] = useState<ProfileId>("large");
  const [wordTs, setWordTs] = useState(false);
  const [words, setWords] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [audio, setAudio] = useState<Float32Array | null>(null);

  const addLog = (m: string) => setLog((l) => [...l.slice(-30), m]);

  useEffect(() => {
    const w = new Worker(new URL("../workers/whisper.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = w;
    w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const m = ev.data;
      if (m.type === "progress") setProgress((p) => ({ ...p, [m.file]: { loaded: m.loaded, total: m.total } }));
      else if (m.type === "status") addLog(m.message);
      else if (m.type === "ready") setReady({ profile: m.profile, config: m.config, loadMs: m.loadMs, fallbackReason: m.fallbackReason });
      else if (m.type === "error") {
        addLog(`ERROR(${m.kind}): ${m.message}`);
        if (m.id !== undefined) pending.current.get(m.id)?.(m);
      } else if (m.type === "result") pending.current.get(m.id)?.(m);
    };
    return () => w.terminate();
  }, []);

  const send = (m: WorkerRequest, transfer: Transferable[] = []) => workerRef.current?.postMessage(m, transfer);

  const load = () => {
    const forced: BackendConfig | undefined =
      force === "auto"
        ? undefined
        : force === "wasm"
          ? { device: "wasm", dtype: "q8" }
          : { device: "webgpu", dtype: force as "q4f16" | "q4" };
    send({ type: "load", profile, force: forced });
  };

  const transcribe = (a: Float32Array) =>
    new Promise<Extract<WorkerResponse, { type: "result" | "error" }>>((resolve) => {
      const id = nextId.current++;
      pending.current.set(id, (r) => resolve(r as never));
      send({ type: "transcribe", id, audio: a.slice(), options: { wordTimestamps: wordTs } }, []);
    });

  const run = async (windowSec: number | null) => {
    if (!audio) return;
    const a = windowSec ? audio.subarray(0, Math.floor(windowSec * 16000)) : audio;
    const dur = a.length / 16000;
    const r = await transcribe(a);
    if (r.type === "error") return;
    setText(r.text);
    setWords(r.words ? r.words.map((w) => `${w.text}[${w.start.toFixed(2)}-${w.end.toFixed(2)}]`).join(" ") : "");
    const next: Row[] = [
      { label: "backend", value: ready ? `${ready.config.device}/${ready.config.dtype}` : "?" },
      { label: "load time", value: ready ? `${(ready.loadMs / 1000).toFixed(1)} s` : "?" },
      { label: "audio length", value: `${dur.toFixed(1)} s` },
      { label: "inference latency", value: `${(r.inferMs / 1000).toFixed(2)} s` },
      { label: "real-time factor", value: (r.inferMs / 1000 / dur).toFixed(2) },
    ];
    if (reference.trim()) next.push({ label: "WER", value: `${(wer(reference, r.text) * 100).toFixed(1)} %` });
    setRows(next);
    setHistory((h) => [...h, `${dur.toFixed(1)}s audio, ts=${wordTs}: ${(r.inferMs / 1000).toFixed(2)} s`]);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const a = await decodeTo16kMono(f);
    setAudio(a);
    addLog(`Audio decoded: ${(a.length / 16000).toFixed(1)} s`);
  };

  const totalLoaded = Object.values(progress).reduce((s, p) => s + p.loaded, 0);
  const totalSize = Object.values(progress).reduce((s, p) => s + p.total, 0);

  return (
    <div dir="ltr" style={{ fontFamily: "monospace", padding: 16, maxWidth: 900 }}>
      <h2>Model validation / benchmark</h2>
      <p>
        <select value={profile} onChange={(e) => setProfile(e.target.value as ProfileId)}>
          <option value="large">large</option>
          <option value="lite">lite</option>
        </select>{" "}
        <select value={force} onChange={(e) => setForce(e.target.value)}>
          <option value="auto">auto</option>
          <option value="q4f16">webgpu q4f16</option>
          <option value="q4">webgpu q4</option>
          <option value="wasm">wasm q8</option>
        </select>{" "}
        <button onClick={load}>Load model</button>{" "}
        {totalSize > 0 && `${(totalLoaded / 1e6).toFixed(0)} / ${(totalSize / 1e6).toFixed(0)} MB`}
        {ready && ` — ready: ${ready.profile} ${ready.config.device}/${ready.config.dtype} (${(ready.loadMs / 1000).toFixed(1)} s)`}
        {ready?.fallbackReason && ` fallback: ${ready.fallbackReason}`}
      </p>
      <p>
        <input type="file" accept="audio/*" onChange={(e) => onFile(e.target.files?.[0])} />{" "}
        <label>
          <input type="checkbox" checked={wordTs} onChange={(e) => setWordTs(e.target.checked)} /> word timestamps
        </label>
      </p>
      <p>
        <button disabled={!ready || !audio} onClick={() => run(null)}>Transcribe full</button>{" "}
        <button disabled={!ready || !audio} onClick={() => run(4)}>Transcribe first 4 s</button>
      </p>
      <textarea
        dir="rtl"
        placeholder="Reference transcript (optional, for WER)"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        style={{ width: "100%", height: 60 }}
      />
      <div dir="rtl" data-testid="bench-text" style={{ fontSize: 20, margin: "12px 0" }}>{text}</div>
      {words && <div dir="rtl" style={{ fontSize: 12 }}>{words}</div>}
      <table>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <pre data-testid="history">{history.join("\n")}</pre>
      <pre>{log.join("\n")}</pre>
    </div>
  );
}
