import { useState } from "react";
import { AdoptMeter, Avatar, Gauge, MOOD } from "./Visuals.jsx";
import { SHOW_SCORES } from "./ui.js";

export const HUES = [243, 199, 160, 280, 38, 330];
const avg = (ps) => {
  const v = ps.map((p) => p.reaction?.interestScore).filter((x) => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
export const segAvg = avg;
const meta = (p) => [p.age && `${p.age}`, p.gender, p.occupation].filter(Boolean).join(" · ");

const Chips = ({ items, tone = "" }) =>
  items?.length > 0 && <div className="chipset">{items.map((x) => <span key={x} className={`cs ${tone}`}>{x}</span>)}</div>;

const Block = ({ title, items }) =>
  items?.length > 0 && (
    <div className="blk">
      <h4>{title}</h4>
      <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );

const Fact = ({ label, value }) => value ? <div className="fact"><span>{label}</span><b>{value}</b></div> : null;

function TechDots({ n }) {
  if (!n) return null;
  return (
    <div className="fact">
      <span>Tech comfort</span>
      <b className="dots" role="img" aria-label={`${n} out of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? "on" : ""} />)}</b>
    </div>
  );
}

function ProfileTab({ p }) {
  return (
    <div className="tab-body">
      {p.selfQuote && <blockquote className="selfquote">“{p.selfQuote}”</blockquote>}
      <p className="bio">{p.bio}</p>
      <Chips items={p.personality} />
      {p.quirk && <div className="callout-soft"><b>Little human detail</b><p>{p.quirk}</p></div>}
      <div className="cols">
        <Block title="Goals" items={p.goals} />
        <Block title="What drives them" items={p.motivations} />
        <Block title="Pain points" items={p.painPoints} />
      </div>
      {p.values?.length > 0 && <><h4 className="mini">Values</h4><Chips items={p.values} tone="alt" /></>}
    </div>
  );
}

function DayTab({ p }) {
  if (!p.dayInLife?.length) return <p className="pl-hint tab-body">No day-in-the-life was written for this persona. Rewrite personas to get one.</p>;
  return (
    <ol className="timeline tab-body">
      {p.dayInLife.map((d, i) => (
        <li key={i} style={{ "--i": i }}>
          <span className="t-time">{d.time || `Step ${i + 1}`}</span>
          <p>{d.moment}</p>
        </li>
      ))}
    </ol>
  );
}

function HabitsTab({ p }) {
  return (
    <div className="tab-body">
      {p.currentSolution && <div className="callout-soft"><b>How they cope today</b><p>{p.currentSolution}</p></div>}
      {p.buyingStyle && <div className="callout-soft"><b>How they decide and pay</b><p>{p.buyingStyle}</p></div>}
      <div className="cols">
        <Block title="Everyday behaviors" items={p.behaviors} />
        <Block title="Where they hang out" items={p.hangouts} />
        <Block title="Who they trust" items={p.influences} />
      </div>
      {p.tools?.length > 0 && <><h4 className="mini">Apps, devices and brands</h4><Chips items={p.tools} tone="alt" /></>}
    </div>
  );
}

function ReactionTab({ p, hue }) {
  const r = p.reaction;
  const [emoji, mood] = MOOD[r.sentiment] || [];
  return (
    <div className="tab-body react" style={{ "--h": hue }}>
      <div className="react-head">
        {SHOW_SCORES && <Gauge score={r.interestScore ?? 0} sentiment={r.sentiment} />}
        <div>
          <span className={`mood ${r.sentiment}`}><span aria-hidden="true">{emoji}</span> {mood}</span>
          {SHOW_SCORES && <AdoptMeter text={r.wouldAdopt} />}
        </div>
      </div>
      {r.quote && (
        <div className="bubble">
          <Avatar p={p} hue={hue} size={36} />
          <blockquote>“{r.quote}”</blockquote>
        </div>
      )}
      <div className="pull">
        {r.likes?.length > 0 && <div className="up"><h4>Pulls them in</h4><ul>{r.likes.map((g) => <li key={g}>{g}</li>)}</ul></div>}
        {r.concerns?.length > 0 && <div className="down"><h4>Holds them back</h4><ul>{r.concerns.map((g) => <li key={g}>{g}</li>)}</ul></div>}
      </div>
      {r.winThem && <div className="callout-soft win"><b>What would win them over</b><p>{r.winThem}</p></div>}
    </div>
  );
}

// Segment tabs -> persona cards -> dossier with tabs. Used for both the personas and reactions steps.
export default function Workspace({ segs, selId, setSelId, evaluated }) {
  const [tab, setTab] = useState("");
  const all = segs.flatMap((s, si) => s.personas.map((p) => ({ p, si })));
  const cur = all.find((x) => x.p._id === selId) || all[0];
  if (!cur) return <p className="pl-hint">No personas yet.</p>;
  const { p, si } = cur;
  const seg = segs[si];
  const hue = HUES[si % HUES.length];
  const tabs = [...(evaluated && p.reaction ? ["Reaction"] : []), "Profile", "Day in life", "Habits"];
  const active = tabs.includes(tab) ? tab : tabs[0];

  return (
    <div className="ws">
      <div className="seg-tabs" role="tablist">
        {segs.map((s, i) => {
          const a = avg(s.personas);
          return (
            <button key={s._id} role="tab" aria-selected={i === si} className={`seg-tab ${i === si ? "on" : ""}`} style={{ "--h": HUES[i % HUES.length] }}
              onClick={() => setSelId(s.personas[0]?._id)}>
              <span className="n">{i + 1}</span>
              <span className="seg-name">{s.name}</span>
              {SHOW_SCORES && evaluated && a != null && <b>{a.toFixed(1)}</b>}
            </button>
          );
        })}
      </div>
      <p className="seg-line" style={{ "--h": hue }}>{seg.oneLiner}</p>

      <div className="strip">
        {seg.personas.map((q) => {
          const [emoji] = MOOD[q.reaction?.sentiment] || [];
          return (
            <button key={q._id} className={`pcard ${q._id === p._id ? "on" : ""}`} style={{ "--h": hue }} onClick={() => setSelId(q._id)} aria-pressed={q._id === p._id}>
              <Avatar p={q} hue={hue} size={52} />
              <span className="pc-txt">
                <b>{q.name}</b>
                <small>{[q.age, q.occupation].filter(Boolean).join(", ")}</small>
              </span>
              {evaluated && q.reaction && <span className="pc-score" title={MOOD[q.reaction.sentiment]?.[1]}>{emoji}{SHOW_SCORES && ` ${q.reaction.interestScore}`}</span>}
            </button>
          );
        })}
      </div>

      <article className="dossier" key={p._id} style={{ "--h": hue }}>
        <header className="d-head">
          <Avatar p={p} hue={hue} size={92} />
          <div>
            <h2>{p.name}</h2>
            {p.tagline && <p className="tagline">{p.tagline}</p>}
            <p className="pl-meta">{meta(p)}{p.location ? ` · ${p.location}` : ""}</p>
          </div>
        </header>
        <div className="facts">
          <Fact label="Education" value={p.education} />
          <Fact label="Household" value={p.household} />
          <Fact label="Income" value={p.income} />
          <TechDots n={p.techComfort} />
        </div>
        <div className="tabs" role="tablist">
          {tabs.map((t) => <button key={t} role="tab" aria-selected={t === active} className={`tab ${t === active ? "on" : ""}`} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        {active === "Reaction" && <ReactionTab p={p} hue={hue} />}
        {active === "Profile" && <ProfileTab p={p} />}
        {active === "Day in life" && <DayTab p={p} />}
        {active === "Habits" && <HabitsTab p={p} />}
      </article>
    </div>
  );
}