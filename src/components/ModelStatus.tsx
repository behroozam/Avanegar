import type { WhisperApi } from "../hooks/useWhisper";
import { isMeteredConnection } from "../lib/connection";
import { PROFILES, type ProfileId } from "../workers/protocol";

const mb = (n: number) => (n / 1e6).toFixed(0);

const LABELS: Record<ProfileId, { name: string; note: string }> = {
  large: { name: "کامل", note: "دقیق‌ترین نتیجه؛ مناسب کامپیوتر با کارت گرافیک" },
  lite: { name: "سبک", note: "کم‌حجم و سریع‌تر؛ مناسب موبایل، اما دقت کمتری دارد و ممکن است اشتباه بیشتری کند" },
};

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
        {w.config && w.profile && (
          <span className="chip">
            {LABELS[w.profile].name} · {w.config.device === "webgpu" ? "GPU" : "CPU (کندتر)"} · {w.config.dtype}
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

      {w.profile && (
        <div className="profiles" role="radiogroup" aria-label="نوع مدل">
          {(Object.keys(PROFILES) as ProfileId[]).map((id) => (
            <button
              key={id}
              role="radio"
              aria-checked={w.profile === id}
              className={w.profile === id ? "on" : ""}
              disabled={w.state === "loading"}
              onClick={() => {
                if (w.profile === id) return;
                if (w.state === "ready" && !confirm("مدل فعلی از حافظه خارج می‌شود و باید مدل جدید را بارگذاری کنید. ادامه می‌دهید؟")) return;
                w.selectProfile(id);
              }}
            >
              <b>{LABELS[id].name}</b>
              <span dir="ltr">~{mb(PROFILES[id].approxBytes)} MB</span>
            </button>
          ))}
        </div>
      )}

      {(w.state === "idle" || w.state === "error") && w.profile && (
        <div className="load-row">
          <p>
            {LABELS[w.profile].note}. مدل تشخیص گفتار فارسی (حدود {mb(PROFILES[w.profile].approxBytes)} مگابایت) یک بار دانلود و روی دستگاه شما ذخیره می‌شود.
          </p>
          <button
            className="btn primary"
            disabled={!w.profile}
            onClick={() => {
              const size = mb(PROFILES[w.profile!].approxBytes);
              if (isMeteredConnection() && !confirm(`اتصال شما ظاهراً موبایل یا کم‌سرعت است و حدود ${size} مگابایت دانلود می‌شود. ادامه می‌دهید؟`)) return;
              w.load();
            }}
          >
            {w.state === "error" ? "تلاش دوباره" : "بارگذاری مدل"} ({mb(PROFILES[w.profile ?? "lite"].approxBytes)} MB)
          </button>
        </div>
      )}
      {w.state === "ready" && w.config?.device === "wasm" && (
        <p className="note">پردازش روی CPU انجام می‌شود و ممکن است از طول صدا یا ویدیو کندتر باشد؛ پیشرفت هر مرحله نمایش داده می‌شود. مدل سبک ممکن است اشتباه بیشتری هم داشته باشد.</p>
      )}
      {!w.cacheOk && <p className="note">این مرورگر اجازهٔ ذخیرهٔ مدل را نمی‌دهد؛ دفعهٔ بعد مدل دوباره دانلود می‌شود.</p>}
      {w.fallbackReason && <p className="note">WebGPU راه‌اندازی نشد؛ از CPU استفاده می‌شود.</p>}
    </section>
  );
}
