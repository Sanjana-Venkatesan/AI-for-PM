import { useEffect, useRef, useState } from "react";
import { avatarUrl, coverArt, coverImageUrl, hash } from "./art.js";

export const initials = (n = "") => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

// Fades its children in as they scroll into view (long-scroll storytelling).
export function Reveal({ children, className = "", delay = 0 }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (seen) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.12 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return <div ref={ref} className={`reveal ${seen ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}

// Generated project artwork: layered blobs, confetti shapes and a topic sticker, drawn as SVG.
export function Cover({ input, imagePrompt, seed, className = "" }) {
  const { h, hue, emoji, blobs, bits } = coverArt(input);
  const id = `cv${h}`;
  const url = coverImageUrl(imagePrompt, hash(String(seed ?? input)));
  const [state, setState] = useState("loading"); // loading | ok | failed
  useEffect(() => setState("loading"), [url]);
  return (
    <div className={`cover ${className}`}>
      <svg viewBox="0 0 720 420" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Generated cover art">
        <defs>
          <filter id={`${id}b`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="34" /></filter>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={`hsl(${hue} 80% 90%)`} /><stop offset="1" stopColor={`hsl(${(hue + 50) % 360} 80% 84%)`} />
          </linearGradient>
        </defs>
        <rect width="720" height="420" fill={`url(#${id}g)`} />
        <g filter={`url(#${id}b)`} opacity=".8">
          {blobs.map((b, i) => <circle key={i} cx={b.cx * 7.2} cy={b.cy * 4.2} r={b.r * 4.2} fill={b.fill} />)}
        </g>
        {bits.map((b, i) => {
          const x = b.x * 7.2, y = b.y * 4.2, c = `hsl(${(hue + 160 + i * 25) % 360} 85% 62%)`;
          return b.shape === 0 ? <circle key={i} cx={x} cy={y} r={b.s} fill={c} opacity=".55" />
            : b.shape === 1 ? <rect key={i} x={x} y={y} width={b.s * 1.8} height={b.s * 1.8} rx="6" fill="none" stroke={c} strokeWidth="4" opacity=".6" transform={`rotate(${b.s * 9} ${x} ${y})`} />
            : <path key={i} d={`M${x} ${y} l${b.s} ${b.s * 1.7} l${-b.s * 2} 0 z`} fill={c} opacity=".5" />;
        })}
        <circle cx="360" cy="210" r="104" fill="#fff" opacity=".88" />
        <circle cx="360" cy="210" r="104" fill="none" stroke={`hsl(${hue} 70% 60%)`} strokeWidth="5" strokeDasharray="2 14" strokeLinecap="round" />
        <text x="360" y="212" fontSize="112" textAnchor="middle" dominantBaseline="central">{emoji}</text>
      </svg>
      {url && state !== "failed" && (
        <img key={url} className={`cover-img ${state === "ok" ? "in" : ""}`} src={url} alt="" loading="lazy" referrerPolicy="no-referrer"
          onLoad={() => setState("ok")} onError={() => setState("failed")} />
      )}
    </div>
  );
}

// Generated persona portrait; falls back to initials if the image can't load.
export function Avatar({ p, hue, size = 56 }) {
  const [bad, setBad] = useState(false);
  return (
    <span className="avatar" style={{ "--h": hue, width: size, height: size, fontSize: size * 0.34 }}>
      {bad ? initials(p.name) : <img src={avatarUrl(p)} alt="" loading="lazy" onError={() => setBad(true)} />}
    </span>
  );
}

export const MOOD = { positive: ["😍", "Into it"], mixed: ["🤔", "On the fence"], negative: ["😒", "Not for me"] };

// Radial score gauge, colored by sentiment.
export function Gauge({ score, sentiment, size = 92 }) {
  const r = 38, c = 2 * Math.PI * r;
  return (
    <div className={`gauge ${sentiment || ""}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} className="g-track" />
        <circle cx="50" cy="50" r={r} className="g-fill" strokeDasharray={c} strokeDashoffset={c * (1 - score / 10)} transform="rotate(-90 50 50)" />
      </svg>
      <div className="g-num" role="img" aria-label={`Interest ${score} out of 10`}>{score}<small>/10</small></div>
    </div>
  );
}

// "yes, because..." -> { verdict: "yes", why: "because..." }
export function parseAdopt(s = "") {
  const m = s.match(/^\W*(yes|maybe|no)\b[\s,:;.\-–—]*(.*)$/is);
  return m ? { verdict: m[1].toLowerCase(), why: m[2] } : { verdict: null, why: s };
}

export function AdoptMeter({ text }) {
  const { verdict, why } = parseAdopt(text);
  return (
    <div className="adopt">
      <div className="adopt-steps" role="img" aria-label={verdict ? `Would adopt: ${verdict}` : "Adoption unknown"}>
        {["no", "maybe", "yes"].map((k) => <span key={k} className={`${k} ${verdict === k ? "on" : ""}`}>{k}</span>)}
      </div>
      {why && <p className="pl-small">{why}</p>}
    </div>
  );
}

// All personas placed on one 1-10 interest track. Same-score avatars stack into lanes.
export function Spectrum({ items, onPick }) {
  const lanes = {};
  const placed = items.map((it) => {
    const s = it.p.reaction.interestScore;
    const lane = (lanes[s] = (lanes[s] ?? -1) + 1);
    return { ...it, s, lane };
  });
  const maxLane = Math.max(0, ...placed.map((x) => x.lane));
  return (
    <div className="spectrum" style={{ height: 84 + maxLane * 46 }}>
      <div className="sp-track" />
      {placed.map(({ p, hue, s, lane }) => (
        <button key={p._id} className="sp-dot" title={`${p.name}: ${s}/10`} aria-label={`${p.name}, interest ${s} out of 10`}
          style={{ left: `${((s - 1) / 9) * 100}%`, "--lane": lane }} onClick={() => onPick?.(p)}>
          <Avatar p={p} hue={hue} size={40} />
        </button>
      ))}
      <div className="sp-scale"><span>1 · cold</span><span>5</span><span>10 · love it</span></div>
    </div>
  );
}