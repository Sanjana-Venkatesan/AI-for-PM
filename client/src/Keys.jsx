import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { api } from "./api.js";
import { Modal } from "./Dialogs.jsx";

const when = (s) => (s < 90 ? `${s}s` : s < 5400 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} hr`);

function Status({ s }) {
  if (!s || s.state === "ready") return <span className="key-badge ok">Ready</span>;
  if (s.state === "resting") return <span className="key-badge wait" title={s.message || ""}>Limit reached · back in {when(s.retryInSec)}</span>;
  return <span className="key-badge bad" title={s.message || ""}>Rejected</span>;
}

// Manage Groq keys. They are used in the order shown: when one is rate limited or out of quota the server
// moves to the next automatically, and comes back to it once its limit resets.
export default function KeysDialog({ onClose }) {
  const [keys, setKeys] = useState(null);
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState("");
  const [armed, setArmed] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => api.keys().then(setKeys).catch((e) => { setError(e.message); setKeys((k) => k || []); }), []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setAdding(true); setError("");
    try {
      // A paste can hold several keys (one per line or comma separated). Add them one by one and keep any that fail.
      const parts = value.split(/[\s,]+/).filter(Boolean);
      let left = parts;
      try {
        for (const k of parts) { await api.addKey(k, parts.length === 1 ? label : ""); left = left.slice(1); }
        setValue(""); setLabel("");
      } catch (err) { setValue(left.join("\n")); throw err; }
    } catch (err) { setError(err.message); }
    await load();
    setAdding(false);
  };
  const remove = async (id) => {
    if (armed !== id) { setArmed(id); setTimeout(() => setArmed((a) => (a === id ? "" : a)), 3500); return; }
    setRemoving(id); setError("");
    try { await api.removeKey(id); setArmed(""); await load(); } catch (err) { setError(err.message); }
    setRemoving("");
  };

  return (
    <Modal title="Groq API keys" onClose={onClose} wide>
      <p className="pl-hint">Add as many keys as you like. They are used in the order listed: when one hits its limit, the next takes over automatically, and the first is used again once its limit resets. Keys are stored encrypted and only the last four characters are shown.</p>

      <form className="key-form" onSubmit={add}>
        <input className="pl-input boxed key-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder="Label (optional)" aria-label="Key label" />
        <input className="pl-input boxed key-value" value={value} onChange={(e) => setValue(e.target.value)} placeholder="gsk_…  (paste one or several)" aria-label="Groq API key" type="password" autoComplete="off" spellCheck={false} />
        <button className="pl-btn pl-primary" disabled={!value.trim() || adding}>
          {adding ? <Loader2 size={15} className="pl-spin" /> : <Plus size={15} />} Add
        </button>
      </form>
      {error && <p className="pl-error" role="alert" style={{ marginTop: 12 }}>{error}</p>}

      <div className="key-head">
        <h3>Your keys</h3>
        <button className="pl-link pl-small" onClick={load}><RefreshCw size={12} /> Refresh status</button>
      </div>
      {keys === null && <p className="pl-busy"><Loader2 size={16} className="pl-spin" /> Loading…</p>}
      {keys?.length === 0 && <p className="key-empty"><KeyRound size={18} /> No keys added yet. The server falls back to the keys in its own configuration.</p>}
      <ol className="key-list">
        {keys?.map((k) => (
          <li key={k.id} className="key-row">
            <span className="key-n">{k.order}</span>
            <div className="key-meta">
              <b>{k.label}</b>
              <small>gsk_…{k.tail}</small>
            </div>
            <Status s={k.status} />
            <button className={`pl-btn key-del ${armed === k.id ? "armed" : ""}`} onClick={() => remove(k.id)} disabled={removing === k.id} aria-label={`Remove ${k.label}`}>
              {removing === k.id ? <Loader2 size={14} className="pl-spin" /> : <Trash2 size={14} />}
              {armed === k.id && "Confirm"}
            </button>
          </li>
        ))}
      </ol>
    </Modal>
  );
}