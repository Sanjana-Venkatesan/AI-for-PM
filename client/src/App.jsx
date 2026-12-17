import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, Lock, Pencil, Plus, RotateCcw, Sparkles, Trash2, Trophy, Upload } from "lucide-react";
import { ConfirmDelete } from "./Dialogs.jsx";
import { api } from "./api.js";
import Landing from "./Landing.jsx";
import Home from "./Home.jsx";
import Shell from "./Shell.jsx";
import { SHOW_SCORES } from "./ui.js";
import Workspace, { HUES, segAvg } from "./Persona.jsx";
import { Cover, Spectrum } from "./Visuals.jsx";
import EditableTitle from "./EditableTitle.jsx";
import TestLab from "./TestLab.jsx";
import InterviewChat from "./InterviewChat.jsx";
import Auto from "./Auto.jsx";
import { ModelPicker, Questions } from "./Intake.jsx";
import Assumptions from "./Assumptions.jsx";
import Validate from "./Validate.jsx";

const STEPS = ["Idea", "Assumptions", "Audience", "Personas", "Reactions", "Validate", "Test lab", "Interview"];
const stageStep = (s) => (s === "evaluated" ? 4 : s === "personas" ? 3 : s === "segments" ? 2 : s === "assumptions" ? 1 : 0);
const slim = (segs) => segs.map(({ name, oneLiner }) => ({ name, oneLiner }));
const titleOf = (s = "") => {
  const l = s.trim().split("\n")[0].replace(/^#+\s*/, "");
  return l.length > 60 ? l.slice(0, 57) + "…" : l || "New project";
};
const EXAMPLES = [
  "A weekly subscription that delivers home-cooked meals from neighbourhood home chefs to busy office workers.",
  "A foldable standing desk for small apartments, sold online and through furniture stores.",
  "A language exchange app where learners practise with native speakers in short voice calls.",
];
const TIPS = {
  intake: ["Reading your idea…", "Checking what you haven't said yet…", "Working out what we would otherwise have to guess…"],
  validate: ["Putting each assumption to the panel…", "Listening for who says it holds and who doesn't…", "Writing how to check the risky ones for real…"],
  audience: ["Reading your idea…", "Listing what has to be true for it to work…", "Looking for the three biggest groups…", "Separating who needs it from who just likes it…"],
  personas: ["Giving each person a name and a city…", "Working out what their Tuesday looks like…", "Adding the small, messy human details…", "Deciding who is a fan and who is a skeptic…"],
  reactions: ["Showing your idea to each person…", "Checking it against their budget and habits…", "Listening for the objections…", "Weighing it all up…"],
};

function Stepper({ step, stage, go }) {
  return (
    <nav className="stepper" aria-label="Progress">
      {STEPS.map((label, i) => {
        const done = i < stage, open = i <= stage || (i >= 5 && stage >= 3); // Validate, Test lab and Interview open once personas exist
        return (
          <button key={label} className={`st ${i === step ? "on" : ""} ${done ? "done" : ""}`} disabled={!open} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}>
            <span className="st-n">{done && i !== step ? <Check size={14} /> : i + 1}</span>
            <span className="st-l">{label}</span>
            {!open && <Lock size={12} className="st-lock" aria-hidden="true" />}
          </button>
        );
      })}
    </nav>
  );
}

function Working({ kind, label }) {
  const tips = TIPS[kind] || [];
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % Math.max(tips.length, 1)), 3200);
    return () => clearInterval(t);
  }, [kind]);
  return (
    <div className="working" role="status">
      <div className="pulse"><i /><i /><i /></div>
      <h2>{label}</h2>
      <p className="pl-hint" key={i}>{tips[i]}</p>
      <p className="pl-hint pl-small">This can take up to a minute.</p>
    </div>
  );
}

