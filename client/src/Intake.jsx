import { ArrowLeft, Sparkles, TriangleAlert } from "lucide-react";

const MODELS = [
  { k: "b2c", t: "B2C", d: "You sell to individuals who pay for themselves or their household." },
  { k: "b2b", t: "B2B", d: "You sell to organisations, and professionals decide inside them." },
];

// The founder always chooses. Varyant never guesses the business model.
export function ModelPicker({ value, onChange }) {
  return (
    <div className="model-pick" role="radiogroup" aria-label="Business model">
      {MODELS.map((m) => (
        <button key={m.k} role="radio" aria-checked={value === m.k} className={`mp-opt ${value === m.k ? "on" : ""}`} onClick={() => onChange(m.k)}>
          <strong>{m.t}</strong>
          <span>{m.d}</span>
        </button>
      ))}
    </div>
  );
}

// What the brief doesn't say yet. Every question can be answered or marked "I don't know yet".
export function Questions({ intake, items, setItems, model, onBack, onSubmit, rebuilding }) {
  const set = (i, patch) => setItems(items.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  return (
    <section className="step-card narrow">
      <p className="eyebrow">Step 1 of 8</p>
      <h1>{items.length ? "What your brief doesn't say yet" : "Nothing important is missing"}</h1>
      <p className="lead">
        {items.length
          ? "Answer what you can. Anything you skip is treated as unknown, and Varyant will not fill it in for you."
          : "Your brief covers what Varyant needs. Continue to see the assumptions behind your idea."}
      </p>
      {intake.mismatch && (
        <div className="callout-soft mismatch" role="note">
          <b><TriangleAlert size={13} style={{ verticalAlign: "-2px" }} /> This reads like {intake.looksLike.toUpperCase()}, but you chose {model.toUpperCase()}</b>
          <p>{intake.mismatchNote} Go back to change your choice, or continue if you meant it.</p>
        </div>
      )}
      <div className="q-list">
        {items.map((q, i) => (
          <div className="q-card" key={q.id}>
            <label htmlFor={`q-${q.id}`}><strong>{q.question}</strong></label>
            {q.why && <p className="pl-hint pl-small">{q.why}</p>}
            {q.options?.length > 0 && (
              <div className="pills">
                {q.options.map((o) => (
                  <button key={o} className={`pill ${q.answer === o ? "on" : ""}`} onClick={() => set(i, { answer: o, unknown: false })}>{o}</button>
                ))}
              </div>
            )}
            <textarea
              id={`q-${q.id}`}
              className="pl-input boxed"
              rows={2}
              value={q.answer}
              disabled={q.unknown}
              placeholder={q.unknown ? "Marked as unknown" : "Your answer"}
              onChange={(e) => set(i, { answer: e.target.value, unknown: false })}
            />
            <label className="q-unknown">
              <input type="checkbox" checked={q.unknown} onChange={(e) => set(i, { unknown: e.target.checked, answer: e.target.checked ? "" : q.answer })} />
              I don't know yet
            </label>
          </div>
        ))}
      </div>
      <div className="nav">
        <button className="pl-btn" onClick={onBack}><ArrowLeft size={15} /> Back to brief</button>
        <span className="grow" />
        <button className="pl-btn pl-primary" onClick={onSubmit}><Sparkles size={15} /> {rebuilding ? "Rebuild assumptions and audience" : "Find my assumptions"}</button>
      </div>
      {rebuilding && <p className="pl-hint pl-small nav-note">Rebuilding replaces your assumptions, segments, personas and reactions. Interview and test history is kept.</p>}
    </section>
  );
}