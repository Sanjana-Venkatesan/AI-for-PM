import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Info,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
} from "lucide-react";
import { api } from "./api.js";
import Landing from "./Landing.jsx";
import Home, { UserBar } from "./Home.jsx";
import TopBar from "./TopBar.jsx";

const STEPS = ["Product", "Segments", "Personas", "Reactions"];
const stageStep = (stage) =>
  stage === "evaluated"
    ? 3
    : stage === "personas"
      ? 2
      : stage === "segments"
        ? 1
        : 0;
const slim = (segs) => segs.map(({ name, oneLiner }) => ({ name, oneLiner }));

const initials = (n = "") =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
const firstSentence = (s = "") => (s.match(/^.*?[.!?](\s|$)/)?.[0] || s).trim();
const titleOf = (s = "") => {
  const l = s
    .trim()
    .split("\n")[0]
    .replace(/^#+\s*/, "");
  return l.length > 60 ? l.slice(0, 57) + "…" : l || "New project";
};
const meta = (p) =>
  [p.age, p.occupation, p.location].filter(Boolean).join(" · ");

/* ---------- small shared pieces ---------- */

// Textarea that grows with its content so nothing is ever hidden behind a scrollbar.
function Auto({ value, onChange, className = "", ...rest }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 2}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={onChange}
      className={`pl-input pl-auto ${className}`}
      {...rest}
    />
  );
}

const Avatar = ({ name }) => (
  <span className="pl-avatar">{initials(name)}</span>
);

const PersonaHead = ({ p, right }) => (
  <div className="pl-phead">
    <Avatar name={p.name} />
    <div className="pl-pid">
      <h3>{p.name}</h3>
      <p className="pl-meta">{meta(p)}</p>
    </div>
    {right}
  </div>
);

