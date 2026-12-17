import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { api } from "./api.js";
import { CATS, riskOf } from "./Assumptions.jsx";
import { SHOW_SCORES } from "./ui.js";

const LEAN = {
  leans_true: ["Panel leans yes", "pos"],
  contested: ["Panel is split", "mix"],
  leans_false: ["Panel leans no", "neg"],
  unclear: ["Panel is unclear", "mute"],
  not_testable: ["Panel can't judge this", "mute"],
};
const STANCE = { holds: "Holds", unsure: "Unsure", fails: "Fails" };
const STATUS = [["untested", "Not started"], ["researching", "Researching"], ["supported", "Real evidence supports it"], ["refuted", "Real evidence refutes it"]];

function Strip({ counts }) {
  const t = (counts.holds || 0) + (counts.unsure || 0) + (counts.fails || 0);
  if (!t) return null;
  return (
    <div className="strip" role="img" aria-label={`${counts.holds} hold, ${counts.unsure} unsure, ${counts.fails} fail`}>
      {["holds", "unsure", "fails"].map((k) => counts[k] > 0 && <i key={k} className={k} style={{ flex: counts[k] }}>{counts[k]}</i>)}
    </div>
  );
}

function Card({ a, first, project, onLogged }) {
  const [status, setStatus] = useState(a.status || "untested");
  const [notes, setNotes] = useState(a.notes || "");
  const [state, setState] = useState("idle"); // idle | saving | saved
  const [error, setError] = useState("");
  const r = riskOf(a);
  const lean = a.signal?.lean && LEAN[a.signal.lean];
  const p = a.plan;
  const dirty = status !== (a.status || "untested") || notes !== (a.notes || "");

  const save = async () => {
    setState("saving"); setError("");
    try {
      const u = await api.logAssumption(project._id, a._id, { status, notes });
      onLogged(a._id, { status: u.status, notes: u.notes });
      setState("saved");
    } catch (e) { setError(e.message); setState("idle"); }
  };

  return (
    <article className="val-card" data-risk={r.level}>
      <header>
        {first && <span className="first">Test first</span>}
        <span className={`risk ${r.level}`}>{r.level} risk</span>
        <span className="pl-hint pl-small">{CATS[a.category]}</span>
      </header>
      <h3>{a.statement}</h3>

      <div className="panel-read">
        {SHOW_SCORES
          ? (lean ? <span className={`lean ${lean[1]}`}>{lean[0]}</span> : <span className="lean mute">Not run for this assumption</span>)
          : !lean && <span className="lean mute">Not run for this assumption</span>}
        {SHOW_SCORES && a.signal?.counts && <Strip counts={a.signal.counts} />}
        {a.signal?.read && <p>{a.signal.read}</p>}
        {a.signal?.checks?.length > 0 && (
          <details>
            <summary>Who said what ({a.signal.checks.length})</summary>
            <ul className="checks">
              {a.signal.checks.map((c) => (
                <li key={c.personaId}>{SHOW_SCORES && <span className={`stance ${c.stance}`}>{STANCE[c.stance]}</span>}<b>{c.name}</b> <span className="pl-hint pl-small">{c.segment}</span><p>{c.reason}</p></li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {p?.method && (
        <div className="plan">
          <h4>Check it in the real world</h4>
          <dl>
            <dt>Method</dt><dd>{p.method}{p.effort && <span className="pl-hint"> · {p.effort}</span>}</dd>
            <dt>Who to talk to</dt><dd>{p.who}</dd>
            <dt>How</dt><dd>{p.how}</dd>
          </dl>
          {p.questions?.length > 0 && <ul className="plan-q">{p.questions.map((q) => <li key={q}>{q}</li>)}</ul>}
          <div className="signals">
            {p.successSignal && <p className="sig win"><b>Supports it if</b>{p.successSignal}</p>}
            {p.killSignal && <p className="sig kill"><b>Rules it out if</b>{p.killSignal}</p>}
          </div>
        </div>
      )}

      <div className="log">
        <h4>What you've learned</h4>
        <div className="pills">
          {STATUS.map(([k, l]) => <button key={k} className={`pill ${status === k ? "on" : ""}`} onClick={() => { setStatus(k); setState("idle"); }}>{l}</button>)}
        </div>
        <textarea className="pl-input boxed" rows={2} value={notes} placeholder="Who you spoke to, what they said, what you saw" onChange={(e) => { setNotes(e.target.value); setState("idle"); }} />
        <div className="row-between">
          {error ? <span className="pl-error">{error}</span> : <span className="pl-hint pl-small">{state === "saved" ? "Saved" : "Only your own research moves an assumption to supported or refuted."}</span>}
          <button className="pl-btn" disabled={!dirty || state === "saving"} onClick={save}>
            {state === "saving" ? <Loader2 size={14} className="pl-spin" /> : state === "saved" && !dirty ? <Check size={14} /> : null} Save notes
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Validate({ project, setProject, onRun, onBack, onNext }) {
  const list = [...(project.assumptions || [])].sort((x, y) => (y.riskScore || 0) - (x.riskScore || 0));
  const report = project.assumptionReport;
  const ran = list.some((a) => a.signal?.lean);
  const first = new Set(report?.testFirst || []);
  const logged = (id, patch) => setProject((p) => ({ ...p, assumptions: p.assumptions.map((a) => (a._id === id ? { ...a, ...patch } : a)) }));
  const done = list.filter((a) => ["supported", "refuted"].includes(a.status)).length;

  return (
    <section className="step-card wide">
      <p className="eyebrow">Step 6 of 8</p>
      <h1>What to check before you build</h1>
      <p className="lead">Your simulated customers weigh in on each assumption, then Varyant suggests how to check the risky ones with real people.</p>
      <div className="callout-soft">
        <b>Simulated, not evidence</b>
        <p>The panel is fictional. Use it to decide where to look first. Only real conversations, sales and usage can show an assumption is true.</p>
      </div>

      {!ran ? (
        <div className="val-empty">
          <p>{list.length} assumptions are ready to test against your personas.</p>
          <button className="pl-btn pl-primary" onClick={onRun}><Sparkles size={15} /> Run the panel on my assumptions</button>
        </div>
      ) : (
        <>
          {report?.headline && <h2 className="val-head">{report.headline}</h2>}
          {report?.planError && <p className="pl-error">The real-world plans couldn't be written this time. Run the panel again to get them.</p>}
          <p className="pl-hint pl-small">{done} of {list.length} checked with real evidence. Sorted by risk.</p>
          <div className="val-list">
            {list.map((a) => <Card key={`${a._id}-${a.signal?.testedAt || ""}`} a={a} first={first.has(String(a._id))} project={project} onLogged={logged} />)}
          </div>
        </>
      )}

      <div className="nav">
        <button className="pl-btn" onClick={onBack}><ArrowLeft size={15} /> Back</button>
        <span className="grow" />
        {ran && <button className="pl-btn" onClick={onRun}><RotateCcw size={14} /> Run the panel again</button>}
        <button className="pl-btn pl-primary" onClick={onNext}>Open test lab <ArrowRight size={15} /></button>
      </div>
    </section>
  );
}