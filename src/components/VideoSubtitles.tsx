import { useEffect, useRef, useState } from "react";
import { decodeTo16kMono, MemoryLimitError } from "../audio/decode";
import { splitRanges } from "../audio/split";
import { speechSpan } from "../audio/span";
import { checkFileLimits, MEMORY_MESSAGE, probeDuration, type FileLimits } from "../lib/file-limits";
import type { Transcription } from "../hooks/useWhisper";
import { buildCues, estimateWords, offsetWords, toSrt, toVtt, type Cue } from "../lib/srt";
import type { WordChunk } from "../workers/protocol";
import SubtitledVideo from "./SubtitledVideo";
import { Rosette } from "./Persepolis";

interface Props {
  ready: boolean;
  transcribeWords: (audio: Float32Array, maxNewTokens?: number) => Promise<Transcription | null>;
  limits: FileLimits;
  onError: (m: string) => void;
  /** A file handed over from the samples tab; processing starts as soon as the model is ready. */
  incoming?: File | null;
  onIncomingHandled?: () => void;
}

export default function VideoSubtitles({ ready, transcribeWords, limits, onError, incoming, onIncomingHandled }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [cues, setCues] = useState<Cue[]>([]);
  const cancel = useRef(false);
  const estimated = useRef(false);
  const [isEstimated, setIsEstimated] = useState(false);

  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const pick = (f: File) => {
    setFile(f);
    setCues([]);
  };

  const generate = async (f: File | null = file) => {
    if (!f) return;
    cancel.current = false;
    estimated.current = false;
    setIsEstimated(false);
    setBusy(true);
    setCues([]);
    try {
      setProgress("در حال بررسی فایل…");
      const check = checkFileLimits(f.size, await probeDuration(f), limits);
      if (!check.ok) {
        onError(check.message);
        return;
      }
      setProgress("در حال استخراج صدا از ویدیو…");
      const pcm = await decodeTo16kMono(f);
      const ranges = splitRanges(pcm);
      const words: WordChunk[] = [];
      let offset = 0;
      for (let i = 0; i < ranges.length; i++) {
        if (cancel.current) break;
        setProgress(`در حال تشخیص گفتار و زمان‌بندی… ${i + 1} از ${ranges.length}`);
        const part = pcm.slice(ranges[i][0], ranges[i][1]);
        const len = part.length / 16000;
        const span = speechSpan(part);
        const r = await transcribeWords(part, 224);
        if (r?.words) words.push(...offsetWords(r.words, offset, len));
        else if (r?.text) {
          // This model has no word timestamps, so spread the words over the speech part of the chunk.
          estimated.current = true;
          words.push(...offsetWords(estimateWords(r.text, span[0], span[1]), offset, len));
        }
        if (r) setCues(buildCues(words));
        offset += len;
      }
    } catch (e) {
      onError(
        e instanceof MemoryLimitError
          ? MEMORY_MESSAGE
          : `ساخت زیرنویس ناموفق بود: ${(e as Error).message}. ممکن است قالب این فایل پشتیبانی نشود.`,
      );
    } finally {
      setIsEstimated(estimated.current);
      setBusy(false);
      setProgress("");
    }
  };

  useEffect(() => {
    if (incoming && ready && !busy) {
      pick(incoming);
      onIncomingHandled?.();
      void generate(incoming);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming, ready]);

  const download = (content: string, name: string, type: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + content], { type: `${type};charset=utf-8` }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const base = file?.name.replace(/\.[^.]+$/, "") ?? "subtitles";

  return (
    <section className="card video">
      <input
        ref={input}
        type="file"
        accept="video/*,audio/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) pick(f);
          e.target.value = "";
        }}
      />
      <div className="toolbar">
        <h2><Rosette size={22} /> زیرنویس ویدیو</h2>
        <div className="actions">
          <button className="btn" onClick={() => input.current?.click()} disabled={busy}>انتخاب ویدیو</button>
          <button className="btn primary" onClick={() => void generate()} disabled={!ready || !file || busy}>
            ساخت زیرنویس
          </button>
          {busy && <button className="btn ghost" onClick={() => (cancel.current = true)}>توقف</button>}
        </div>
      </div>

      {!file && <p className="hint">یک فایل ویدیویی انتخاب کنید تا با همان مدل، زیرنویس SRT با زمان‌بندی دقیق ساخته شود. همه‌چیز روی دستگاه شما انجام می‌شود.</p>}
      {file && !ready && <p className="hint">ابتدا مدل را بارگذاری کنید.</p>}
      {busy && <p className="hint">{progress}</p>}
      {isEstimated && cues.length > 0 && <p className="hint warn">مدل سبک زمان کلمات را نمی‌دهد؛ زمان‌بندی زیرنویس‌ها تقریبی است و ممکن است چند ثانیه جابه‌جا باشد.</p>}

      {url && (
        <SubtitledVideo
          src={url}
          cues={cues}
          actions={
            cues.length > 0 && (
              <div className="actions" style={{ marginTop: 12 }}>
                <button className="btn primary" onClick={() => download(toSrt(cues), `${base}.srt`, "application/x-subrip")}>
                  دانلود SRT
                </button>
                <button className="btn" onClick={() => download(toVtt(cues), `${base}.vtt`, "text/vtt")}>دانلود VTT</button>
                <span className="hint">{cues.length} زیرنویس</span>
              </div>
            )
          }
        />
      )}
    </section>
  );
}