function Verdict({ segs, onPick }) {
  const ranked = segs.map((s, i) => ({ s, i, a: segAvg(s.personas) })).filter((r) => r.a != null).sort((x, y) => y.a - x.a);
  if (!ranked.length) return null;
  const top = ranked.filter((r) => r.a === ranked[0].a);
  const dots = segs.flatMap((s, si) => s.personas.filter((p) => p.reaction?.interestScore != null).map((p) => ({ p, hue: HUES[si % HUES.length] })));
  return (
    <div className="verdict">
      <div className="best">
        <div>
          <p className="pl-small"><Trophy size={14} style={{ verticalAlign: "-2px" }} /> {top.length > 1 ? "Strongest segments (tied)" : "Strongest segment"}</p>
          <h2>{top.map((t) => t.s.name).join(" and ")}</h2>
          {top.length === 1 && <p className="pl-hint">{top[0].s.oneLiner}</p>}
          <p><b>{ranked[0].a.toFixed(1)}</b> / 10 average interest</p>
        </div>
        <div>
          {ranked.map(({ s, i, a }) => (
            <div className="rank-row" key={s._id} style={{ "--h": HUES[i % HUES.length] }}>
              <span title={s.name}>{s.name}</span>
              <div className="bar"><i style={{ width: `${a * 10}%` }} /></div>
              <b>{a.toFixed(1)}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="spectrum-card">
        <h3>Everyone on one line</h3>
        <p className="pl-hint pl-small">Each face sits at their interest score. Click one to open their reaction.</p>
        <Spectrum items={dots} onPick={onPick} />
      </div>
    </div>
  );
}

function Board({ user, initialProject, onHome, onNew, onOpen, onSignOut }) {
  const [project, setProject] = useState(initialProject);
  const [step, setStep] = useState(initialProject ? stageStep(initialProject.stage) : 0);
  const [mode, setMode] = useState(initialProject?.inputType || "description");
  const [text, setText] = useState(initialProject?.input || "");
  const [model, setModel] = useState(initialProject?.businessModel || null);
  const [phase, setPhase] = useState("brief"); // brief | questions
  const [intake, setIntake] = useState(null);
  const [qs, setQs] = useState([]);
  const [segments, setSegments] = useState(initialProject ? slim(initialProject.segments) : []);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [selId, setSelId] = useState(null);
  const [askDelete, setAskDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [delError, setDelError] = useState("");
  const fileRef = useRef(null);

  const stage = project ? stageStep(project.stage) : 0;
  const segs = project?.segments || [];
  const briefDirty = !!project && (text !== project.input || mode !== project.inputType || model !== (project.businessModel || null));
  const segsDirty = !!project && JSON.stringify(segments) !== JSON.stringify(slim(segs));
  const segsValid = segments.length > 0 && segments.every((s) => s.name.trim());
  const count = segs.reduce((n, s) => n + s.personas.length, 0);

  const go = (n) => { setStep(n); setError(""); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const run = async (label, kind, fn) => {
    setBusy({ label, kind });
    setError("");
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(null); }
  };
  const rename = async (title) => {
    const r = await api.rename(project._id, title);
    setProject((p) => ({ ...p, title: r.title, titleEdited: true }));
  };
  const apply = (p, keepPeople) => {
    setProject(p);
    setSegments(slim(p.segments));
    if (!keepPeople) setSelId(null);
  };

  const askQuestions = () => run("Checking what's missing…", "intake", async () => {
    const r = await api.intake(text, mode, model);
    setIntake(r);
    setQs(r.questions.map((q) => ({ ...q, answer: "", unknown: false })));
    setPhase("questions");
  });
  const build = () => run("Finding your assumptions…", "audience", async () => {
    const clar = qs.map(({ id, question, why, answer, unknown }) => ({ id, question, why, answer, unknown }));
    apply(project ? await api.updateInput(project._id, text, mode, model, clar) : await api.create(text, mode, model, clar));
    setPhase("brief");
    go(1);
  });
  const regenerate = () => run("Re-reading your idea…", "audience", async () => { apply(await api.genAssumptions(project._id), true); });
  const testAssumptions = () => run("Testing your assumptions…", "validate", async () => { apply(await api.testAssumptions(project._id), true); });
  const buildPersonas = () => run("Writing your personas…", "personas", async () => {
    await api.saveSegments(project._id, segments);
    apply(await api.personas(project._id));
    go(3);
  });
  const evaluate = () => run("Gathering reactions…", "reactions", async () => {
    apply(await api.evaluate(project._id), true);
    go(4);
  });

  const load = async (f) => {
    if (!f) return;
    if (f.size > 1_000_000) return setError("That file is over 1 MB. Try a shorter .txt or .md file.");
    setError("");
    setText(await f.text());
  };
  const edit = (i, k, v) => setSegments(segments.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const pick = (p) => { setSelId(p._id); document.getElementById("ws")?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  const deleteProject = async () => {
    setDeleting(true);
    setDelError("");
    try { await api.remove(project._id); onHome(); }
    catch (e) { setDelError(e.message); setDeleting(false); }
  };

  const Back = ({ to }) => <button className="pl-btn" onClick={() => go(to)}><ArrowLeft size={15} /> Back</button>;

  const openId = (id) => api.get(id).then(onOpen).catch((e) => setError(e.message));
  const name = project ? project.title || titleOf(project.input) : "New project";

  return (
    <Shell user={user} onSignOut={onSignOut} onHome={onHome} onNew={onNew} onOpenId={openId} currentId={project?._id || "new"}
      crumbs={[{ label: "Projects", onClick: onHome }, { label: name }]}>
      <div className="proj-bar">
        <div className="proj-head">
          {project
            ? <Cover input={project.input} imagePrompt={project.imagePrompt} seed={project._id} className="thumb" />
            : <span className="thumb thumb-new"><Plus size={20} /></span>}
          <div className="proj-head-t">
            {project
              ? <EditableTitle value={name} onSave={rename} />
              : <h1 className="proj-title">New project</h1>}
            <p className="pl-hint pl-small">
              {project?.businessModel && <span className="pl-badge">{project.businessModel.toUpperCase()}</span>}
              {project ? "Click the title to rename" : "Describe your idea to get started"}
            </p>
          </div>
          {project && (
            <div className="proj-acts">
              {step !== 0 && <button className="pl-btn" onClick={() => go(0)}><Pencil size={14} /> Edit brief</button>}
              <button className="pl-btn pl-ghost" onClick={() => { setDelError(""); setAskDelete(true); }}><Trash2 size={14} /> Delete</button>
            </div>
          )}
        </div>
        <Stepper step={step} stage={stage} go={go} />
      </div>
      <main className="pl-main board">
        {error && <p className="pl-error" role="alert" style={{ marginBottom: 20 }}>{error}</p>}

        {busy ? <Working kind={busy.kind} label={busy.label} /> : (
          <div className="step" key={step}>
            {step === 0 && phase === "questions" && intake && (
              <Questions intake={intake} items={qs} setItems={setQs} model={model} rebuilding={!!project} onBack={() => setPhase("brief")} onSubmit={build} />
            )}

            {step === 0 && phase === "brief" && (
              <section className="step-card narrow">
                {project && <Cover input={project.input} imagePrompt={project.imagePrompt} seed={project._id} className="hero" />}
                <p className="eyebrow">Step 1 of 8</p>
                <h1>What are you building?</h1>
                <p className="lead">An app, a shop, a service: anything works. Say what it is, who it is for and how people get it. Varyant will find the bets your idea depends on.</p>
                <ModelPicker value={model} onChange={setModel} />
                <div className="callout col">
                  <div className="pills">
                    {[["description", "Describe it"], ["prd", "Paste a PRD"]].map(([k, l]) => (
                      <button key={k} className={`pill ${mode === k ? "on" : ""}`} onClick={() => setMode(k)}>{l}</button>
                    ))}
                  </div>
                  <textarea
                    className="pl-input"
                    rows={8}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={mode === "prd" ? "Paste your PRD here" : "What is it, who is it for, and how do people get it?"}
                  />
                  <div className="row-between">
                    <span className="pl-hint pl-small">{text.length.toLocaleString()} characters</span>
                    <button className="pl-link pl-small" onClick={() => fileRef.current?.click()}><Upload size={12} /> Attach a .txt or .md file</button>
                    <input ref={fileRef} type="file" accept=".txt,.md,.markdown" hidden onChange={(e) => { load(e.target.files[0]); e.target.value = ""; }} />
                  </div>
                </div>
                {!text.trim() && (
                  <div className="examples">
                    <span className="pl-hint pl-small">Not sure where to start? Try one:</span>
                    {EXAMPLES.map((x) => <button key={x} className="cs btn" onClick={() => { setMode("description"); setText(x); }}>{x}</button>)}
                  </div>
                )}
                <div className="nav">
                  {project && !briefDirty && <button className="pl-btn pl-primary" onClick={() => go(1)}>Continue <ArrowRight size={15} /></button>}
                  {(!project || briefDirty) && (
                    <button className="pl-btn pl-primary" disabled={!text.trim() || !model} onClick={askQuestions}>
                      <Sparkles size={15} /> {project ? "Update my idea" : "Next: a few questions"}
                    </button>
                  )}
                  {(!project || briefDirty) && !model && <span className="pl-hint pl-small">Choose B2B or B2C first.</span>}
                  {briefDirty && <button className="pl-link pl-small" onClick={() => { setText(project.input); setMode(project.inputType || "description"); setModel(project.businessModel || null); }}>Discard edits</button>}
                </div>
              </section>
            )}

            {step === 1 && project && (
              <Assumptions key={project._id + (project.assumptions || []).map((a) => a._id).join()} project={project} onSaved={(p) => apply(p, true)} onBack={() => go(0)} onNext={() => go(2)} regenerate={regenerate} />
            )}

            {step === 2 && (
              <section className="step-card">
                <p className="eyebrow">Step 3 of 8</p>
                <h1>Who is it for?</h1>
                <p className="lead">The three biggest groups we found. Rename, rewrite or swap them. Each description steers how its personas are written.</p>
                <div className="seg-cards">
                  {segments.map((s, i) => (
                    <div className="seg-card" key={i} style={{ "--h": HUES[i % HUES.length] }}>
                      <div className="sc-top">
                        <span className="sc-n">{i + 1}</span>
                        <button className="pl-icon-btn" aria-label={`Remove ${s.name || "segment"}`} onClick={() => setSegments(segments.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
                      </div>
                      <Auto className="pl-name" aria-label={`Segment ${i + 1} name`} value={s.name} placeholder="Segment name" onChange={(e) => edit(i, "name", e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
                      <Auto className="desc" aria-label={`Segment ${i + 1} description`} value={s.oneLiner} placeholder="Who they are and what they need" onChange={(e) => edit(i, "oneLiner", e.target.value)} />
                    </div>
                  ))}
                  {segments.length < 5 && (
                    <button className="seg-add" onClick={() => setSegments([...segments, { name: "", oneLiner: "" }])}><Plus size={18} /> Add a segment</button>
                  )}
                </div>
                <div className="nav">
                  <Back to={1} />
                  <span className="grow" />
                  {segsDirty && <button className="pl-link pl-small" onClick={() => setSegments(slim(segs))}><RotateCcw size={12} /> Reset to generated</button>}
                  {stage >= 3 && !segsDirty && <button className="pl-btn" onClick={buildPersonas} disabled={!segsValid}>Rewrite personas</button>}
                  {stage >= 3 && !segsDirty
                    ? <button className="pl-btn pl-primary" onClick={() => go(3)}>Continue <ArrowRight size={15} /></button>
                    : <button className="pl-btn pl-primary" disabled={!segsValid} onClick={buildPersonas}><Sparkles size={15} /> Write personas</button>}
                </div>
                {stage >= 3 && <p className="pl-hint pl-small nav-note">Rewriting replaces the current personas, reactions and panel results. Your interview, test history and research notes are kept.</p>}
              </section>
            )}

            {step === 3 && (
              <section className="step-card wide">
                <p className="eyebrow">Step 4 of 8</p>
                <h1>Meet your people</h1>
                <p className="lead">{count} people across {segs.length} segments. Open a profile and read through their day, or head to the interview to start asking questions.</p>
                <div id="ws"><Workspace segs={segs} selId={selId} setSelId={setSelId} evaluated={false} /></div>
                <div className="nav">
                  <Back to={2} />
                  <span className="grow" />
                  <button className="pl-btn" onClick={() => go(7)}>Interview</button>
                  <button className="pl-btn" onClick={() => go(6)}>Test lab</button>
                  <button className="pl-btn" onClick={() => go(5)}>Check assumptions</button>
                  {stage >= 4 && <button className="pl-btn" onClick={evaluate}>Run reactions again</button>}
                  {stage >= 4
                    ? <button className="pl-btn pl-primary" onClick={() => go(4)}>View reactions <ArrowRight size={15} /></button>
                    : <button className="pl-btn pl-primary" onClick={evaluate}><Sparkles size={15} /> See how they react</button>}
                </div>
              </section>
            )}

            {step === 4 && (
              <section className="step-card wide">
                <p className="eyebrow">Step 5 of 8</p>
                <h1>How they react</h1>
                <p className="lead">{SHOW_SCORES ? "Honest first reactions, scored. Open anyone to see why, then ask follow-ups in the interview." : "Honest first reactions: what pulls each person in and what holds them back. Open anyone to read theirs, then ask follow-ups in the interview."}</p>
                {SHOW_SCORES && <Verdict segs={segs} onPick={pick} />}
                <div id="ws"><Workspace segs={segs} selId={selId} setSelId={setSelId} evaluated /></div>
                <div className="nav">
                  <Back to={3} />
                  <span className="grow" />
                  <button className="pl-btn" onClick={evaluate}><RotateCcw size={14} /> Run reactions again</button>
                  <button className="pl-btn" onClick={() => go(7)}>Interview</button>
                  <button className="pl-btn pl-primary" onClick={() => go(5)}>Check your assumptions <ArrowRight size={15} /></button>
                </div>
              </section>
            )}

            {step === 5 && project && (
              <Validate project={project} setProject={setProject} onRun={testAssumptions} onBack={() => go(stage >= 4 ? 4 : 3)} onNext={() => go(6)} />
            )}

            {step === 6 && (
              <>
                <TestLab project={project} setProject={setProject} />
                <div className="nav">
                  <Back to={5} />
                  <span className="grow" />
                  <button className="pl-btn pl-primary" onClick={() => go(7)}>Interview <ArrowRight size={15} /></button>
                </div>
              </>
            )}

            {step === 7 && (
              <>
                <InterviewChat project={project} setProject={setProject} />
                <div className="nav">
                  <Back to={6} />
                </div>
              </>
            )}
          </div>
        )}
      </main>
      {askDelete && (
        <ConfirmDelete
          title="Delete this project?"
          body={`“${project.title || titleOf(project.input)}” and all of its assumptions, segments, personas and reactions will be permanently deleted. This cannot be undone.`}
          busy={deleting}
          error={delError}
          onCancel={() => setAskDelete(false)}
          onConfirm={deleteProject}
        />
      )}
    </Shell>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [workspace, setWorkspace] = useState(null);

  useEffect(() => { api.me().then(setUser).catch(() => setUser(null)); }, []);

  const signOut = () => { setUser(null); setWorkspace(null); };

  if (user === undefined)
    return <main className="pl-main"><p className="pl-busy"><Loader2 size={16} className="pl-spin" /> Loading…</p></main>;
  if (!user) return <Landing onUser={setUser} />;
  if (!workspace)
    return <Home user={user} onSignOut={signOut} onNew={() => setWorkspace({ fresh: true })} onOpen={(project) => setWorkspace({ project })} />;
  return (
    <Board
      key={workspace.project?._id || `new-${workspace.at || 0}`}
      user={user}
      initialProject={workspace.project || null}
      onHome={() => setWorkspace(null)}
      onNew={() => setWorkspace({ fresh: true, at: Date.now() })}
      onOpen={(project) => setWorkspace({ project })}
      onSignOut={signOut}
    />
  );
}