import { useEffect, useState } from "react";
import { api } from "./api.js";
import Landing from "./Landing.jsx";
import Home from "./Home.jsx";

const STEPS = ["Product", "Segments", "Personas", "Reactions"];

function stageStep(stage) {
  if (stage === "personas") return 2;
  if (stage === "evaluated") return 3;
  if (stage === "segments") return 1;
  return 0;
}

function Wizard({ initialProject, onHome }) {
  const [project, setProject] = useState(initialProject);
  const [step, setStep] = useState(initialProject ? stageStep(initialProject.stage) : 0);
  const [mode, setMode] = useState(initialProject?.inputType || "description");
  const [text, setText] = useState(initialProject?.input || "");
  const [segments, setSegments] = useState(initialProject?.segments?.map(({ name, oneLiner }) => ({ name, oneLiner })) || []);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const run = async (label, fn) => {
    setBusy(label); setError("");
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(""); }
  };

  const start = () => run("Finding segments…", async () => {
    const p = await api.create(text, mode);
    setProject(p); setSegments(p.segments.map(({ name, oneLiner }) => ({ name, oneLiner }))); setStep(1);
  });
  const buildPersonas = () => run("Writing personas…", async () => {
    await api.saveSegments(project._id, segments);
    setProject(await api.personas(project._id)); setStep(2);
  });
  const evaluate = () => run("Evaluating reactions…", async () => {
    setProject(await api.evaluate(project._id)); setStep(3);
  });

  const edit = (i, k, v) => setSegments(segments.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  return (
    <main>
      <header>
        <h1>Persona Lab</h1>
        <div className="actions">
          <button onClick={onHome}>Projects</button>
          <nav>{STEPS.map((s, i) => <span key={s} className={i === step ? "on" : i < step ? "done" : ""}>{s}</span>)}</nav>
        </div>
      </header>

      {error && <p className="error" role="alert">{error}</p>}
      {busy && <p className="busy" role="status">{busy}</p>}

      {step === 0 && (
        <section>
          <div className="tabs">
            <button className={mode === "description" ? "on" : ""} onClick={() => setMode("description")}>Product description</button>
            <button className={mode === "prd" ? "on" : ""} onClick={() => setMode("prd")}>PRD</button>
          </div>
          <textarea rows={mode === "prd" ? 16 : 8} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={mode === "prd" ? "Paste your PRD here…" : "Describe the product: what it is, who it's for, how people get it (app, store, service…)"} />
          <input type="file" accept=".txt,.md" onChange={async (e) => e.target.files[0] && setText(await e.target.files[0].text())} />
          <button className="primary" disabled={!text.trim() || busy} onClick={start}>Find segments</button>
        </section>
      )}

      {step === 1 && (
        <section>
          <p className="hint">Edit, remove, or add segments. Each one-liner guides how personas are written.</p>
          {segments.map((s, i) => (
            <div className="row" key={i}>
              <input value={s.name} onChange={(e) => edit(i, "name", e.target.value)} placeholder="Segment name" />
              <input value={s.oneLiner} onChange={(e) => edit(i, "oneLiner", e.target.value)} placeholder="One line: who they are and what they need" />
              <button onClick={() => setSegments(segments.filter((_, j) => j !== i))} aria-label="Remove segment">Remove</button>
            </div>
          ))}
          <div className="actions">
            <button onClick={() => setSegments([...segments, { name: "", oneLiner: "" }])}>Add segment</button>
            <button className="primary" disabled={busy || !segments.length || segments.some((s) => !s.name.trim())} onClick={buildPersonas}>Generate personas</button>
          </div>
        </section>
      )}

      {step >= 2 && project.segments.map((s) => (
        <section key={s._id}>
          <h2>{s.name}</h2><p className="hint">{s.oneLiner}</p>
          <div className="grid">
            {s.personas.map((p) => (
              <article key={p._id}>
                <h3>{p.name}</h3>
                <p className="meta">{p.age}, {p.occupation}, {p.location}</p>
                <p>{p.bio}</p>
                <b>Goals</b><ul>{p.goals?.map((g) => <li key={g}>{g}</li>)}</ul>
                <b>Pain points</b><ul>{p.painPoints?.map((g) => <li key={g}>{g}</li>)}</ul>
                {p.reaction?.sentiment && (
                  <div className={`reaction ${p.reaction.sentiment}`}>
                    <div className="score"><strong>{p.reaction.interestScore}/10</strong> {p.reaction.sentiment}</div>
                    <blockquote>{p.reaction.quote}</blockquote>
                    <p><b>Adopt?</b> {p.reaction.wouldAdopt}</p>
                    <b>Likes</b><ul>{p.reaction.likes?.map((g) => <li key={g}>{g}</li>)}</ul>
                    <b>Concerns</b><ul>{p.reaction.concerns?.map((g) => <li key={g}>{g}</li>)}</ul>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}

      {step === 2 && <div className="actions"><button onClick={() => setStep(1)}>Back to segments</button><button className="primary" disabled={busy} onClick={evaluate}>Evaluate reactions</button></div>}
      {step === 3 && <div className="actions"><button onClick={onHome}>New product</button></div>}
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [workspace, setWorkspace] = useState(null);

  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <main><p className="busy">Loading…</p></main>;
  if (!user) return <Landing onUser={setUser} />;
  if (!workspace) {
    return (
      <Home
        user={user}
        onSignOut={() => { setUser(null); setWorkspace(null); }}
        onNew={() => setWorkspace({ fresh: true })}
        onOpen={(project) => setWorkspace({ project })}
      />
    );
  }
  return <Wizard initialProject={workspace.project || null} onHome={() => setWorkspace(null)} />;
}
