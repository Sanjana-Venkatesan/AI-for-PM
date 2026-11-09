import { useEffect, useState } from "react";
import { FileText, Loader2, LogOut, Plus } from "lucide-react";
import { api } from "./api.js";
import TopBar from "./TopBar.jsx";

const STAGE = {
  segments: "Segments",
  personas: "Personas",
  evaluated: "Reactions",
};

export function UserBar({ user, onSignOut }) {
  const signOut = () => api.logout().then(onSignOut).catch(onSignOut);
  return (
    <>
      <span className="pl-user">{user.name}</span>
      <button className="pl-btn pl-btn-ghost" onClick={signOut}>
        <LogOut size={15} />
        Sign out
      </button>
    </>
  );
}

export default function Home({ user, onSignOut, onNew, onOpen }) {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    api
      .list()
      .then(setProjects)
      .catch((e) => {
        setError(e.message);
        setProjects([]);
      });
  }, []);

  const open = (id) => {
    setBusy(id);
    setError("");
    api
      .get(id)
      .then(onOpen)
      .catch((e) => setError(e.message))
      .finally(() => setBusy(""));
  };

  return (
    <>
      <TopBar>
        <UserBar user={user} onSignOut={onSignOut} />
      </TopBar>
      <main className="pl-main">
        <div className="pl-page-head">
          <div>
            <h1>Hello, {user.name?.split(" ")[0] || "there"}</h1>
            <p className="pl-hint">Your recent research projects.</p>
          </div>
          <button className="pl-btn pl-primary" onClick={onNew}>
            <Plus size={16} />
            New project
          </button>
        </div>
        {error && (
          <p className="pl-error" role="alert">
            {error}
          </p>
        )}
        {projects === null && (
          <p className="pl-busy">
            <Loader2 size={16} className="pl-spin" />
            Loading projects…
          </p>
        )}
        {projects?.length === 0 && !error && (
          <div className="pl-empty">
            <FileText size={28} />
            <p>No projects yet.</p>
            <button className="pl-btn pl-primary" onClick={onNew}>
              <Plus size={16} />
              Start your first project
            </button>
          </div>
        )}
        {projects?.length > 0 && (
          <div className="pl-grid">
            {projects.map((p) => (
              <button
                className="pl-project-card"
                key={p._id}
                disabled={busy === p._id}
                onClick={() => open(p._id)}
              >
                <span className="pl-badge">{STAGE[p.stage] || p.stage}</span>
                <p className="pl-clip">{p.input}</p>
                <p className="pl-hint pl-small">
                  {new Date(p.createdAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </button>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
