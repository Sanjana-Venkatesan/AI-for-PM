import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Paperclip, Send, Trash2, X } from "lucide-react";
import { api } from "./api.js";
import { HUES } from "./Persona.jsx";
import { Avatar } from "./Visuals.jsx";

const MAX_IMAGES = 4;
const EXAMPLES = [
  "Walk me through how you handle this today. What is the most annoying part?",
  "What would make you stop using this after a month?",
  "Here is our home screen. What do you notice first, and what is confusing?",
];
const when = (d) => new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const shotUrl = (projectId, id) => `/api/projects/${projectId}/attachments/${id}`;

// Screenshots are shrunk in the browser (max 1600 px, JPEG) so uploads stay small and fast.
async function shrink(file) {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) throw new Error("Screenshots must be PNG, JPEG, WebP or GIF images.");
  if (file.size > 15_000_000) throw new Error("That image is over 15 MB. Try a smaller screenshot.");
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  let url = "";
  for (const q of [0.88, 0.76, 0.64, 0.52]) {
    url = c.toDataURL("image/jpeg", q);
    if (url.length < 1_900_000) break;
  }
  return url;
}

function labelFor(segs, sel) {
  const total = segs.reduce((n, s) => n + s.personas.length, 0);
  if (sel.size === total) return "Everyone";
  const parts = [];
  segs.forEach((s) => {
    const chosen = s.personas.filter((p) => sel.has(p._id));
    if (chosen.length && chosen.length === s.personas.length) parts.push(s.name);
    else chosen.forEach((p) => parts.push(p.name));
  });
  return parts.length > 4 ? `${parts.slice(0, 3).join(", ")} +${parts.length - 3} more` : parts.join(", ");
}

function Turn({ t, projectId, onDelete, pending }) {
  return (
    <div className="iv-turn">
      <div className="iv-q">
        <div className="iv-q-meta">
          <span>To {t.to}{!pending && t.createdAt ? ` · ${when(t.createdAt)}` : ""}</span>
          {!pending && <button className="pl-icon-btn" aria-label="Delete this question and its answers" title="Delete this question and its answers" onClick={() => onDelete(t._id)}><Trash2 size={13} /></button>}
        </div>
        <p>{t.question}</p>
        {(pending ? t.imgs : t.imageIds)?.length > 0 && (
          <div className="iv-shots">
            {(pending ? t.imgs : t.imageIds).map((x, i) => {
              const src = pending ? x : shotUrl(projectId, x);
              return <a key={i} href={src} target="_blank" rel="noreferrer" title="Open full size"><img src={src} alt={`Screenshot ${i + 1}`} /></a>;
            })}
          </div>
        )}
      </div>
      <div className="iv-replies">
        {pending
          ? t.who.map((p) => <div className="iv-a typing" key={p._id} style={{ "--h": p.hue }}><Avatar p={p} hue={p.hue} size={38} /><div><b>{p.name}</b><p><i /><i /><i /></p></div></div>)
          : t.replies.map((r) => (
            <div className={`iv-a ${r.failed ? "failed" : ""}`} key={r.personaId} style={{ "--h": HUES[(r.segmentIndex || 0) % HUES.length] }}>
              <Avatar p={r} hue={HUES[(r.segmentIndex || 0) % HUES.length]} size={38} />
              <div><b>{r.name}</b><small>{r.segment}</small><p>{r.text}</p></div>
            </div>
          ))}
      </div>
    </div>
  );
}

