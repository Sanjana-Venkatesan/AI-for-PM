import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "./api.js";
import Landing from "./Landing.jsx";
import Home, { UserBar } from "./Home.jsx";
import TopBar from "./TopBar.jsx";

const STEPS = ["Product", "Segments", "Personas", "Reactions"];

function stageStep(stage) {
  if (stage === "personas") return 2;
  if (stage === "evaluated") return 3;
  if (stage === "segments") return 1;
  return 0;
}

const slim = (segs) => segs.map(({ name, oneLiner }) => ({ name, oneLiner }));

function ProductInput({ mode, setMode, text, setText }) {
  const fileRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [drag, setDrag] = useState(false);
  const load = async (f) => {
    if (f) {
      setFileName(f.name);
      setText(await f.text());
    }
  };

  return (
    <div className="pl-panel">
      <div className="pl-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={mode === "description"}
          className={mode === "description" ? "on" : ""}
          onClick={() => setMode("description")}
        >
          Product description
        </button>
        <button
          role="tab"
          aria-selected={mode === "prd"}
          className={mode === "prd" ? "on" : ""}
          onClick={() => setMode("prd")}
        >
          PRD
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".txt,.md"
        hidden
        onChange={(e) => load(e.target.files[0])}
      />
      {mode === "description" ? (
        <>
          <textarea
            className="pl-input pl-textarea"
            rows={9}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Describe the product: what it is, who it's for, how people get it (app, store, service…)"
          />
          <p className="pl-hint pl-small">
            Have it in a file?{" "}
            <button
              className="pl-link"
              onClick={() => fileRef.current?.click()}
            >
              Browse a .txt or .md file
            </button>
            {fileName && <> · Loaded {fileName}</>}
          </p>
        </>
      ) : (
        <>
          <div
            className={`pl-drop ${drag ? "drag" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              load(e.dataTransfer.files[0]);
            }}
          >
            <Upload size={26} />
            <strong>{fileName || "Upload your PRD"}</strong>
            <span className="pl-hint pl-small">
              {fileName
                ? `${text.length.toLocaleString()} characters loaded`
                : "Drag a .txt or .md file here, or browse"}
            </span>
            <button className="pl-btn" onClick={() => fileRef.current?.click()}>
              {fileName ? "Choose another file" : "Browse files"}
            </button>
          </div>
          {showPaste || (text && !fileName) ? (
            <textarea
              className="pl-input pl-textarea"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your PRD here…"
            />
          ) : (
            <p className="pl-hint pl-small">
              No file?{" "}
              <button className="pl-link" onClick={() => setShowPaste(true)}>
                Paste the text instead
              </button>
              {fileName && (
                <>
                  {" "}
                  ·{" "}
                  <button
                    className="pl-link"
                    onClick={() => setShowPaste(true)}
                  >
                    View or edit loaded text
                  </button>
                </>
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function PersonaDetails({ p }) {
  return (
    <>
      <p>{p.bio}</p>
      <h4>Goals</h4>
      <ul>
        {p.goals?.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
      <h4>Pain points</h4>
      <ul>
        {p.painPoints?.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
      {p.behaviors?.length > 0 && (
        <>
          <h4>Behaviors</h4>
          <ul>
            {p.behaviors.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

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

  // Editing the product creates a fresh project (the API has no "update input" route).
  const start = () =>
    run("Finding segments…", async () => {
      apply(await api.create(text, mode));
      setStep(1);
    });
  const buildPersonas = () =>
    run("Writing personas…", async () => {
      await api.saveSegments(project._id, segments);
      apply(await api.personas(project._id));
      setStep(2);
    });
  const evaluate = () =>
    run("Evaluating reactions…", async () => {
      apply(await api.evaluate(project._id));
      setStep(3);
    });

  const edit = (i, k, v) =>
    setSegments(segments.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  return (
    <>
      <TopBar>
        <UserBar user={user} onSignOut={onSignOut} />
      </TopBar>
      <main className="pl-main">
        <button className="pl-back" onClick={onHome}>
          <ArrowLeft size={15} />
          All projects
        </button>

        <nav className="pl-stepper" aria-label="Steps">
          {STEPS.map((s, i) => (
            <button
              key={s}
              disabled={i > maxStep || !!busy}
              onClick={() => setStep(i)}
              className={`pl-step ${i === step ? "on" : ""} ${i < maxStep ? "done" : ""}`}
            >
              <span className="pl-step-dot">
                {i < maxStep ? <Check size={13} /> : i + 1}
              </span>
              {s}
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
            {busy}
          </p>
        )}

        {step === 0 && (
          <section className="pl-section">
            <div className="pl-step-head">
              <h2>What are you building?</h2>
              <p className="pl-hint">
                Online, offline, physical product, or a service — anything
                works.
              </p>
            </div>
            <ProductInput
              mode={mode}
              setMode={setMode}
              text={text}
              setText={setText}
            />
            {project && productChanged && (
              <p className="pl-note">
                This will start a new project from the edited product. The
                current one stays in your project list.
              </p>
            )}
            <div className="pl-actions">
              {project && !productChanged && (
                <button className="pl-btn" onClick={() => setStep(1)}>
                  Continue to segments
                </button>
              )}
              <button
                className="pl-btn pl-primary"
                disabled={
                  !text.trim() || !!busy || (!!project && !productChanged)
                }
                onClick={start}
              >
                <Sparkles size={16} />
                {project ? "Find segments again" : "Find segments"}
              </button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="pl-section">
            <div className="pl-step-head">
              <h2>Review your segments</h2>
              <p className="pl-hint">
                Every field is editable. Rename a segment, rewrite its
                description, remove it, or add your own. The description guides
                how personas are written.
              </p>
            </div>
            <div className="pl-seg-list">
              {segments.map((s, i) => (
                <div className="pl-seg" key={i}>
                  <span className="pl-seg-num">{i + 1}</span>
                  <div className="pl-seg-fields">
                    <label className="pl-label">
                      Segment name
                      <input
                        className="pl-input"
                        value={s.name}
                        onChange={(e) => edit(i, "name", e.target.value)}
                        placeholder="e.g. Busy parents"
                      />
                    </label>
                    <label className="pl-label">
                      Who they are and what they need
                      <textarea
                        className="pl-input pl-autosize"
                        rows={2}
                        value={s.oneLiner}
                        onChange={(e) => edit(i, "oneLiner", e.target.value)}
                        placeholder="One line describing this segment"
                      />
                    </label>
                  </div>
                  <button
                    className="pl-icon-btn"
                    onClick={() =>
                      setSegments(segments.filter((_, j) => j !== i))
                    }
                    aria-label={`Remove ${s.name || "segment"}`}
                    title="Remove segment"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <button
                className="pl-add"
                onClick={() =>
                  setSegments([...segments, { name: "", oneLiner: "" }])
                }
              >
                <Plus size={16} />
                Add segment
              </button>
            </div>
            {maxStep >= 2 && segmentsChanged && (
              <p className="pl-note">
                Generating personas again will replace the current personas and
                reactions.
              </p>
            )}
            <div className="pl-actions">
              <button className="pl-btn" onClick={() => setStep(0)}>
                <ArrowLeft size={15} />
                Product
              </button>
              {maxStep >= 2 && !segmentsChanged && (
                <button className="pl-btn" onClick={() => setStep(2)}>
                  Continue to personas
                </button>
              )}
              <button
                className="pl-btn pl-primary"
                disabled={
                  !!busy ||
                  !segments.length ||
                  segments.some((s) => !s.name.trim()) ||
                  (maxStep >= 2 && !segmentsChanged)
                }
                onClick={buildPersonas}
              >
                <Sparkles size={16} />
                {maxStep >= 2 ? "Generate personas again" : "Generate personas"}
              </button>
            </div>
          </section>
        )}

        {step === 2 && project && (
          <>
            {project.segments.map((s) => (
              <section className="pl-section" key={s._id}>
                <div className="pl-seg-title">
                  <h2>{s.name}</h2>
                  <p className="pl-hint">{s.oneLiner}</p>
                </div>
                <div className="pl-grid">
                  {s.personas.map((p) => (
                    <article className="pl-card" key={p._id}>
                      <h3>{p.name}</h3>
                      <p className="pl-meta">
                        {p.age} · {p.occupation} · {p.location}
                      </p>
                      <PersonaDetails p={p} />
                    </article>
                  ))}
                </div>
              </section>
            ))}
            <div className="pl-actions">
              <button className="pl-btn" onClick={() => setStep(1)}>
                <ArrowLeft size={15} />
                Segments
              </button>
              {maxStep >= 3 && (
                <button className="pl-btn" onClick={() => setStep(3)}>
                  View reactions
                </button>
              )}
              <button
                className="pl-btn pl-primary"
                disabled={!!busy}
                onClick={evaluate}
              >
                <Sparkles size={16} />
                {maxStep >= 3 ? "Evaluate again" : "Evaluate reactions"}
              </button>
            </div>
          </>
        )}

        {step === 3 && project && (
          <>
            {project.segments.map((s) => (
              <section className="pl-section" key={s._id}>
                <div className="pl-seg-title">
                  <h2>{s.name}</h2>
                  <p className="pl-hint">{s.oneLiner}</p>
                </div>
                <div className="pl-grid">
                  {s.personas.map((p) => {
                    const r = p.reaction || {};
                    return (
                      <article
                        className={`pl-card pl-reaction ${r.sentiment || ""}`}
                        key={p._id}
                      >
                        <div className="pl-reaction-head">
                          <div>
                            <h3>{p.name}</h3>
                            <p className="pl-meta">
                              {p.age} · {p.occupation} · {p.location}
                            </p>
                          </div>
                          {r.interestScore != null && (
                            <div className="pl-score">
                              <strong>{r.interestScore}</strong>/10
                            </div>
                          )}
                        </div>
                        {r.sentiment && (
                          <span className={`pl-sentiment ${r.sentiment}`}>
                            {r.sentiment}
                          </span>
                        )}
                        {r.quote && <blockquote>“{r.quote}”</blockquote>}
                        {r.wouldAdopt && (
                          <p>
                            <b>Would adopt:</b> {r.wouldAdopt}
                          </p>
                        )}
                        <div className="pl-two">
                          <div>
                            <h4>Likes</h4>
                            <ul>
                              {r.likes?.map((g) => (
                                <li key={g}>{g}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4>Concerns</h4>
                            <ul>
                              {r.concerns?.map((g) => (
                                <li key={g}>{g}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <details className="pl-details">
                          <summary>
                            <ChevronDown size={15} />
                            Persona details
                          </summary>
                          <PersonaDetails p={p} />
                        </details>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
            <div className="pl-actions">
              <button className="pl-btn" onClick={() => setStep(2)}>
                <ArrowLeft size={15} />
                Personas
              </button>
              <button className="pl-btn pl-primary" onClick={onHome}>
                <Plus size={16} />
                New product
              </button>
            </div>
          </>
        )}
      </main>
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
  if (!workspace) {
    return (
      <Home
        user={user}
        onSignOut={signOut}
        onNew={() => setWorkspace({ fresh: true })}
        onOpen={(project) => setWorkspace({ project })}
      />
    );
  }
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
