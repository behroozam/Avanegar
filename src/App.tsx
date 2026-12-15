import { useCallback, useEffect, useRef, useState } from "react";
import Bench from "./components/Bench";
import ModelStatus from "./components/ModelStatus";
import Recorder from "./components/Recorder";
import Transcript from "./components/Transcript";
import Upload from "./components/Upload";
import Samples from "./components/Samples";
import Faq from "./components/Faq";
import { Column, Frieze, PersepolisDefs, Rosette } from "./components/Persepolis";
import VideoSubtitles from "./components/VideoSubtitles";
import { LiveTranscriber } from "./audio/live";
import { decodeTo16kMono, MemoryLimitError } from "./audio/decode";
import { splitRanges } from "./audio/split";
import { checkFileLimits, limitsFor, MEMORY_MESSAGE, probeDuration } from "./lib/file-limits";
import { keepScreenOn, watchPageHidden } from "./audio/lifecycle";
import { MicError, startMicrophone, type Microphone } from "./audio/microphone";
import { useWhisper } from "./hooks/useWhisper";
import { normalizePersian } from "./lib/persian-normalizer";
import "./styles.css";

const join = (a: string, b: string) => (!a || /\s$/.test(a) ? a + b : `${a} ${b}`);

const micMessage = (e: unknown) => {
  if (e instanceof MicError) {
    if (e.kind === "denied") return "دسترسی به میکروفون رد شد. از آیکون قفل کنار آدرس مرورگر، میکروفون را مجاز کنید و دوباره تلاش کنید. تبدیل فایل صوتی همچنان در دسترس است.";
    if (e.kind === "no-device") return "میکروفونی پیدا نشد. یک میکروفون وصل کنید و دوباره تلاش کنید.";
    if (e.kind === "unsupported") return "این مرورگر از میکروفون پشتیبانی نمی‌کند. از Chrome یا Edge استفاده کنید.";
  }
  return `خطا در راه‌اندازی میکروفون: ${(e as Error)?.message ?? e}`;
};

export default function App() {
  if (location.hash === "#/bench") return <Bench />;
  return <Dashboard />;
}

