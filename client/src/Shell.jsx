import { useEffect, useState } from "react";
import { ChevronRight, FolderOpen, KeyRound, LogOut, Menu, Moon, Plus, Sun, X } from "lucide-react";
import { api } from "./api.js";
import { hash } from "./art.js";
import { useTheme } from "./theme.js";
import KeysDialog from "./Keys.jsx";

const short = (s = "", n = 34) => {
  const l = s.trim().split("\n")[0].replace(/^#+\s*/, "");
  return l.length > n ? l.slice(0, n - 1) + "…" : l || "Untitled project";
};
export const projectName = (p) => p.title || short(p.input, 60);
export const dotHue = (p) => hash(String(p._id || p.input || "")) % 360;

export function ProfilePic({ user, large }) {
  const [bad, setBad] = useState(false);
  const cls = `pl-pfp ${large ? "lg" : ""}`;
  return user.picture && !bad
    ? <img className={cls} src={user.picture} alt="" referrerPolicy="no-referrer" onError={() => setBad(true)} />
    : <span className={cls}>{(user.name || user.email || "?")[0].toUpperCase()}</span>;
}

// App frame for signed-in pages: left sidebar (workspace, recent projects, settings, account)
// and a top bar with breadcrumbs. Pages render their content as children.
export default function Shell({ user, onSignOut, onHome, onNew, onOpenId, recent, currentId, crumbs = [], actions, children }) {
  const { dark, toggle } = useTheme();
  const [own, setOwn] = useState(null); // project list fetched here when the page doesn't pass one
  const [keysOpen, setKeysOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const list = recent ?? own;

  useEffect(() => {
    if (recent) return;
    let live = true;
    api.list().then((l) => live && setOwn(l)).catch(() => live && setOwn([]));
    return () => { live = false; };
  }, [recent]);

  useEffect(() => {
    if (!navOpen) return;
    const esc = (e) => e.key === "Escape" && setNavOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [navOpen]);

  const signOut = () => api.logout().then(onSignOut).catch(onSignOut);
  const close = (fn) => (...a) => { setNavOpen(false); fn?.(...a); };
  const first = user.name?.split(" ")[0];

  return (
    <div className={`shell ${navOpen ? "nav-open" : ""}`}>
      <aside className="sb" aria-label="Workspace">
        <div className="sb-brand">
          <img className="sb-logo" src="/logo.jpg" alt="" />
          <div className="sb-brand-t">
            <b>Varyant</b>
            <small>{first ? `${first}'s workspace` : "Workspace"}</small>
          </div>
          <button className="pl-icon-btn sb-close" aria-label="Close menu" onClick={() => setNavOpen(false)}><X size={18} /></button>
        </div>

        <button className="pl-btn pl-primary sb-new" onClick={close(onNew)}><Plus size={16} /> New project</button>

        <nav className="sb-nav">
          <p className="sb-sec">Workspace</p>
          <button className={`sb-item ${!currentId ? "on" : ""}`} onClick={close(onHome)} aria-current={!currentId ? "page" : undefined}>
            <FolderOpen size={16} /> Projects
            {list?.length > 0 && <span className="sb-ct">{list.length}</span>}
          </button>

          {list?.length > 0 && (
            <>
              <p className="sb-sec">Recent</p>
              {list.slice(0, 5).map((p) => (
                <button key={p._id} className={`sb-item ${p._id === currentId ? "on" : ""}`} title={projectName(p)}
                  aria-current={p._id === currentId ? "page" : undefined}
                  onClick={close(() => p._id !== currentId && onOpenId?.(p._id))}>
                  <i className="sb-dot" style={{ "--h": dotHue(p) }} />
                  <span className="sb-txt">{projectName(p)}</span>
                </button>
              ))}
            </>
          )}
        </nav>

        <div className="sb-foot">
          <p className="sb-sec">Settings</p>
          <button className="sb-item" onClick={close(() => setKeysOpen(true))}><KeyRound size={16} /> Groq API keys</button>
          <button className="sb-item" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
            {dark ? <Sun size={16} /> : <Moon size={16} />} {dark ? "Light mode" : "Dark mode"}
          </button>
          <div className="sb-me" title={user.email}>
            <ProfilePic user={user} />
            <div className="sb-me-t">
              <b>{user.name}</b>
              <small>{user.email}</small>
            </div>
            <button className="pl-icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="sb-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />

      <div className="shell-main">
        <header className="tb">
          <button className="pl-icon-btn tb-menu" aria-label="Open menu" onClick={() => setNavOpen(true)}><Menu size={18} /></button>
          <nav className="tb-crumbs" aria-label="Breadcrumb">
            <button className="tb-crumb" onClick={onHome}>Varyant</button>
            {crumbs.map((c, i) => (
              <span key={i} className="tb-crumb-wrap">
                <ChevronRight size={14} className="tb-sep" />
                {c.onClick
                  ? <button className="tb-crumb" onClick={c.onClick}>{c.label}</button>
                  : <span className="tb-crumb cur" aria-current="page">{c.label}</span>}
              </span>
            ))}
          </nav>
          {actions && <div className="tb-actions">{actions}</div>}
        </header>
        {children}
      </div>
      {keysOpen && <KeysDialog onClose={() => setKeysOpen(false)} />}
    </div>
  );
}
