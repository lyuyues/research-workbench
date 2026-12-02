import { useEffect, useState } from "react";
import { PROJECT_VIEWS } from "./route";

interface P { id: string; title: string }

/** Sidebar groups. Research expands in place to list the projects (objects). Any other group with several panels is
 *  ONE sidebar item: its panels are the page tabs under the group's title (App), and the item opens the panel last
 *  used there. Panels in no group are listed after the groups; a group with one visible panel shows as that panel. */
export const NAV_GROUPS: { id: string; title: string; panels: string[]; labels?: Record<string, string> }[] = [
  { id: "g-today", title: "Today", panels: ["today"] },
  // Research: all projects, each project (Overview · Story · Writing · Study data tabs), then Ideas (projects not started).
  { id: "g-projects", title: "Research", panels: ["projects", "ideas"] },
  { id: "g-meetings", title: "Meetings", panels: ["meetings", "weekly"] },
  { id: "g-reading", title: "Reading", panels: ["literature", "trends", "reading", "books", "audiobooks", "brain"], labels: { reading: "Papers" } },
  { id: "g-system", title: "System", panels: ["automation", "log", "design"] },
];

const KEY = "nav:open";
const LAST = (g: string) => `nav:last:${g}`;

/** The sidebar group a panel belongs to when that group shows its panels as page tabs (not Research). */
export function tabGroupOf(id: string | undefined) {
  return NAV_GROUPS.find((g) => g.id !== "g-projects" && g.panels.length > 1 && !!id && g.panels.includes(id));
}
/** Panels reachable by URL but not listed: Annotations lives in Today ("Questions for you"); the project views are
 *  tabs inside a project. */
const HIDDEN = new Set(["annotations", ...PROJECT_VIEWS.filter((v) => v !== "projects")]);
const load = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
};

export type Badge = { count: number; title: string; alert?: boolean };

function Dot({ b }: { b?: Badge }) {
  if (!b) return null;
  return <span className={`nav-badge${b.alert ? " alert" : ""}`} title={b.title} aria-label={b.title}>{b.count > 1 ? b.count : ""}</span>;
}

export function NavTree({ panels, current, onGo, flat = false, badges = {}, projects = [], project, onProject }: {
  panels: P[]; current: string | undefined; onGo: (id: string) => void; flat?: boolean; badges?: Record<string, Badge>;
  projects?: string[]; project?: string; onProject?: (name: string) => void }) {
  const [open, setOpen] = useState<string[]>(load);
  panels = panels.filter((p) => !HIDDEN.has(p.id));
  const byId = new Map(panels.map((p) => [p.id, p]));
  const grouped = new Set(NAV_GROUPS.flatMap((g) => g.panels));
  const item = (p: P, label?: string, child = false) => {
    const on = p.id === current && !project;
    return <button key={p.id} className={`${on ? "active" : ""}${child ? " nav-child" : ""}`}
      aria-current={on ? "page" : undefined} onClick={() => onGo(p.id)}>{label ?? p.title}<Dot b={badges[p.id]} /></button>;
  };
  const projectItem = (name: string) => (
    <button key={`p-${name}`} className={`nav-child${name === project ? " active" : ""}`}
      aria-current={name === project ? "page" : undefined} onClick={() => onProject?.(name)}>{name}</button>
  );
  const save = (n: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ } };
  const toggle = (id: string) => setOpen((o) => { const n = o.includes(id) ? o.filter((x) => x !== id) : [...o, id]; save(n); return n; });
  // Going to a panel (link, Back, a shortcut) opens its group, like Zotero revealing the selected item.
  useEffect(() => {
    if (project || current === "projects" || current === "ideas") setOpen((o) => { if (o.includes("g-projects")) return o; const n = [...o, "g-projects"]; save(n); return n; });
    const tg = tabGroupOf(current);
    if (tg && current) try { localStorage.setItem(LAST(tg.id), current); } catch { /* private mode */ }
  }, [current, project]);
  if (flat) return <>{panels.map((p) => item(p))}{projects.map(projectItem)}</>;  // phone: one horizontal row
  return (
    <>
      {NAV_GROUPS.map((g) => {
        const kids = g.panels.map((id) => byId.get(id)).filter((p): p is P => !!p);
        const withProjects = g.id === "g-projects" && projects.length > 0;
        if (kids.length === 0 && !withProjects) return null;
        if (kids.length === 1 && !withProjects) return item(kids[0], g.panels.length === 1 ? g.title : undefined);  // e.g. viewers
        const hasCurrent = kids.some((p) => p.id === current) || (withProjects && !!project);
        const sum = () => {
          const bs = kids.map((p) => badges[p.id]).filter((x): x is Badge => !!x);
          return bs.length ? <Dot b={{ count: bs.reduce((a, x) => a + x.count, 0), title: bs.map((x) => x.title).join("\n"),
            alert: bs.some((x) => x.alert) }} /> : null;
        };
        if (g.id !== "g-projects") {   // one item; its panels are page tabs
          let last = ""; try { last = localStorage.getItem(LAST(g.id)) ?? ""; } catch { /* private mode */ }
          const to = kids.find((p) => p.id === last) ?? kids[0];
          return <button key={g.id} className={hasCurrent && !project ? "active" : ""} aria-current={hasCurrent && !project ? "page" : undefined}
            onClick={() => onGo(to.id)}>{g.title}{sum()}</button>;
        }
        const isOpen = open.includes(g.id);
        return (
          <div key={g.id} className="nav-group">
            <button className={`nav-group-head${hasCurrent && !isOpen ? " active" : ""}`} aria-expanded={isOpen}
              onClick={() => toggle(g.id)}>
              <span className="nav-caret" aria-hidden>{isOpen ? "▾" : "▸"}</span>{g.title}
              {!isOpen && sum()}
            </button>
            {isOpen && withProjects && kids.filter((p) => p.id === "projects").map((p) => item(p, "All projects", true))}
            {isOpen && withProjects && projects.map(projectItem)}
            {isOpen && kids.filter((p) => !withProjects || p.id !== "projects").map((p) => item(p, g.labels?.[p.id], true))}
          </div>
        );
      })}
      {panels.filter((p) => !grouped.has(p.id)).map((p) => item(p))}
    </>
  );
}
