import { useEffect, useState } from "react";
import { api } from "./api.js";

const STAGE = { segments: "Segments", personas: "Personas", evaluated: "Reactions" };

export default function Home({ user, onSignOut, onNew, onOpen }) {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    api.list().then(setProjects).catch((e) => { setError(e.message); setProjects([]); });
  }, []);

  const open = (id) => {
    setBusy(id); setError("");
    api.get(id).then(onOpen).catch((e) => setError(e.message)).finally(() => setBusy(""));
  };

  const signOut = () => {
    api.logout().then(onSignOut).catch((e) => setError(e.message));
  };

  return (
    <main>
      <header>
        <div>
          <p className="eyebrow">Persona Lab</p>
          <h1>Hello, {user.name?.split(" ")[0] || "there"}</h1>
        </div>
        <button onClick={signOut}>Sign out</button>
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      <section>
        <div className="home-head">
          <h2>Recent projects</h2>
          <button className="plus" aria-label="New project" onClick={onNew}>+</button>
        </div>
        {projects === null && <p className="busy">Loading projects…</p>}
        {projects?.length === 0 && !error && <p className="hint">No projects yet. Start one with the plus button.</p>}
        {projects?.length > 0 && (
          <div className="grid">
            {projects.map((p) => (
              <button className="project-card" key={p._id} disabled={busy === p._id} onClick={() => open(p._id)}>
                <p className="clip">{p.input}</p>
                <p className="meta">{STAGE[p.stage] || p.stage} · {new Date(p.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</p>
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
