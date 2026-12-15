import { useEffect, useMemo, useState } from "react";
import { parseSrt, type Cue } from "../lib/srt";
import { wer } from "../lib/wer";
import SubtitledVideo from "./SubtitledVideo";
import { Rosette } from "./Persepolis";

const BASE = "/samples/";

interface Props {
  ready: boolean;
  onTryVideo: (f: File) => void;
  onTryVoice: (f: File) => void;
}

async function fetchFile(name: string, type: string): Promise<File> {
  const res = await fetch(BASE + name);
  return new File([await res.blob()], name, { type });
}

export default function Samples({ ready, onTryVideo, onTryVoice }: Props) {
  const [cues, setCues] = useState<Cue[]>([]);
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([fetch(BASE + "sample.srt").then((r) => r.text()), fetch(BASE + "reference.txt").then((r) => r.text())])
      .then(([srt, ref]) => {
        setCues(parseSrt(srt));
        setReference(ref.trim());
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  const output = useMemo(() => cues.map((c) => c.text).join(" "), [cues]);
  const accuracy = useMemo(() => (output && reference ? Math.max(0, 1 - wer(reference, output)) * 100 : null), [output, reference]);

  return (
    <section className="card samples">
      <div className="toolbar">
        <h2><Rosette size={22} /> نمونه‌ها</h2>
      </div>
      <p className="hint">
        این ضبط نمونه از یک گوینده فارسی است؛ شامل زبان رسمی و محاوره، اصطلاحات انگلیسی و عدد. زیرنویس زیر را همین مدل،
        روی یک لپ‌تاپ معمولی (بدون کارت گرافیک جدا) ساخته است.
      </p>

      <h3>ویدیوی نمونه با زیرنویس</h3>
      {failed && <p className="hint warn">فایل‌های نمونه پیدا نشد.</p>}
      {loading && <p className="hint">در حال بارگذاری نمونه…</p>}
      {!loading && !failed && (
        <SubtitledVideo
          src={BASE + "sample.mp4"}
          cues={cues}
          actions={
            <div className="actions" style={{ marginTop: 12 }}>
              <a className="btn primary" href={BASE + "sample.srt"} download="sample.srt">دانلود SRT نمونه</a>
              <button
                className="btn"
                disabled={!ready}
                title={ready ? "" : "ابتدا مدل را بارگذاری کنید"}
                onClick={async () => onTryVideo(await fetchFile("sample.mp4", "video/mp4"))}
              >
                ساخت زیرنویس این ویدیو روی دستگاه من
              </button>
            </div>
          }
        />
      )}

      <h3>صدای نمونه</h3>
      <audio controls src={BASE + "sample.wav"} />
      <div className="actions" style={{ marginTop: 10 }}>
        <button
          className="btn"
          disabled={!ready}
          title={ready ? "" : "ابتدا مدل را بارگذاری کنید"}
          onClick={async () => onTryVoice(await fetchFile("sample.wav", "audio/wav"))}
        >
          تبدیل این صدا به متن روی دستگاه من
        </button>
      </div>

      {accuracy !== null && (
        <>
          <h3>مقایسه با متن اصلی</h3>
          <div className="score">
            <span className="num">{accuracy.toFixed(0)}٪</span>
            <span>دقت واژه‌ای نسبت به متن اصلی (۱۰۰٪ منهای نرخ خطای واژه)</span>
          </div>
          <div className="compare">
            <div>
              <h4>متن اصلی</h4>
              <p dir="rtl">{reference}</p>
            </div>
            <div>
              <h4>خروجی مدل</h4>
              <p dir="rtl">{output}</p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