const List = ({ title, items }) =>
  items?.length > 0 && (
    <div>
      <h4>{title}</h4>
      <ul>
        {items.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </div>
  );

function PersonaDetails({ p }) {
  return (
    <>
      <p className="pl-bio">{p.bio}</p>
      <List title="Goals" items={p.goals} />
      <List title="Pain points" items={p.painPoints} />
      <List title="Behaviors" items={p.behaviors} />
    </>
  );
}

function Footer({ left, children }) {
  return (
    <div className="pl-footer">
      <div className="pl-footer-in">
        <div>{left}</div>
        <div className="pl-footer-r">{children}</div>
      </div>
    </div>
  );
}

/* ---------- step 1: product ---------- */

function ProductInput({ mode, setMode, text, setText }) {
  const fileRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [drag, setDrag] = useState(false);
  const [showText, setShowText] = useState(false);
  const [err, setErr] = useState("");
  const hasText = !!text.trim();

  const load = async (f) => {
    if (!f) return;
    if (f.size > 1_000_000)
      return setErr(
        "That file is over 1 MB. Please use a shorter .txt or .md file.",
      );
    setErr("");
    setFileName(f.name);
    setText(await f.text());
    setShowText(false);
  };
  const clear = () => {
    setText("");
    setFileName("");
    setShowText(false);
  };
  const dz = {
    onDragOver: (e) => {
      e.preventDefault();
      setDrag(true);
    },
    onDragLeave: () => setDrag(false),
    onDrop: (e) => {
      e.preventDefault();
      setDrag(false);
      load(e.dataTransfer.files[0]);
    },
  };
  const browse = () => fileRef.current?.click();
  const count = <span>{text.length.toLocaleString()} characters</span>;

  const editor = (placeholder, rows, bar) => (
    <div className={`pl-editor ${drag ? "drag" : ""}`} {...dz}>
      <textarea
        className="pl-input pl-textarea"
        rows={rows}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
      />
      <div className="pl-editor-bar">{bar}</div>
    </div>
  );

  return (
    <div className="pl-panel">
      <div className="pl-tabs" role="tablist">
        {[
          ["description", "Product description"],
          ["prd", "PRD"],
        ].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={mode === k}
            className={mode === k ? "on" : ""}
            onClick={() => setMode(k)}
          >
            {label}
          </button>
        ))}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".txt,.md,.markdown"
        hidden
        onChange={(e) => {
          load(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {err && (
        <p className="pl-error" role="alert" style={{ margin: 0 }}>
          {err}
        </p>
      )}

      {mode === "description" ? (
        editor(
          "Describe your product: what it is, who it's for, and how people get it (app, store, service…)",
          10,
          <>
            {count}
            <span>
              {fileName && (
                <span className="pl-chip">
                  <FileText size={13} /> {fileName}
                </span>
              )}{" "}
              <button className="pl-link" onClick={browse}>
                <Upload size={13} style={{ verticalAlign: "-2px" }} /> Attach a
                .txt or .md file instead
              </button>
            </span>
          </>,
        )
      ) : showText ? (
        editor(
          "Paste your PRD here…",
          14,
          <>
            {count}
            <span>
              <button className="pl-link" onClick={browse}>
                Browse a file instead
              </button>
              {hasText && (
                <>
                  {" · "}
                  <button
                    className="pl-link"
                    onClick={() => setShowText(false)}
                  >
                    Done
                  </button>
                </>
              )}
            </span>
          </>,
        )
      ) : hasText ? (
        <div className="pl-file">
          <FileText size={22} />
          <div className="pl-file-info">
            <strong>{fileName || "Your PRD"}</strong>
            <span className="pl-hint pl-small">
              {text.length.toLocaleString()} characters loaded
            </span>
          </div>
          <div className="pl-file-actions">
            <button className="pl-btn" onClick={() => setShowText(true)}>
              <Pencil size={14} /> View / edit text
            </button>
            <button className="pl-btn" onClick={browse}>
              Replace file
            </button>
            <button
              className="pl-btn pl-btn-ghost"
              onClick={clear}
              aria-label="Remove PRD"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={`pl-drop ${drag ? "drag" : ""}`} {...dz}>
            <span className="pl-upload">
              <Upload size={24} />
            </span>
            <strong>Upload your PRD</strong>
            <span className="pl-small">Drag a .txt or .md file here, or</span>
            <button className="pl-btn pl-primary" onClick={browse}>
              Browse files
            </button>
            <span className="pl-small">Max 1 MB</span>
          </div>
          <p className="pl-hint pl-small">
            No file handy?{" "}
            <button className="pl-link" onClick={() => setShowText(true)}>
              Paste the text instead
            </button>
          </p>
        </>
      )}
    </div>
  );
}

/* ---------- step 3 & 4 views ---------- */

function Personas({ project }) {
  return (
    <>
      <div className="pl-banner">
        <Info size={16} />
        <span>
          Three personas per segment, written from your segment descriptions. To
          change who gets written, go back to <b>Segments</b>, edit them, and
          regenerate.
        </span>
      </div>
      {project.segments.map((s) => (
        <section className="pl-section" key={s._id}>
          <div className="pl-seg-title">
            <h2>{s.name}</h2>
            <span className="pl-seg-meta">{s.personas.length} personas</span>
            <p>{s.oneLiner}</p>
          </div>
          <div className="pl-grid pl-personas">
            {s.personas.map((p) => (
              <article className="pl-card" key={p._id}>
                <PersonaHead p={p} />
                <PersonaDetails p={p} />
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

const avgNum = (ps) => {
  const v = ps.map((p) => p.reaction?.interestScore).filter((x) => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const fmt = (x) => (x == null ? "–" : x.toFixed(1));

function Reactions({ project }) {
  const all = project.segments.flatMap((s) => s.personas);
  const n = (k) => all.filter((p) => p.reaction?.sentiment === k).length;
  const scored = project.segments
    .map((s) => ({
      id: s._id,
      name: s.name,
      oneLiner: s.oneLiner,
      avg: avgNum(s.personas),
      positive: s.personas.filter((p) => p.reaction?.sentiment === "positive")
        .length,
      total: s.personas.length,
    }))
    .filter((r) => r.avg != null)
    .sort((a, b) => b.avg - a.avg);
  const top = scored.filter((r) => r.avg === scored[0]?.avg);
  const isTop = (id) => top.some((t) => t.id === id);

  return (
    <>
      {scored.length > 0 && (
        <div className="pl-best">
          <div>
            <p className="pl-best-label">
              <Trophy size={14} />{" "}
              {top.length > 1 ? "Best segments (tied)" : "Best segment"}
            </p>
            <h2>{top.map((t) => t.name).join(" · ")}</h2>
            {top.length === 1 && <p className="pl-hint">{top[0].oneLiner}</p>}
            <p className="pl-best-score">
              <strong>{fmt(top[0].avg)}</strong> / 10 avg. interest
              {top.length === 1 &&
                ` · ${top[0].positive} of ${top[0].total} personas positive`}
            </p>
          </div>
          <div className="pl-rank">
            <h4>Segment ranking</h4>
            {scored.map((r) => (
              <div
                className={`pl-rank-row ${isTop(r.id) ? "top" : ""}`}
                key={r.id}
              >
                <span title={r.name}>{r.name}</span>
                <div className="pl-bar">
                  <i style={{ width: `${r.avg * 10}%` }} />
                </div>
                <b>{fmt(r.avg)}</b>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="pl-stats">
        <div className="pl-stat">
          <span>Avg. interest</span>
          <strong>{fmt(avgNum(all))}</strong>
        </div>
        <div className="pl-stat positive">
          <span>Positive</span>
          <strong>{n("positive")}</strong>
        </div>
        <div className="pl-stat mixed">
          <span>Mixed</span>
          <strong>{n("mixed")}</strong>
        </div>
        <div className="pl-stat negative">
          <span>Negative</span>
          <strong>{n("negative")}</strong>
        </div>
      </div>
      {project.segments.map((s) => (
        <section className="pl-section" key={s._id}>
          <div className="pl-seg-title">
            <h2>{s.name}</h2>
            {isTop(s._id) && (
              <span className="pl-best-badge">Best segment</span>
            )}
            <span className="pl-seg-meta">
              Avg. interest <b>{fmt(avgNum(s.personas))}</b> / 10
            </span>
            <p>{s.oneLiner}</p>
          </div>
          <div className="pl-grid pl-personas">
            {s.personas.map((p) => {
              const r = p.reaction || {};
              return (
                <article
                  className={`pl-card pl-reaction ${r.sentiment || ""}`}
                  key={p._id}
                >
                  <PersonaHead
                    p={p}
                    right={
                      r.interestScore != null && (
                        <div className="pl-score">
                          <strong>{r.interestScore}</strong>/10
                        </div>
                      )
                    }
                  />
                  <p className="pl-summary">{firstSentence(p.bio)}</p>
                  <div className="pl-tags">
                    {r.sentiment && (
                      <span className={`pl-sentiment ${r.sentiment}`}>
                        {r.sentiment}
                      </span>
                    )}
                    {r.wouldAdopt && (
                      <span className="pl-adopt">
                        <b>Would adopt:</b> {r.wouldAdopt}
                      </span>
                    )}
                  </div>
                  {r.quote && <blockquote>“{r.quote}”</blockquote>}
                  <div className="pl-drawers">
                    <details className="pl-details">
                      <summary>
                        Summary <ChevronDown size={15} />
                      </summary>
                      <div className="pl-two">
                        <List title="Likes" items={r.likes} />
                        <List title="Concerns" items={r.concerns} />
                      </div>
                    </details>
                    <details className="pl-details">
                      <summary>
                        Persona details <ChevronDown size={15} />
                      </summary>
                      <PersonaDetails p={p} />
                    </details>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

/* ---------- wizard ---------- */

function Wizard({ user, initialProject, onHome, onSignOut }) {
  const [project, setProject] = useState(initialProject);
  const [step, setStep] = useState(
    initialProject ? stageStep(initialProject.stage) : 0,
  );
  const [mode, setMode] = useState(initialProject?.inputType || "description");
  const [text, setText] = useState(initialProject?.input || "");
  const [segments, setSegments] = useState(
    initialProject ? slim(initialProject.segments) : [],
  );
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const maxStep = project ? stageStep(project.stage) : 0;

  const productChanged =
    !!project && (text !== project.input || mode !== project.inputType);
  const segmentsChanged =
    !!project &&
    JSON.stringify(segments) !== JSON.stringify(slim(project.segments));

  const run = async (label, fn) => {
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const apply = (p) => {
    setProject(p);
    setSegments(slim(p.segments));
  };
  const go = (i) => {
    setError("");
    setStep(i);
    window.scrollTo({ top: 0 });
  };

  // Editing the product updates the SAME project and regenerates segments.
  const start = () =>
    run("Finding segments…", async () => {
      apply(
        project
          ? await api.updateInput(project._id, text, mode)
          : await api.create(text, mode),
      );
      go(1);
    });
  const buildPersonas = () =>
    run("Writing personas…", async () => {
      await api.saveSegments(project._id, segments);
      apply(await api.personas(project._id));
      go(2);
    });
  const evaluate = () =>
    run("Evaluating reactions…", async () => {
      apply(await api.evaluate(project._id));
      go(3);
    });

  const edit = (i, k, v) =>
    setSegments(segments.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const flags = [productChanged, segmentsChanged, false, false];
  const segsValid = segments.length > 0 && segments.every((s) => s.name.trim());

  return (
    <>
      <TopBar>
        <UserBar user={user} onSignOut={onSignOut} />
      </TopBar>
      <main className="pl-main">
        <div className="pl-crumbs">
          <button className="pl-link" onClick={onHome}>
            <ArrowLeft size={14} />
            All projects
          </button>
          <span>/</span>
          <span>{titleOf(project?.input || text)}</span>
        </div>

        <nav className="pl-stepper" aria-label="Steps">
          {STEPS.map((s, i) => (
            <button
              key={s}
              disabled={i > maxStep || !!busy}
              onClick={() => go(i)}
              aria-current={i === step ? "step" : undefined}
              className={`pl-step ${i === step ? "on" : ""} ${i < maxStep || maxStep === 3 ? "done" : ""}`}
            >
              <span className="pl-step-dot">
                {i < maxStep || maxStep === 3 ? <Check size={13} /> : i + 1}
              </span>
              {s}
              {flags[i] && (
                <span className="pl-step-flag" title="Unsaved edits" />
              )}
            </button>
          ))}
        </nav>

        {error && (
          <p className="pl-error" role="alert">
            {error}
          </p>
        )}
        {busy && (
          <p className="pl-busy" role="status">
            <Loader2 size={16} className="pl-spin" />
            {busy} This can take a little while.
          </p>
        )}

        {step === 0 && (
          <section className="pl-section pl-narrow">
            <div className="pl-step-head">
              <h2>What are you building?</h2>
              <p className="pl-hint">
                Describe it in your own words, or upload a PRD. Online, offline,
                physical product or service — anything works.
              </p>
            </div>
            <ProductInput
              mode={mode}
              setMode={setMode}
              text={text}
              setText={setText}
            />
            {project && productChanged && (
              <div className="pl-banner warn">
                <Info size={16} />
                <span>
                  Updating the product will regenerate segments and replace your
                  current personas and reactions.
                </span>
              </div>
            )}
          </section>
        )}

        {step === 1 && (
          <section className="pl-section pl-mid">
            <div className="pl-step-head">
              <h2>Review your segments</h2>
              <p className="pl-hint">
                Edit any name or description, remove what doesn’t fit, or add
                your own. Descriptions guide how personas are written.
              </p>
            </div>
            <div className="pl-seg-toolbar">
              <span className="pl-hint pl-small">
                {segments.length} segment{segments.length === 1 ? "" : "s"}
              </span>
              {segmentsChanged && (
                <button
                  className="pl-link pl-small"
                  onClick={() => setSegments(slim(project.segments))}
                >
                  <RotateCcw size={12} style={{ verticalAlign: "-1px" }} />{" "}
                  Reset to generated
                </button>
              )}
            </div>
            <div className="pl-panel pl-segs">
              <div className="pl-segrow pl-segs-head" aria-hidden="true">
                <span>#</span>
                <span>Segment</span>
                <span>Who they are and what they need</span>
                <span />
              </div>
              {segments.map((s, i) => (
                <div className="pl-segrow" key={i}>
                  <span className="pl-seg-num">{i + 1}</span>
                  <Auto
                    className="pl-name"
                    aria-label={`Segment ${i + 1} name`}
                    value={s.name}
                    onChange={(e) => edit(i, "name", e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                    placeholder="Segment name"
                  />
                  <Auto
                    aria-label={`Segment ${i + 1} description`}
                    value={s.oneLiner}
                    onChange={(e) => edit(i, "oneLiner", e.target.value)}
                    placeholder="Who they are and what they need"
                  />
                  <button
                    className="pl-icon-btn"
                    onClick={() =>
                      setSegments(segments.filter((_, j) => j !== i))
                    }
                    aria-label={`Remove ${s.name || "segment"}`}
                    title="Remove segment"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <button
                className="pl-add"
                onClick={() =>
                  setSegments([...segments, { name: "", oneLiner: "" }])
                }
              >
                <Plus size={15} />
                Add segment
              </button>
            </div>
            {maxStep >= 2 && segmentsChanged && (
              <div className="pl-banner warn">
                <Info size={16} />
                <span>
                  Generating personas again will replace the current personas
                  and reactions.
                </span>
              </div>
            )}
          </section>
        )}

        {step === 2 && project && <Personas project={project} />}
        {step === 3 && project && <Reactions project={project} />}
      </main>

      {step === 0 && (
        <Footer>
          {project && productChanged && (
            <button
              className="pl-btn"
              onClick={() => {
                setText(project.input);
                setMode(project.inputType || "description");
              }}
            >
              Discard edits
            </button>
          )}
          {project && !productChanged ? (
            <button className="pl-btn pl-primary" onClick={() => go(1)}>
              Continue to segments <ArrowRight size={15} />
            </button>
          ) : (
            <button
              className="pl-btn pl-primary"
              disabled={!text.trim() || !!busy}
              onClick={start}
            >
              <Sparkles size={15} />
              {project ? "Update & regenerate segments" : "Find segments"}
            </button>
          )}
        </Footer>
      )}
      {step === 1 && (
        <Footer
          left={
            <button className="pl-btn" onClick={() => go(0)}>
              <ArrowLeft size={15} /> Product
            </button>
          }
        >
          {maxStep >= 2 && !segmentsChanged ? (
            <button className="pl-btn pl-primary" onClick={() => go(2)}>
              Continue to personas <ArrowRight size={15} />
            </button>
          ) : (
            <button
              className="pl-btn pl-primary"
              disabled={!!busy || !segsValid}
              onClick={buildPersonas}
            >
              <Sparkles size={15} />
              {maxStep >= 2 ? "Regenerate personas" : "Generate personas"}
            </button>
          )}
        </Footer>
      )}
      {step === 2 && (
        <Footer
          left={
            <button className="pl-btn" onClick={() => go(1)}>
              <ArrowLeft size={15} /> Edit segments
            </button>
          }
        >
          {maxStep >= 3 ? (
            <>
              <button className="pl-btn" disabled={!!busy} onClick={evaluate}>
                Re-evaluate
              </button>
              <button className="pl-btn pl-primary" onClick={() => go(3)}>
                View reactions <ArrowRight size={15} />
              </button>
            </>
          ) : (
            <button
              className="pl-btn pl-primary"
              disabled={!!busy}
              onClick={evaluate}
            >
              <Sparkles size={15} /> Evaluate reactions
            </button>
          )}
        </Footer>
      )}
      {step === 3 && (
        <Footer
          left={
            <button className="pl-btn" onClick={() => go(2)}>
              <ArrowLeft size={15} /> Personas
            </button>
          }
        >
          <button className="pl-btn" disabled={!!busy} onClick={evaluate}>
            Re-evaluate
          </button>
          <button className="pl-btn pl-primary" onClick={onHome}>
            All projects
          </button>
        </Footer>
      )}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [workspace, setWorkspace] = useState(null);

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  const signOut = () => {
    setUser(null);
    setWorkspace(null);
  };

  if (user === undefined)
    return (
      <main className="pl-main">
        <p className="pl-busy">
          <Loader2 size={16} className="pl-spin" />
          Loading…
        </p>
      </main>
    );
  if (!user) return <Landing onUser={setUser} />;
  if (!workspace)
    return (
      <Home
        user={user}
        onSignOut={signOut}
        onNew={() => setWorkspace({ fresh: true })}
        onOpen={(project) => setWorkspace({ project })}
      />
    );
  return (
    <Wizard
      key={workspace.project?._id || "new"}
      user={user}
      initialProject={workspace.project || null}
      onHome={() => setWorkspace(null)}
      onSignOut={signOut}
    />
  );
}
