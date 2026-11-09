import { useEffect, useRef, useState } from "react";
import { ChevronDown, FileText, Loader2, LogOut, Plus } from "lucide-react";
import { api } from "./api.js";
import TopBar from "./TopBar.jsx";

const titleOf = (s = "") => {
  const l = s
    .trim()
    .split("\n")[0]
    .replace(/^#+\s*/, "");
  return l.length > 56 ? l.slice(0, 53) + "…" : l || "Untitled project";
};

const STAGE = {
  segments: "Segments",
  personas: "Personas",
  evaluated: "Reactions",
};

function ProfilePic({ user, large }) {
  const [bad, setBad] = useState(false);
  const cls = `pl-pfp ${large ? "lg" : ""}`;
  return user.picture && !bad ? (
    <img
      className={cls}
      src={user.picture}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setBad(true)}
    />
  ) : (
    <span className={cls}>
      {(user.name || user.email || "?")[0].toUpperCase()}
    </span>
  );
}

export function UserBar({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const signOut = () => api.logout().then(onSignOut).catch(onSignOut);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="pl-account" ref={ref}>
      <button
        className="pl-account-btn"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={user.email}
      >
        <ProfilePic user={user} />
        <span className="pl-user">{user.name}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="pl-menu" role="menu">
          <div className="pl-menu-id">
            <ProfilePic user={user} large />
            <div>
              <strong>{user.name}</strong>
              <span className="pl-hint pl-small">{user.email}</span>
            </div>
          </div>
          <button className="pl-menu-item" role="menuitem" onClick={signOut}>
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      )}
    </div>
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
                <h3>{titleOf(p.input)}</h3>
                <p className="pl-clip">{p.input}</p>
                <div className="pl-card-foot">
                  <span className="pl-badge">{STAGE[p.stage] || p.stage}</span>
                  <span className="pl-hint pl-small">
                    {new Date(p.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