function Dashboard() {
  const w = useWhisper();
  const [text, setText] = useState("");
  const [partial, setPartial] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [lagging, setLagging] = useState(false);
  const [tab, setTab] = useState<"samples" | "voice" | "video">("samples");
  const [incomingVideo, setIncomingVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileProgress, setFileProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mic = useRef<Microphone | null>(null);
  const live = useRef<LiveTranscriber | null>(null);
  const appended = useRef("");
  const guards = useRef<(() => void)[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!recording) return;
    const t0 = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - t0) / 1000)), 250);
    return () => clearInterval(id);
  }, [recording]);

  const transcribe = w.transcribe;

  const stop = useCallback(async () => {
    guards.current.forEach((off) => off());
    guards.current = [];
    mic.current?.stop();
    mic.current = null;
    setRecording(false);
    await live.current?.stop();
    setSpeaking(false);
  }, []);

  const start = async () => {
    setError(null);
    setSeconds(0);
    appended.current = "";
    const lt = new LiveTranscriber({
      transcribe: (audio, maxTokens) => transcribe(audio, maxTokens),
      onUpdate: (s, info) => {
        const committed = normalizePersian(s.committed);
        if (committed.startsWith(appended.current)) {
          const add = committed.slice(appended.current.length).trim();
          if (add) setText((t) => join(t, add));
          appended.current = committed;
        }
        setPartial(normalizePersian(s.partial));
        setLagging(info.lagging);
        setSpeaking(info.speaking);
      },
    });
    live.current = lt;
    try {
      mic.current = await startMicrophone(
        (pcm) => {
          lt.push(pcm);
        },
        () => {
          setError("میکروفون قطع شد.");
          void stop();
        },
      );
      setRecording(true);
      setNotice(null);
      guards.current.push(
        watchPageHidden(() => {
          setNotice("ضبط متوقف شد چون صفحه به پس‌زمینه رفت. متن تا این لحظه حفظ شده است؛ برای ادامه دوباره ضبط را شروع کنید.");
          void stop();
        }),
      );
      void keepScreenOn().then((off) => {
        if (mic.current) guards.current.push(off);
        else off();
      });
    } catch (e) {
      setError(micMessage(e));
    }
  };

  const onFile = async (f: File) => {
    setError(null);
    setBusy(true);
    try {
      setFileProgress("در حال بررسی فایل…");
      const check = checkFileLimits(f.size, await probeDuration(f), limitsFor(w.touch, w.profile));
      if (!check.ok) {
        setError(check.message);
        return;
      }
      setFileProgress("در حال خواندن فایل…");
      const pcm = await decodeTo16kMono(f);
      const ranges = splitRanges(pcm);
      const total = ranges.length;
      for (let i = 0; i < total; i++) {
        setFileProgress(`در حال تبدیل… ${i + 1} از ${total}`);
        const out = await transcribe(pcm.slice(ranges[i][0], ranges[i][1]), 224);
        if (out) setText((t) => join(t, normalizePersian(out)));
      }
    } catch (e) {
      setError(e instanceof MemoryLimitError ? MEMORY_MESSAGE : `فایل پردازش نشد: ${(e as Error).message}`);
    } finally {
      setBusy(false);
      setFileProgress("");
    }
  };

  const ready = w.state === "ready";
  const shownError = error ?? w.error;

  return (
    <main className="app">
      <PersepolisDefs />
      <Column className="col col-l" />
      <Column className="col col-r" />
      <header>
        <img className="emblem" src={`${import.meta.env.BASE_URL}Faravahar_Emblem.svg`} width={300} alt="نقش فروهر" />
        <div className="title">
          <Rosette size={34} />
          <div>
            <h1>آوانگار</h1>
            <p>تایپ صوتی و زیرنویس فارسی، بدون سرور، روی دستگاه خودتان</p>
          </div>
        </div>
      </header>
      <Frieze />

      <ModelStatus w={w} />

      {shownError && (
        <div className="error" role="alert">
          <span>{shownError}</span>
          <button onClick={() => setError(null)} aria-label="بستن">✕</button>
        </div>
      )}

      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} aria-label="بستن">✕</button>
        </div>
      )}

      <nav className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "samples"} className={tab === "samples" ? "on" : ""} onClick={() => setTab("samples")}>
          نمونه‌ها
        </button>
        <button role="tab" aria-selected={tab === "voice"} className={tab === "voice" ? "on" : ""} onClick={() => setTab("voice")}>
          تایپ صوتی
        </button>
        <button role="tab" aria-selected={tab === "video"} className={tab === "video" ? "on" : ""} onClick={() => setTab("video")}>
          زیرنویس ویدیو
        </button>
      </nav>

      {tab === "samples" && (
        <Samples
          ready={ready}
          onTryVideo={(f) => {
            setIncomingVideo(f);
            setTab("video");
          }}
          onTryVoice={(f) => {
            setTab("voice");
            void onFile(f);
          }}
        />
      )}

      {tab === "video" && (
        <VideoSubtitles
          ready={ready}
          transcribeWords={w.transcribeWords}
          limits={limitsFor(w.touch, w.profile)}
          onError={setError}
          incoming={incomingVideo}
          onIncomingHandled={() => setIncomingVideo(null)}
        />
      )}

      {tab === "voice" && (<>
      <section className="card controls">
        <Recorder
          ready={ready && !busy}
          recording={recording}
          seconds={seconds}
          speaking={speaking}
          lagging={lagging}
          onToggle={() => (recording ? void stop() : void start())}
        />
        <div className="or">یا</div>
        <Upload ready={ready && !recording} busy={busy} progress={fileProgress} onFile={onFile} />
      </section>

      <Transcript
        text={text}
        partial={partial}
        onChange={setText}
        onClear={() => {
          setText("");
          setPartial("");
          appended.current = "";
          live.current?.reset();
        }}
      />
      </>)}

      <Faq />

      <Frieze rosettes />
      <footer>مدل‌ها: whisper-large-v3-turbo-persian (CC-BY-4.0) و whisper-base-persian (Apache-2.0) · پردازش روی دستگاه شما انجام می‌شود</footer>
    </main>
  );
}
