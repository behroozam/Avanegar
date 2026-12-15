/** Persepolis-inspired ornaments drawn as inline SVG (stepped friezes, rosettes, columns). */

const GOLD = "url(#pv-gold)";

export function PersepolisDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <linearGradient id="pv-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc9b" />
          <stop offset="0.55" stopColor="#d9a84f" />
          <stop offset="1" stopColor="#9c6f2a" />
        </linearGradient>
        <linearGradient id="pv-stone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d9a84f" stopOpacity="0.05" />
          <stop offset="0.5" stopColor="#f0cf86" stopOpacity="0.2" />
          <stop offset="1" stopColor="#d9a84f" stopOpacity="0.05" />
        </linearGradient>
        <pattern id="pv-steps" width="36" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 24V18H5V12H10V6H15V0H21V6H26V12H31V18H36V24Z" fill={GOLD} />
        </pattern>
      </defs>
    </svg>
  );
}

/** Twelve-petal rosette, the signature Persepolis flower. */
export function Rosette({ size = 40, className }: { size?: number; className?: string }) {
  const outer = Array.from({ length: 12 }, (_, i) => i * 30);
  const inner = Array.from({ length: 12 }, (_, i) => i * 30 + 15);
  return (
    <svg className={className} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="47" fill="none" stroke={GOLD} strokeWidth="2" />
      {outer.map((a) => (
        <ellipse key={a} cy="-30" rx="9" ry="16" fill={GOLD} transform={`rotate(${a})`} />
      ))}
      {inner.map((a) => (
        <ellipse key={a} cy="-24" rx="4" ry="9" fill="#0b1020" fillOpacity="0.55" transform={`rotate(${a})`} />
      ))}
      <circle r="14" fill="#0b1020" />
      <circle r="11" fill={GOLD} />
      <circle r="5" fill="#0b1020" fillOpacity="0.6" />
    </svg>
  );
}

/** Stepped crenellation frieze (the "pillar-top" band) with an optional rosette row. */
export function Frieze({ rosettes = false, className }: { rosettes?: boolean; className?: string }) {
  return (
    <div className={`frieze ${className ?? ""}`} aria-hidden="true">
      <svg width="100%" height="24" preserveAspectRatio="none">
        <rect width="100%" height="24" fill="url(#pv-steps)" />
      </svg>
      {rosettes && (
        <div className="rosette-row">
          {Array.from({ length: 9 }, (_, i) => (
            <Rosette key={i} size={22} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Fluted column with a double-scroll capital. */
export function Column({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 420" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <rect x="6" y="0" width="68" height="10" rx="2" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.5" />
      <rect x="14" y="10" width="52" height="14" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.5" />
      {[0, 1].map((s) => (
        <g key={s} transform={s ? "translate(80 0) scale(-1 1)" : undefined}>
          <circle cx="16" cy="40" r="13" fill="none" stroke={GOLD} strokeOpacity="0.7" strokeWidth="2" />
          <circle cx="16" cy="40" r="7" fill="none" stroke={GOLD} strokeOpacity="0.7" strokeWidth="2" />
          <circle cx="16" cy="40" r="2" fill={GOLD} />
        </g>
      ))}
      <rect x="22" y="24" width="36" height="34" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.5" />
      <rect x="20" y="58" width="40" height="8" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.6" />
      <rect x="22" y="66" width="36" height="300" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.4" />
      {Array.from({ length: 7 }, (_, i) => (
        <line key={i} x1={26 + i * 4.7} x2={26 + i * 4.7} y1="70" y2="362" stroke={GOLD} strokeOpacity="0.35" />
      ))}
      <rect x="18" y="366" width="44" height="10" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.6" />
      <rect x="12" y="376" width="56" height="12" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.6" />
      <rect x="4" y="388" width="72" height="14" fill="url(#pv-stone)" stroke={GOLD} strokeOpacity="0.6" />
    </svg>
  );
}
