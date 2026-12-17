import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Pencil } from "lucide-react";

// Project heading: click it (or the pencil) to rename. Enter or clicking away saves, Esc cancels.
export default function EditableTitle({ value, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const active = useRef(false); // true only while the input is open; Esc clears it so a late blur cannot save

  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const commit = async () => {
    if (!active.current) return;
    const t = draft.replace(/\s+/g, " ").trim();
    if (!t || t === value) { active.current = false; setEditing(false); setErr(""); return; }
    setSaving(true);
    try { await onSave(t); active.current = false; setEditing(false); setErr(""); }
    catch (e) { setErr(e.message || "Could not rename"); }
    finally { setSaving(false); }
  };

  if (editing) {
    return (
      <div className="title-edit">
        <input
          className="title-input" autoFocus maxLength={80} value={draft} disabled={saving} aria-label="Project title"
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") { active.current = false; setDraft(value); setEditing(false); setErr(""); }
          }}
        />
        {saving ? <Loader2 size={16} className="pl-spin" /> : <Check size={16} />}
        {err && <span className="pl-error pl-small" role="alert">{err}</span>}
      </div>
    );
  }
  return (
    <h1 className="proj-title">
      <button className="title-btn" onClick={() => { active.current = true; setEditing(true); }} title="Rename project">
        <span>{value}</span><Pencil size={15} aria-label="Rename" />
      </button>
    </h1>
  );
}