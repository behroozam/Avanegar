const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

interface Props {
  ready: boolean;
  recording: boolean;
  seconds: number;
  speaking: boolean;
  lagging: boolean;
  onToggle: () => void;
}

export default function Recorder({ ready, recording, seconds, speaking, lagging, onToggle }: Props) {
  return (
    <div className="recorder">
      <button
        className={`mic ${recording ? "on" : ""} ${speaking ? "speaking" : ""}`}
        onClick={onToggle}
        disabled={!ready && !recording}
        aria-pressed={recording}
        aria-label={recording ? "توقف ضبط" : "شروع ضبط"}
      >
        {recording ? (
          <svg viewBox="0 0 24 24" width="36" height="36"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        )}
      </button>
      <div className="rec-info">
        <span className={`dot ${recording ? "live" : ""}`} />
        <strong>{recording ? (speaking ? "در حال شنیدن…" : "در حال ضبط") : "آماده"}</strong>
        <span dir="ltr" className="timer">{fmt(seconds)}</span>
      </div>
      {!ready && !recording && <p className="hint">ابتدا مدل را بارگذاری کنید.</p>}
      {recording && <p className="hint">هنگام ضبط، صفحه را باز و صفحه‌نمایش را روشن نگه دارید.</p>}
      {lagging && <p className="hint warn">پردازش از گفتار عقب است؛ ممکن است متن با تأخیر بیاید.</p>}
    </div>
  );
}
