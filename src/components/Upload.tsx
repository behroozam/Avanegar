import { useRef } from "react";

interface Props {
  ready: boolean;
  busy: boolean;
  progress: string;
  onFile: (f: File) => void;
}

export default function Upload({ ready, busy, progress, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="upload">
      <input
        ref={input}
        type="file"
        accept="audio/*,video/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      <button className="btn" disabled={!ready || busy} onClick={() => input.current?.click()}>
        {busy ? progress || "در حال پردازش…" : "آپلود فایل صوتی"}
      </button>
    </div>
  );
}
