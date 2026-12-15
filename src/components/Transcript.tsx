import { useLayoutEffect, useRef, useState } from "react";

interface Props {
  text: string;
  partial: string;
  onChange: (t: string) => void;
  onClear: () => void;
}

export default function Transcript({ text, partial, onChange, onClear }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const sel = useRef<[number, number] | null>(null);
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  // Keep the caret where the user left it when text is appended programmatically.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && sel.current && document.activeElement === el) el.setSelectionRange(...sel.current);
  }, [text]);

  const remember = (el: HTMLTextAreaElement) => (sel.current = [el.selectionStart, el.selectionEnd]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(partial ? `${text} ${partial}`.trim() : text);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <section className="card transcript">
      <div className="toolbar">
        <h2>متن</h2>
        <div className="actions">
          {copied === "ok" && <span className="toast ok">کپی شد ✓</span>}
          {copied === "fail" && <span className="toast bad">کپی ممکن نشد؛ متن را دستی انتخاب کنید</span>}
          <button className="btn" onClick={copy} disabled={!text && !partial}>کپی</button>
          <button className="btn ghost" onClick={onClear} disabled={!text && !partial}>پاک کردن</button>
        </div>
      </div>
      <textarea
        ref={ref}
        dir="rtl"
        lang="fa"
        value={text}
        placeholder="متن گفتار شما اینجا نمایش داده می‌شود. می‌توانید آن را ویرایش کنید…"
        onChange={(e) => {
          remember(e.target);
          onChange(e.target.value);
        }}
        onSelect={(e) => remember(e.currentTarget)}
      />
      <div className={`partial ${partial ? "show" : ""}`} dir="rtl" aria-live="polite">
        {partial}
      </div>
    </section>
  );
}