export default function InterviewChat({ project, setProject }) {
  const segs = project.segments;
  const people = segs.flatMap((s, si) => s.personas.map((p) => ({ ...p, segmentName: s.name, hue: HUES[si % HUES.length] })));
  const key = people.map((p) => p._id).join();
  const [sel, setSel] = useState(() => new Set(people.map((p) => p._id)));
  const [text, setText] = useState("");
  const [images, setImages] = useState([]); // [{ url }] data URLs, already shrunk
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null);
  const fileRef = useRef(null);
  const endRef = useRef(null);
  const seen = useRef(null);

  const chat = project.chat || [];
  useEffect(() => { setSel(new Set(people.map((p) => p._id))); }, [key]); // personas were rewritten: ask everyone again
  useEffect(() => {
    // Scroll to the newest answer, but not on first load.
    if (seen.current !== null) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    seen.current = chat.length;
  }, [chat.length, !!pending]);

  const all = sel.size === people.length;
  const toggle = (ids, on) => setSel((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const segIds = (s) => s.personas.map((p) => p._id);
  const segFull = (s) => s.personas.length > 0 && s.personas.every((p) => sel.has(p._id));
  const segSome = (s) => s.personas.some((p) => sel.has(p._id));

  const addFiles = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    setError("");
    if (images.length + list.length > MAX_IMAGES) setError(`You can attach up to ${MAX_IMAGES} screenshots per question.`);
    try {
      const room = list.slice(0, Math.max(0, MAX_IMAGES - images.length));
      const urls = await Promise.all(room.map(shrink));
      setImages((a) => [...a, ...urls.map((url) => ({ url }))]);
    } catch (e) { setError(e.message); }
  };
  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
    if (files.length) { e.preventDefault(); addFiles(files); }
  };

  const canSend = !busy && text.trim() && sel.size > 0;
  const send = async () => {
    if (!canSend) return;
    const question = text.trim(), imgs = images.map((i) => i.url), chosen = people.filter((p) => sel.has(p._id));
    setBusy(true);
    setError("");
    setPending({ question, imgs, to: labelFor(segs, sel), who: chosen });
    try {
      const t = await api.ask(project._id, question, chosen.map((p) => p._id), imgs);
      setProject((p) => ({ ...p, chat: [...(p.chat || []), t] }));
      setText("");
      setImages([]);
    } catch (e) { setError(e.message); } finally { setBusy(false); setPending(null); }
  };
  const remove = async (id) => {
    try {
      await api.deleteTurn(project._id, id);
      setProject((p) => ({ ...p, chat: (p.chat || []).filter((t) => t._id !== id) }));
    } catch (e) { setError(e.message); }
  };

  return (
    <section className="step-card wide iv">
      <p className="eyebrow">Step 8 of 8 · Interview</p>
      <h1>Ask your people anything</h1>
      <p className="lead">Choose who to ask: everyone, a whole segment, or specific people. Attach screenshots and they will react to what they see. Everything stays in this project.</p>

      {chat.length === 0 && !pending && (
        <div className="examples">
          <span className="pl-hint pl-small">Not sure what to ask? Try one:</span>
          {EXAMPLES.map((x) => <button key={x} className="cs btn" onClick={() => setText(x)}>{x}</button>)}
        </div>
      )}

      <div className="iv-feed">
        {chat.map((t) => <Turn key={t._id} t={t} projectId={project._id} onDelete={remove} />)}
        {pending && <Turn t={pending} pending projectId={project._id} />}
        <div ref={endRef} />
      </div>

      <div className="iv-composer">
        <div className="iv-who">
          <div className="pills">
            <button className={`pill ${all ? "on" : ""}`} aria-pressed={all} disabled={busy} onClick={() => toggle(people.map((p) => p._id), true)}>Everyone</button>
            {segs.map((s, i) => (
              <button key={s._id} className={`pill ${segFull(s) && !all ? "on" : ""} ${segSome(s) && !segFull(s) ? "part" : ""}`} aria-pressed={segFull(s)} disabled={busy}
                style={{ "--h": HUES[i % HUES.length] }} onClick={() => (all ? setSel(new Set(segIds(s))) : toggle(segIds(s), !segFull(s)))}>
                {s.name}
              </button>
            ))}
          </div>
          <div className="iv-people">
            {people.map((p) => (
              <button key={p._id} className={`iv-chip ${sel.has(p._id) ? "on" : ""}`} aria-pressed={sel.has(p._id)} disabled={busy} style={{ "--h": p.hue }}
                title={`${p.name} · ${p.segmentName}`} onClick={() => (all ? setSel(new Set([p._id])) : toggle([p._id], !sel.has(p._id)))}>
                <Avatar p={p} hue={p.hue} size={26} />
                <span>{p.name.split(" ")[0]}</span>
                {sel.has(p._id) && <Check size={12} />}
              </button>
            ))}
          </div>
          <p className="pl-hint pl-small">{sel.size === 0 ? "Choose at least one person." : `Asking ${labelFor(segs, sel)}${sel.size > 1 && !all ? ` (${sel.size} people)` : ""}`}</p>
        </div>

        {images.length > 0 && (
          <div className="iv-attached">
            {images.map((im, i) => (
              <div key={i} className="iv-thumb">
                <img src={im.url} alt={`Attached screenshot ${i + 1}`} />
                <button aria-label="Remove screenshot" onClick={() => setImages(images.filter((_, j) => j !== i))}><X size={12} /></button>
              </div>
            ))}
          </div>
        )}

        <div className="iv-input">
          <button className="pl-icon-btn" aria-label="Attach screenshots" title="Attach screenshots (or paste one)" disabled={busy || images.length >= MAX_IMAGES} onClick={() => fileRef.current?.click()}><Paperclip size={18} /></button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          <textarea
            className="pl-input"
            rows={2}
            value={text}
            maxLength={1000}
            disabled={busy}
            placeholder="Ask a question. Paste or attach a screenshot to show them something."
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <button className="pl-btn pl-primary" disabled={!canSend} onClick={send} aria-label="Send">
            {busy ? <Loader2 size={16} className="pl-spin" /> : <Send size={16} />}
          </button>
        </div>
        {error && <p className="pl-error" role="alert">{error}</p>}
        {busy && <p className="pl-hint pl-small">{images.length ? "Reading your screenshots and gathering answers. This can take a minute." : "Gathering answers…"}</p>}
      </div>
    </section>
  );
}