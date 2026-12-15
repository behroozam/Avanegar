import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatTime, type Cue } from "../lib/srt";

interface Props {
  src: string;
  cues: Cue[];
  poster?: string;
  actions?: ReactNode;
}

/** Video with a frame-synced subtitle overlay and a clickable cue list. */
export default function SubtitledVideo({ src, cues, poster, actions }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let raf = 0;
    const find = () => {
      const t = v.currentTime;
      setActive((prev) => {
        const c = cues[prev];
        if (c && t >= c.start && t <= c.end) return prev;
        return cues.findIndex((x) => t >= x.start && t <= x.end);
      });
    };
    const loop = () => {
      find();
      raf = requestAnimationFrame(loop);
    };
    const play = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      find();
    };
    v.addEventListener("play", play);
    for (const e of ["pause", "seeked", "ended"]) v.addEventListener(e, stop);
    if (v.paused) find();
    else play();
    return () => {
      cancelAnimationFrame(raf);
      v.removeEventListener("play", play);
      for (const e of ["pause", "seeked", "ended"]) v.removeEventListener(e, stop);
    };
  }, [cues, src]);

  useEffect(() => {
    if (active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <>
      <div className="stage" ref={stage}>
        <video ref={video} src={src} poster={poster} controls controlsList="nofullscreen" playsInline dir="ltr" />
        {active >= 0 && (
          <div className="subtitle" dir="rtl" lang="fa">
            {cues[active].text}
          </div>
        )}
        <button className="fs" onClick={() => void stage.current?.requestFullscreen()} aria-label="تمام صفحه">
          ⛶
        </button>
      </div>
      {actions}
      {cues.length > 0 && (
        <ol className="cues" ref={listRef}>
          {cues.map((c, i) => (
            <li
              key={i}
              className={i === active ? "active" : ""}
              onClick={() => {
                if (video.current) {
                  video.current.currentTime = c.start;
                  void video.current.play();
                }
              }}
            >
              <span dir="ltr" className="time">{formatTime(c.start)}</span>
              <span dir="rtl">{c.text}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
