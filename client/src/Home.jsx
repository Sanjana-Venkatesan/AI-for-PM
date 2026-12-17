import { useEffect, useMemo, useState } from "react";
import { ArrowRight, FileText, FolderOpen, Layers, LayoutGrid, List, ListChecks, Loader2, Plus, Search, Star, Trash2, TriangleAlert, Users } from "lucide-react";
import { api } from "./api.js";
import Shell, { projectName } from "./Shell.jsx";
import { Cover } from "./Visuals.jsx";
import { ConfirmDelete } from "./Dialogs.jsx";
import { SHOW_SCORES } from "./ui.js";

const STAGE = {
  assumptions: "Assumptions",
  segments: "Audience",
  personas: "Personas",
  evaluated: "Reactions",
};

// How far along a project is: Idea -> Assumptions -> Audience -> Personas -> Reactions
const DONE = { assumptions: 2, segments: 3, personas: 4, evaluated: 5 };
const STEP_NAMES = ["Idea", "Assumptions", "Audience", "Personas", "Reactions"];
const VIEW_KEY = "pl-view";
const WEEK = 7 * 24 * 3600 * 1000;

const ago = (d) => {
  if (!d || Number.isNaN(new Date(d).getTime())) return "recently";
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days} day${days > 1 ? "s" : ""} ago`;
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};
const readView = () => { try { return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "cards"; } catch { return "cards"; } };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function StageBadge({ stage }) {
  const done = DONE[stage] ?? 1;
  return <span className={`stage-badge s${done}`}><i />{STAGE[stage] || "Idea"}</span>;
}

function Progress({ stage, labelled }) {
  const done = DONE[stage] ?? 1;
  return (
    <div className="pc-prog">
      {labelled && <small><span>Progress</span><b>{done} of 5 · {STEP_NAMES[done - 1]}</b></small>}
      <div className="pc-progress" role="img" aria-label={`${done} of 5 steps done: ${STEP_NAMES.slice(0, done).join(", ")}`}>
        {STEP_NAMES.map((s, i) => <i key={s} className={i < done ? "on" : ""} title={s} />)}
      </div>
    </div>
  );
}

function Chips({ names, max = 2 }) {
  if (!names.length) return <span className="pc-none">No segments yet</span>;
  return (
    <div className="pc-chips">
      {names.slice(0, max).map((n, i) => <span key={i} className="pc-chip" title={n}>{n}</span>)}
      {names.length > max && <span className="pc-chip more" title={names.slice(max).join(", ")}>+{names.length - max}</span>}
    </div>
  );
}

function ProjectCard({ p, busy, onOpen, onDelete }) {
  const names = p.segmentNames || [];
  return (
    <article className="pl-project-card">
      <button className="pc-main" disabled={busy} onClick={onOpen}>
        <div className="pc-media">
          <Cover input={p.input} imagePrompt={p.imagePrompt} seed={p._id} className="card-cover" />
          <span className="pc-stage"><StageBadge stage={p.stage} /></span>
          {p.businessModel && <span className="pc-model">{p.businessModel.toUpperCase()}</span>}
          {busy && <span className="pc-loading"><Loader2 size={22} className="pl-spin" /></span>}
        </div>
        <div className="pc-body">
          <h3>{projectName(p)}</h3>
          <p className="pl-clip">{p.input}</p>
          <Chips names={names} />
          <Progress stage={p.stage} labelled />
          <div className="pc-stats">
            <span><ListChecks size={14} />{p.assumptionCount ? plural(p.assumptionCount, "assumption") : "No assumptions"}</span>
            <span><Layers size={14} />{names.length ? plural(names.length, "segment") : "No segments"}</span>
            <span><Users size={14} />{p.personaCount ? plural(p.personaCount, "persona") : "No personas"}</span>
            {SHOW_SCORES && p.highRiskCount > 0 && <span><TriangleAlert size={14} />{p.highRiskCount} high-risk</span>}
            {SHOW_SCORES && p.avgScore != null && <span><Star size={14} />{p.avgScore}/10</span>}
          </div>
        </div>
        <div className="pc-foot">
          <span>Updated {ago(p.updatedAt || p.createdAt)}</span>
          <span className="pc-open">Open <ArrowRight size={14} /></span>
        </div>
      </button>
      <button className="pc-del" onClick={onDelete} aria-label={`Delete ${projectName(p)}`} title="Delete project"><Trash2 size={15} /></button>
    </article>
  );
}

function ProjectTable({ list, busy, onOpen, onDelete }) {
  return (
    <div className="pt-wrap">
      <table className="pt">
        <thead>
          <tr>
            <th>Project</th><th>Stage</th><th>Segments</th><th className="num">Assumptions</th><th className="num">Personas</th>
            {SHOW_SCORES && <th className="num">Avg. interest</th>}
            <th>Updated</th><th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {list.map((p) => (
            <tr key={p._id} className={busy === p._id ? "busy" : ""} onClick={() => !busy && onOpen(p._id)}>
              <td>
                <div className="pt-proj">
                  <Cover input={p.input} imagePrompt={p.imagePrompt} seed={p._id} className="pt-thumb" />
                  <div>
                    <button className="pt-name" onClick={(e) => { e.stopPropagation(); onOpen(p._id); }} disabled={!!busy}>
                      {projectName(p)}
                    </button>
                    {p.businessModel && <span className="pl-badge">{p.businessModel.toUpperCase()}</span>}
                    <small>{p.input}</small>
                  </div>
                </div>
              </td>
              <td><StageBadge stage={p.stage} /><Progress stage={p.stage} /></td>
              <td><Chips names={p.segmentNames || []} max={1} /></td>
              <td className="num">{p.assumptionCount || "—"}</td>
              <td className="num">{p.personaCount || "—"}</td>
              {SHOW_SCORES && <td className="num">{p.avgScore ?? "—"}</td>}
              <td className="pt-when">{busy === p._id ? <Loader2 size={15} className="pl-spin" /> : ago(p.updatedAt || p.createdAt)}</td>
              <td>
                <button className="pl-icon-btn" aria-label={`Delete ${projectName(p)}`} title="Delete project" onClick={(e) => { e.stopPropagation(); onDelete(p); }}>
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub }) {
  return (
    <div className="kpi">
      <small><Icon size={15} />{label}</small>
      <b>{value}</b>
      <span>{sub}</span>
    </div>
  );
}

export default function Home({ user, onSignOut, onNew, onOpen }) {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [doomed, setDoomed] = useState(null); // project waiting for delete confirmation
  const [deleting, setDeleting] = useState(false);
  const [delError, setDelError] = useState("");
  const [view, setView] = useState(readView);
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("all");
  const [model, setModel] = useState("all");

  useEffect(() => {
    api
      .list()
      .then(setProjects)
      .catch((e) => {
        setError(e.message);
        setProjects([]);
      });
  }, []);

  const pickView = (v) => {
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode: still works for this visit */ }
  };

  const open = (id) => {
    setBusy(id);
    setError("");
    api
      .get(id)
      .then(onOpen)
      .catch((e) => setError(e.message))
      .finally(() => setBusy(""));
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDelError("");
    try {
      await api.remove(doomed._id);
      setProjects((list) => list.filter((x) => x._id !== doomed._id));
      setDoomed(null);
    } catch (e) {
      setDelError(e.message);
    } finally {
      setDeleting(false);
    }
  };

  const totals = useMemo(() => {
    const l = projects || [];
    return {
      segments: l.reduce((n, p) => n + (p.segmentNames?.length || 0), 0),
      personas: l.reduce((n, p) => n + (p.personaCount || 0), 0),
      assumptions: l.reduce((n, p) => n + (p.assumptionCount || 0), 0),
      week: l.filter((p) => Date.now() - new Date(p.updatedAt || p.createdAt).getTime() < WEEK).length,
      withPersonas: l.filter((p) => p.personaCount > 0).length,
    };
  }, [projects]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (projects || []).filter((p) =>
      (stage === "all" || p.stage === stage) &&
      (model === "all" || p.businessModel === model) &&
      (!needle || `${p.title || ""} ${p.input || ""} ${(p.segmentNames || []).join(" ")}`.toLowerCase().includes(needle)));
  }, [projects, q, stage, model]);

  const filtered = q.trim() || stage !== "all" || model !== "all";
  const askDelete = (p) => { setDelError(""); setDoomed(p); };

  return (
    <Shell user={user} onSignOut={onSignOut} onHome={() => {}} onNew={onNew} onOpenId={open} recent={projects ?? []}
      crumbs={[{ label: "Projects" }]}>
      <main className="pl-main">
        <div className="pl-page-head">
          <div>
            <h1>Projects</h1>
            <p className="pl-hint">
              {projects?.length
                ? `${plural(projects.length, "research project")}, most recently updated first.`
                : `Welcome, ${user.name?.split(" ")[0] || "there"}. Your research projects will appear here.`}
            </p>
          </div>
          <button className="pl-btn pl-primary" onClick={onNew}>
            <Plus size={16} />
            New project
          </button>
        </div>

        {error && <p className="pl-error" role="alert">{error}</p>}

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
          <>
            <div className="kpis">
              <Kpi icon={FolderOpen} label="Projects" value={projects.length} sub={`${totals.week} updated this week`} />
              <Kpi icon={Layers} label="Audience segments" value={totals.segments} sub="across all projects" />
              <Kpi icon={Users} label="Personas" value={totals.personas} sub={`in ${plural(totals.withPersonas, "project")}`} />
              <Kpi icon={ListChecks} label="Assumptions" value={totals.assumptions} sub="listed across projects" />
            </div>

            <div className="toolbar">
              <label className="tb-search">
                <Search size={15} />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" aria-label="Search projects" />
              </label>
              <select className="tb-select" value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Filter by stage">
                <option value="all">All stages</option>
                {Object.entries(STAGE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select className="tb-select" value={model} onChange={(e) => setModel(e.target.value)} aria-label="Filter by business model">
                <option value="all">B2B &amp; B2C</option>
                <option value="b2b">B2B</option>
                <option value="b2c">B2C</option>
              </select>
              <span className="grow" />
              <div className="seg-toggle" role="group" aria-label="View">
                <button className={view === "cards" ? "on" : ""} aria-pressed={view === "cards"} onClick={() => pickView("cards")}><LayoutGrid size={15} /> Cards</button>
                <button className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={() => pickView("list")}><List size={15} /> List</button>
              </div>
            </div>

            {filtered && (
              <p className="pl-hint pl-small filter-note">
                Showing {shown.length} of {projects.length}.{" "}
                <button className="pl-link" onClick={() => { setQ(""); setStage("all"); setModel("all"); }}>Clear filters</button>
              </p>
            )}

            {shown.length === 0 ? (
              <div className="pl-empty slim"><Search size={22} /><p>No projects match these filters.</p></div>
            ) : view === "cards" ? (
              <div className="pl-grid">
                {shown.map((p) => (
                  <ProjectCard key={p._id} p={p} busy={busy === p._id} onOpen={() => open(p._id)} onDelete={() => askDelete(p)} />
                ))}
                {!filtered && (
                  <button className="pc-new" onClick={onNew}>
                    <span><Plus size={18} /></span>
                    <b>Start a new project</b>
                    <small>Describe an idea or paste a PRD</small>
                  </button>
                )}
              </div>
            ) : (
              <ProjectTable list={shown} busy={busy} onOpen={open} onDelete={askDelete} />
            )}
          </>
        )}
      </main>
      {doomed && (
        <ConfirmDelete
          title="Delete this project?"
          body={`“${projectName(doomed)}” and all of its assumptions, segments, personas and reactions will be permanently deleted. This cannot be undone.`}
          busy={deleting}
          error={delError}
          onCancel={() => setDoomed(null)}
          onConfirm={confirmDelete}
        />
      )}
    </Shell>
  );
}
