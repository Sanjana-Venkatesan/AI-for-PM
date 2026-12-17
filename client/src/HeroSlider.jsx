import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Avatar, Gauge } from "./Visuals.jsx";
import { SHOW_SCORES } from "./ui.js";

const SLIDE_MS = 6500;

/* ---------- animated text helpers ---------- */

// Words rise in one after another. Re-mounted per slide (via key) so it replays.
function Words({ text, base = 0, step = 70 }) {
  return text.split(" ").map((raw, i) => {
    const hl = raw.startsWith("*");
    const w = raw.replace(/^\*|\*$/g, "");
    return (
      <Fragment key={i}>
        <span className="hs-word">
          <span className={hl ? "hs-hl" : ""} style={{ transitionDelay: `${base + i * step}ms` }}>{w}</span>
        </span>{" "}
      </Fragment>
    );
  });
}

// Types text out character by character while `active`, resets when inactive.
function useTyped(text, active, speed = 38, startDelay = 500) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) { setN(0); return; }
    let i = 0, iv;
    const t = setTimeout(() => {
      iv = setInterval(() => { i += 1; setN(i); if (i >= text.length) clearInterval(iv); }, speed);
    }, startDelay);
    return () => { clearTimeout(t); clearInterval(iv); };
  }, [text, active, speed, startDelay]);
  return text.slice(0, n);
}

/* ---------- the four illustrated scenes (right-hand side) ---------- */

function SceneSegments({ active }) {
  const typed = useTyped("A budgeting app for people who freelance…", active);
  const chips = ["Busy freelancers", "Side-hustle students", "Small agencies"];
  return (
    <div className="sc sc-seg">
      <div className="sc-card sc-idea">
        <span className="sc-label">Your idea</span>
        <p>{typed}<i className="sc-caret" /></p>
      </div>
      <div className="sc-chips">
        {chips.map((c, i) => (
          <span key={c} className="sc-chip" style={{ transitionDelay: `${1900 + i * 260}ms`, "--r": `${[-3, 2, -2][i]}deg` }}>{c}</span>
        ))}
      </div>
    </div>
  );
}

const PEOPLE = [
  { name: "Maya Okafor", age: 29, gender: "f", role: "Freelance designer", quote: "I just want to know what I can actually spend.", hue: 12 },
  { name: "Daniel Reyes", age: 34, gender: "m", role: "Agency owner", quote: "If it saves me an hour a week, I'm in.", hue: 200 },
  { name: "Priya Nair", age: 22, gender: "f", role: "Design student", quote: "Free tier or I'm out. Show me a demo!", hue: 150 },
];

