import { useState } from "react";
import { Loader2, Sparkles, Trash2 } from "lucide-react";
import { api } from "./api.js";
import { HUES } from "./Persona.jsx";
import { Avatar, MOOD } from "./Visuals.jsx";
import { SHOW_SCORES } from "./ui.js";

const EXAMPLES = [
  "Feature: you can pause or skip any week up to the night before, with no fee.",
  "Pricing: ₹399 a week, or ₹1,299 a month if you pay upfront.",
  "Question: how would you feel about us asking for your phone number before you see any prices?",
];
const when = (d) => new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const short = (s = "", n = 70) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const hueOf = (row) => HUES[(row.segmentIndex || 0) % HUES.length];

function Stat({ label, value, sub }) {
  return <div className="tl-stat"><span>{label}</span><b>{value ?? "–"}</b>{sub && <small>{sub}</small>}</div>;
}

function List({ title, items }) {
  if (!items?.length) return null;
  return <div className="tl-list"><h4>{title}</h4><ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>;
}

function Readout({ test }) {
  const { stats: st, summary: sm } = test;
  return (
    <div className="tl-readout">
      {sm ? (
        <div className="tl-headline">
          <h2>{sm.headline}</h2>
          <p>{sm.verdict}</p>
        </div>
      ) : <p className="pl-hint">The written summary could not be generated this time. {SHOW_SCORES ? "The numbers and every reaction are below." : "Every reaction is below."}</p>}

      {SHOW_SCORES && <>
      <div className="tl-stats">
        <Stat label="Average interest" value={st.avg != null ? `${st.avg} / 10` : null} />
        <Stat label="Into it" value={st.sentiment.positive} sub={`of ${st.n}`} />
        <Stat label="On the fence" value={st.sentiment.mixed} sub={`of ${st.n}`} />
        <Stat label="Not for me" value={st.sentiment.negative} sub={`of ${st.n}`} />
        <Stat label="Would adopt" value={`${st.adopt.yes} · ${st.adopt.maybe} · ${st.adopt.no}`} sub="yes · maybe · no" />
      </div>

      <div className="tl-seg">
        <h4>By segment</h4>
        {st.bySegment.map((s) => (
          <div className="rank-row" key={s.name} style={{ "--h": HUES[(s.index || 0) % HUES.length] }}>
            <span title={s.name}>{s.name}</span>
            <div className="bar"><i style={{ width: `${(s.avg || 0) * 10}%` }} /></div>
            <b>{s.avg != null ? s.avg.toFixed(1) : "–"}</b>
          </div>
        ))}
      </div>
      </>}

      {sm && (
        <div className="tl-cols">
          <List title="What most of them agreed on" items={sm.agree} />
          {sm.objections?.length > 0 && (
            <div className="tl-list">
              <h4>Biggest objections</h4>
              <ul>{sm.objections.map((o, i) => <li key={i}>{o.point}{o.who?.length > 0 && <small> — {o.who.join(", ")}</small>}</li>)}</ul>
            </div>
          )}
          <List title="Where they disagreed" items={sm.splits} />
          <List title="What to change" items={sm.recommendations} />
          <List title="Worth testing next" items={sm.followUps} />
        </div>
      )}
    </div>
  );
}

function Panel({ test }) {
  return (
    <div className="tl-panel">
      <h3>Every reaction</h3>
      {test.rows.map((r) => {
        const [emoji, mood] = MOOD[r.sentiment] || [];
        const hue = hueOf(r);
        return (
          <article className="tl-row" key={r.personaId} style={{ "--h": hue }}>
            <Avatar p={r} hue={hue} size={46} />
            <div className="tl-body">
              <header>
                <b>{r.name}</b>
                <small>{[r.segment, r.age, r.occupation].filter(Boolean).join(" · ")}</small>
                <span className="tl-score" title={mood}>{emoji}{SHOW_SCORES && ` ${r.interestScore}`}</span>
              </header>
              <p className="tl-quote">“{r.quote}”</p>
              {r.concerns?.length > 0 && (
                <div className="chipset">
                  {r.concerns.slice(0, 3).map((c) => <span key={c} className="cs alt">{c}</span>)}
                </div>
              )}
              {r.winThem && <p className="pl-hint pl-small">To win them: {r.winThem}</p>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default function TestLab({ project, setProject }) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);

  const tests = [...(project.tests || [])].reverse(); // newest first
  const current = tests.find((t) => t._id === openId) || tests[0];
  const people = project.segments.reduce((n, s) => n + s.personas.length, 0);

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const t = await api.runTest(project._id, prompt);
      setProject((p) => ({ ...p, tests: [...(p.tests || []), t] }));
      setOpenId(t._id);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const remove = async (id) => {
    try {
      await api.deleteTest(project._id, id);
      setProject((p) => ({ ...p, tests: (p.tests || []).filter((t) => t._id !== id) }));
      if (openId === id) setOpenId(null);
    } catch (e) { setError(e.message); }
  };

  return (
    <section className="step-card wide">
      <p className="eyebrow">Step 7 of 8 · Test lab</p>
      <h1>Try it on everyone at once</h1>
      <p className="lead">Put a feature, price, message or question in front of all {people} people. Each reacts on their own, and you get one combined readout.</p>

      <div className="callout col">
        <textarea
          className="pl-input"
          rows={4}
          value={prompt}
          maxLength={2000}
          disabled={busy}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="What do you want to test? A feature, a price, a tagline, or a question you'd ask them."
        />
        {!prompt.trim() && (
          <div className="examples">
            {EXAMPLES.map((x) => <button key={x} className="cs btn" onClick={() => setPrompt(x)}>{x}</button>)}
          </div>
        )}
        <div className="row-between">
          <span className="pl-hint pl-small">{prompt.length.toLocaleString()} / 2,000</span>
          <button className="pl-btn pl-primary" disabled={busy || !prompt.trim()} onClick={run}>
            {busy ? <Loader2 size={15} className="pl-spin" /> : <Sparkles size={15} />} {busy ? "Gathering the panel…" : "Test with everyone"}
          </button>
        </div>
        {busy && <p className="pl-hint pl-small">This can take up to a minute.</p>}
      </div>
      {error && <p className="pl-error" role="alert" style={{ marginTop: 16 }}>{error}</p>}

      {current && (
        <div className="tl-out" key={current._id}>
          <p className="pl-hint pl-small tl-ran">Reaction test · {when(current.createdAt)}</p>
          <div className="tl-asked"><b>Tested</b><p>{current.prompt}</p></div>
          <Readout test={current} />
          <Panel test={current} />
        </div>
      )}

      {tests.length > 0 && (
        <div className="tl-history">
          <h3>All tests</h3>
          {tests.map((t) => (
            <div key={t._id} className={`tl-hist ${t._id === current?._id ? "on" : ""}`}>
              <button onClick={() => { setOpenId(t._id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                <b>{short(t.prompt)}</b>
                <small>{SHOW_SCORES && t.stats?.avg != null ? `${t.stats.avg}/10 · ` : ""}{when(t.createdAt)}</small>
              </button>
              <button className="pl-icon-btn" aria-label="Delete this test" onClick={() => remove(t._id)}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}