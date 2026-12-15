import type { WhisperApi } from "../hooks/useWhisper";

const mb = (n: number) => (n / 1e6).toFixed(0);

export default function ModelStatus({ w }: { w: WhisperApi }) {
  const pct = w.progress.total ? Math.min(100, (w.progress.loaded / w.progress.total) * 100) : 0;
  return (
    <section className="card status">
      <div className="chips">
        <span className={`chip ${w.webgpu ? "ok" : w.webgpu === false ? "warn" : ""}`}>
          {w.webgpu === null ? "بررسی WebGPU…" : w.webgpu ? "WebGPU فعال" : "WebGPU در دسترس نیست"}
        </span>
        <span className={`chip ${w.state === "ready" ? "ok" : w.state === "error" ? "bad" : ""}`}>
          {w.state === "idle" && "مدل بارگذاری نشده"}
          {w.state === "loading" && (w.progress.total ? "در حال دانلود مدل…" : "در حال آماده‌سازی…")}
          {w.state === "ready" && "مدل آماده است"}
          {w.state === "error" && "خطا در بارگذاری مدل"}
        </span>
        {w.config && (
          <span className="chip">
            {w.config.device === "webgpu" ? "GPU" : "CPU (کندتر)"} · {w.config.dtype}
          </span>
        )}
        <span className="chip lock">🔒 پردازش کاملاً محلی — صدا هرگز ارسال نمی‌شود</span>
      </div>

      {w.state === "loading" && w.progress.total > 0 && (
        <div className="progress" aria-label="پیشرفت دانلود">
          <div style={{ width: `${pct}%` }} />
          <span dir="ltr">
            {mb(w.progress.loaded)} / {mb(w.progress.total)} MB
          </span>
        </div>
      )}

      {(w.state === "idle" || w.state === "error") && (
        <div className="load-row">
          <p>
            برای شروع، مدل تشخیص گفتار فارسی (حدود ۵۶۷ مگابایت) یک بار دانلود و روی دستگاه شما ذخیره می‌شود.
          </p>
          <button className="btn primary" onClick={w.load}>
            {w.state === "error" ? "تلاش دوباره" : "بارگذاری مدل"}
          </button>
        </div>
      )}
      {w.fallbackReason && <p className="note">WebGPU راه‌اندازی نشد؛ از CPU استفاده می‌شود.</p>}
    </section>
  );
}