function ScenePersonas() {
  return (
    <div className="sc sc-per">
      {PEOPLE.map((p, i) => (
        <div key={p.name} className="sc-card sc-person" style={{ "--i": i, transitionDelay: `${350 + i * 180}ms` }}>
          <Avatar p={p} hue={p.hue} size={52} />
          <div>
            <strong>{p.name}</strong>
            <span className="sc-sub">{p.role}, {p.age}</span>
            <p>&ldquo;{p.quote}&rdquo;</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function SceneReactions({ active }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!active) { setOn(false); return; }
    const t = setTimeout(() => setOn(true), 700);
    return () => clearTimeout(t);
  }, [active]);
  return (
    <div className="sc sc-rea">
      <div className="sc-card sc-score" style={{ transitionDelay: "300ms" }}>
        {SHOW_SCORES && <Gauge score={on ? 8 : 0} sentiment="positive" size={96} />}
        <div>
          <strong>Maya · Into it 😍</strong>
          <div className="sc-tags">
            <span className="sc-tag pos">Loves the auto-categories</span>
            <span className="sc-tag neg">Worried about price</span>
          </div>
        </div>
      </div>
      <div className="sc-card sc-score sc-score-2" style={{ transitionDelay: "650ms" }}>
        {SHOW_SCORES && <Gauge score={on ? 5 : 0} sentiment="mixed" size={72} />}
        <div>
          <strong>Daniel · On the fence 🤔</strong>
          <span className="sc-sub">Needs team sharing first</span>
        </div>
      </div>
      {SHOW_SCORES && <div className="sc-card sc-best" style={{ transitionDelay: "1000ms" }}>🏆 Strongest segment: <strong>Busy freelancers</strong></div>}
    </div>
  );
}

function SceneChat() {
  return (
    <div className="sc sc-chat">
      <div className="sc-bubble me" style={{ transitionDelay: "400ms" }}>What would make you cancel after a month?</div>
      <div className="sc-bubble them" style={{ transitionDelay: "1300ms" }}>
        <Avatar p={PEOPLE[0]} hue={12} size={30} />
        <span>Honestly? If it nags me about spending. I&rsquo;d rather get a quiet weekly summary.</span>
      </div>
      <div className="sc-bubble me" style={{ transitionDelay: "2300ms" }}>Would you pay for that summary?</div>
      <div className="sc-bubble them typing" style={{ transitionDelay: "3000ms" }}>
        <Avatar p={PEOPLE[0]} hue={12} size={30} />
        <span className="sc-dots"><i /><i /><i /></span>
      </div>
    </div>
  );
}

/* ---------- moving wall of personas (background) ---------- */

const WALL = [
  { name: "Maya Okafor", age: 29, gender: "f", role: "Freelance designer", s: 8, m: "😍", hue: 12 },
  { name: "Daniel Reyes", age: 34, gender: "m", role: "Agency owner", s: 5, m: "🤔", hue: 200 },
  { name: "Priya Nair", age: 22, gender: "f", role: "Design student", s: 9, m: "😍", hue: 150 },
  { name: "Tom Becker", age: 41, gender: "m", role: "Operations lead", s: 3, m: "😒", hue: 280 },
  { name: "Aiko Tanaka", age: 31, gender: "f", role: "Product manager", s: 7, m: "😍", hue: 330 },
  { name: "Omar Haddad", age: 27, gender: "m", role: "Startup founder", s: 6, m: "🤔", hue: 40 },
  { name: "Lena Fischer", age: 38, gender: "f", role: "Clinic owner", s: 8, m: "😍", hue: 170 },
  { name: "Carlos Mendes", age: 45, gender: "m", role: "Retail manager", s: 4, m: "🤔", hue: 20 },
  { name: "Grace Liu", age: 25, gender: "f", role: "Grad student", s: 9, m: "😍", hue: 250 },
  { name: "Samuel Adeyemi", age: 36, gender: "m", role: "Fitness coach", s: 7, m: "😍", hue: 100 },
  { name: "Nora Jensen", age: 52, gender: "f", role: "School principal", s: 2, m: "😒", hue: 0 },
  { name: "Ravi Menon", age: 30, gender: "m", role: "Data analyst", s: 6, m: "🤔", hue: 220 },
];

function WallRow({ offset, speed, reverse }) {
  const list = [...WALL.slice(offset), ...WALL.slice(0, offset)];
  return (
    <div className="wr" style={{ animationDuration: `${speed}s`, animationDirection: reverse ? "reverse" : "normal" }}>
      {[...list, ...list].map((p, k) => (
        <div className="wc" key={k}>
          <Avatar p={p} hue={p.hue} size={40} />
          <div className="wc-t"><strong>{p.name}</strong><span>{p.role}</span></div>
          <span className="wc-s">{SHOW_SCORES ? `${p.s}/10 ` : ""}{p.m}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- slides ---------- */

const SLIDES = [
  { id: "seg", hue: 243, eyebrow: "Customer research, minus the guesswork", title: "See who your product is *really* *for.*", lead: "Describe your idea or upload a PRD. We find the distinct customer segments hiding inside it.", Scene: SceneSegments },
  { id: "per", hue: 200, eyebrow: "Step 2 · Personas", title: "Meet your *customers* before you build.", lead: "Three detailed, human personas for every segment: their day, their habits, how they buy.", Scene: ScenePersonas },
  { id: "rea", hue: 150, eyebrow: "Step 3 · Reactions", title: SHOW_SCORES ? "Get *honest* reactions, *scored.*" : "Get *honest* *reactions.*", lead: SHOW_SCORES ? "Every persona reacts to your idea with a score, what they like and what worries them." : "Every persona reacts to your idea: what pulls them in and what worries them.", Scene: SceneReactions },
  { id: "cha", hue: 280, eyebrow: "Go deeper", title: "Interview *anyone.* Any time.", lead: "Ask your personas follow-up questions and hear what they would really say. It's free to start.", Scene: SceneChat },
];

/* ---------- slider ---------- */

export default function HeroSlider({ cta }) {
  const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(reduce); // never autoplay for people who asked for less motion
  const [hover, setHover] = useState(false);
  const touch = useRef(null);
  const stage = useRef(null);
  const n = SLIDES.length;

  const go = useCallback((d) => setI((c) => (c + d + n) % n), [n]);
  const stopped = paused || hover;

  useEffect(() => {
    const k = (e) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [go]);

  // Cursor spotlight + parallax. Writes CSS variables directly, so it never re-renders React.
  const onMove = (e) => {
    if (reduce || e.pointerType === "touch" || !stage.current) return;
    const r = stage.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const st = stage.current.style;
    st.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    st.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    st.setProperty("--px", ((x - 0.5) * 2).toFixed(3));
    st.setProperty("--py", ((y - 0.5) * 2).toFixed(3));
  };

  return (
    <section
      ref={stage}
      className="hs"
      aria-roledescription="carousel"
      aria-label="What Varyant does"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onPointerMove={onMove}
      onPointerDown={(e) => { touch.current = e.clientX; }}
      onPointerUp={(e) => {
        if (touch.current == null) return;
        const dx = e.clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
    >
      {/* colour glows drift slowly and crossfade per slide */}
      {SLIDES.map((s, k) => (
        <div key={s.id} className={`hs-glow ${k === i ? "on" : ""}`} style={{ "--h": s.hue, "--h2": (s.hue + 70) % 360 }} aria-hidden="true" />
      ))}

      {/* endless tilted wall of personas */}
      <div className="hs-wall-px" aria-hidden="true">
        <div className="hs-wall">
          <WallRow offset={0} speed={90} />
          <WallRow offset={4} speed={110} reverse />
          <WallRow offset={8} speed={100} />
          <WallRow offset={2} speed={120} reverse />
        </div>
      </div>
      <div className="hs-shade" aria-hidden="true" />

      <div className="hs-grid">
        <div className="hs-text">
          <div className="hs-slides-text" aria-live={stopped ? "polite" : "off"}>
            {SLIDES.map((s, k) => (
              <div key={s.id} className={`hs-copy ${k === i ? "on" : ""}`} aria-hidden={k !== i} role="group" aria-roledescription="slide" aria-label={`${k + 1} of ${n}`}>
                <p className="hs-eyebrow"><Words text={s.eyebrow} step={25} /></p>
                <h1><Words text={s.title} base={120} step={85} /></h1>
                <p className="hs-lead">{s.lead}</p>
              </div>
            ))}
          </div>
          <div className="hs-cta">{cta}</div>
        </div>

        <div className="hs-visual" aria-hidden="true">
          {SLIDES.map(({ id, Scene }, k) => (
            <div key={id} className={`hs-scene ${k === i ? "on" : ""}`}>
              <Scene active={k === i} />
            </div>
          ))}
        </div>
      </div>

      {/* controls: story-style progress bars, counter, arrows, pause */}
      <div className="hs-controls">
        <div className="hs-controls-in">
          <div className="hs-bars" role="tablist" aria-label="Choose slide">
            {SLIDES.map((s, k) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={k === i}
                aria-label={`Slide ${k + 1}: ${s.title.replace(/\*/g, "")}`}
                className={`hs-bar ${k < i ? "done" : ""} ${k === i ? "cur" : ""}`}
                onClick={() => setI(k)}
              >
                <span
                  key={k === i ? `a${i}` : "x"}
                  className="hs-fill"
                  style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: stopped ? "paused" : "running" }}
                  onAnimationEnd={() => k === i && go(1)}
                />
              </button>
            ))}
          </div>
          <span className="hs-count" aria-hidden="true">0{i + 1} / 0{n}</span>
          <div className="hs-btns">
            <button className="pl-icon-btn" onClick={() => go(-1)} aria-label="Previous slide"><ChevronLeft size={20} /></button>
            <button className="pl-icon-btn" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play slideshow" : "Pause slideshow"}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <button className="pl-icon-btn" onClick={() => go(1)} aria-label="Next slide"><ChevronRight size={20} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}