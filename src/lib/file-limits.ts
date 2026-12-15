import type { ProfileId } from "../workers/protocol";

export interface FileLimits {
  maxBytes: number;
  maxSeconds: number;
}

const MB = 1024 * 1024;

/** Phones and the large model on weak devices get tighter limits because decoding needs RAM proportional to length. */
export function limitsFor(touch: boolean, profile: ProfileId | null): FileLimits {
  if (touch) return profile === "large" ? { maxBytes: 150 * MB, maxSeconds: 15 * 60 } : { maxBytes: 200 * MB, maxSeconds: 30 * 60 };
  return { maxBytes: 1024 * MB, maxSeconds: 90 * 60 };
}

export type LimitCheck = { ok: true } | { ok: false; message: string };

const minutes = (s: number) => Math.floor(s / 60);

/** `durationSec` may be null when the browser cannot read it before decoding. */
export function checkFileLimits(size: number, durationSec: number | null, limits: FileLimits): LimitCheck {
  if (size > limits.maxBytes) {
    return {
      ok: false,
      message: `حجم فایل (${Math.ceil(size / MB)} مگابایت) از حد مجاز این دستگاه (${Math.floor(limits.maxBytes / MB)} مگابایت) بیشتر است. یک فایل کوتاه‌تر یا کم‌حجم‌تر انتخاب کنید.`,
    };
  }
  if (durationSec !== null && durationSec > limits.maxSeconds) {
    return {
      ok: false,
      message: `طول فایل (${minutes(durationSec)} دقیقه) از حد مجاز این دستگاه (${minutes(limits.maxSeconds)} دقیقه) بیشتر است. فایل را کوتاه‌تر کنید و دوباره تلاش کنید.`,
    };
  }
  return { ok: true };
}

/** Reads media duration from metadata only, without decoding. Resolves null if unavailable. */
export function probeDuration(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (v: number | null) => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      el.removeAttribute("src");
      resolve(v);
    };
    const timer = setTimeout(() => done(null), 5000);
    el.preload = "metadata";
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => done(null);
    el.src = url;
  });
}

export const MEMORY_MESSAGE =
  "حافظهٔ دستگاه برای پردازش این فایل کافی نبود. متن تولیدشده تا اینجا حفظ شده است؛ یک فایل کوتاه‌تر انتخاب کنید و دوباره تلاش کنید.";
