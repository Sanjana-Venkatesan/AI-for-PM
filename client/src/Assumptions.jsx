import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Plus, RotateCcw, Trash2 } from "lucide-react";
import Auto from "./Auto.jsx";
import { api } from "./api.js";

export const CATS = { desirability: "Desirability", viability: "Viability", feasibility: "Feasibility", "go-to-market": "Go-to-market" };
const CAT_HINT = {
  desirability: "People have the problem and want this fix",
  viability: "They will pay, and the money works",
  feasibility: "It can be built and delivered",
  "go-to-market": "You can reach them at a sensible cost",
};
const GAP = { none: 3, weak: 2, some: 1 };
const EVID = [["none", "None yet"], ["weak", "Weak"], ["some", "Some"]];
const IMPORTANCE = [[1, "1 · Minor"], [2, "2 · Noticeable"], [3, "3 · Serious"], [4, "4 · Severe"], [5, "5 · The idea fails"]];
const BASIS = { stated: "You said it", implied: "Implied by your idea", founder: "Added by you" };
const LEVEL = { high: "High risk", medium: "Medium risk", low: "Low risk" };

// Same arithmetic as the server (importance x evidence gap), so the badge updates as you edit.
export const riskOf = (a) => {
  const score = (a.importance || 3) * GAP[a.evidence || "none"];
  return { score, level: score >= 10 ? "high" : score >= 5 ? "medium" : "low" };
};

const edit = (a) => ({ _id: a._id, statement: a.statement, category: a.category, importance: a.importance, evidence: a.evidence, basis: a.basis, whyItMatters: a.whyItMatters || "" });
const same = (x, y) => JSON.stringify(x.map(({ statement, category, importance, evidence }) => [statement, category, importance, evidence])) === JSON.stringify(y.map(({ statement, category, importance, evidence }) => [statement, category, importance, evidence]));

// Classic assumption map: how much it matters (up) against how much real evidence you have (right).
function RiskMap({ rows }) {
  const jump = (i) => document.getElementById(`as-${i}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  return (
    <div className="rmap-wrap">
      <div className="rmap-ylab">If it's false, how bad?</div>
      <div className="rmap" role="group" aria-label="Assumption map">
        {[5, 4, 3, 2, 1].flatMap((imp) => ["none", "weak", "some"].map((ev) => {
          const here = rows.map((a, i) => ({ a, i })).filter(({ a }) => a.importance === imp && a.evidence === ev);
          return (
            <div key={`${imp}-${ev}`} className={`rcell ${riskOf({ importance: imp, evidence: ev }).level}`}>
              {here.map(({ i }) => <button key={i} className="rdot" aria-label={`Assumption ${i + 1}`} onClick={() => jump(i)}>{i + 1}</button>)}
            </div>
          );
        }))}
      </div>
      <div className="rmap-xlab"><span>No evidence yet</span><span>Some real evidence</span></div>
    </div>
  );
}

export default function Assumptions({ project, onSaved, onBack, onNext, regenerate }) {
  const [rows, setRows] = useState(() => (project.assumptions || []).map(edit));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saved = project.assumptions || [];
  const dirty = !same(rows, saved);
  const valid = rows.length > 0 && rows.every((r) => r.statement.trim().length >= 8);
  const counts = useMemo(() => rows.reduce((c, a) => ({ ...c, [riskOf(a).level]: c[riskOf(a).level] + 1 }), { high: 0, medium: 0, low: 0 }), [rows]);
  const set = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const confirm = async () => {
    setBusy(true); setError("");
    try {
      if (dirty || project.stage === "assumptions") onSaved(await api.saveAssumptions(project._id, rows));
      onNext();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="step-card wide">
      <p className="eyebrow">Step 2 of 8</p>
      <h1>What has to be true</h1>
      <p className="lead">These are the bets your idea makes. Edit the wording, and be honest about how much real evidence you have. Your own belief doesn't count as evidence.</p>
      {error && <p className="pl-error" role="alert">{error}</p>}

      <div className="as-layout">
      <div className="as-list">
        {rows.map((a, i) => {
          const r = riskOf(a);
          return (
            <article className="as-card" id={`as-${i}`} key={a._id || `new-${i}`} data-risk={r.level}>
              <header>
                <span className="as-n">{i + 1}</span>
                <span className={`risk ${r.level}`}>{LEVEL[r.level]}</span>
                <span className="pl-hint pl-small">{BASIS[a.basis] || BASIS.founder}</span>
                <span className="grow" />
                <button className="pl-icon-btn" aria-label={`Remove assumption ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
              </header>
              <Auto aria-label={`Assumption ${i + 1}`} value={a.statement} placeholder="Something that must be true for this to work" onChange={(e) => set(i, { statement: e.target.value })} />
              <div className="as-fields">
                <label>Type
                  <select value={a.category} onChange={(e) => set(i, { category: e.target.value })}>
                    {Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label>If it's false
                  <select value={a.importance} onChange={(e) => set(i, { importance: Number(e.target.value) })}>
                    {IMPORTANCE.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label>Real evidence so far
                  <select value={a.evidence} onChange={(e) => set(i, { evidence: e.target.value })}>
                    {EVID.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </div>
              <p className="pl-hint pl-small">{CAT_HINT[a.category]}.{a.category === "feasibility" && " Customers can't judge this, so the simulated panel skips it. Check it with a builder or supplier."}</p>
              {a.whyItMatters && <p className="pl-small as-why">{a.whyItMatters}</p>}
            </article>
          );
        })}
        {rows.length < 12 && (
          <button className="seg-add" onClick={() => setRows([...rows, { statement: "", category: "desirability", importance: 3, evidence: "none", basis: "founder", whyItMatters: "" }])}><Plus size={18} /> Add an assumption</button>
        )}
      </div>

      <aside className="as-rail">
        <div className="rail-card">
          <h3>Assumption map</h3>
          <p className="pl-hint pl-small">How bad it would be if it's false, against how much real evidence you have. Click a number to jump to it.</p>
          <RiskMap rows={rows} />
          <div className="as-counts">
            <div className="high"><b>{counts.high}</b><span>High risk</span></div>
            <div className="medium"><b>{counts.medium}</b><span>Medium</span></div>
            <div className="low"><b>{counts.low}</b><span>Low</span></div>
          </div>
          <p className="pl-hint pl-small">High risk means it matters a lot and you have little to back it.</p>
        </div>
        {project.gaps?.length > 0 && (
          <div className="rail-card">
            <h3>Left out rather than guessed</h3>
            <ul className="gaps">{project.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            <p className="pl-small pl-hint">Answer these by editing your brief on step 1.</p>
          </div>
        )}
      </aside>
      </div>

      <div className="nav">
        <button className="pl-btn" onClick={onBack}><ArrowLeft size={15} /> Back</button>
        <span className="grow" />
        {dirty && <button className="pl-link pl-small" onClick={() => setRows(saved.map(edit))}><RotateCcw size={12} /> Discard edits</button>}
        <button className="pl-btn" disabled={busy} onClick={regenerate}>Re-extract from brief</button>
        <button className="pl-btn pl-primary" disabled={!valid || busy} onClick={confirm}>
          {project.stage === "assumptions" ? "Confirm assumptions" : dirty ? "Save and continue" : "Continue"} <ArrowRight size={15} />
        </button>
      </div>
      <p className="pl-hint pl-small nav-note">Re-extracting replaces this list. Changing a statement clears its panel result, but keeps your research notes.</p>
    </section>
  );
}