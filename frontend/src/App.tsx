import { useEffect, useRef, useState } from "react";
import { NavTree } from "./Nav";
import type { Badge } from "./Nav";
import { Books } from "./Books";
import { AgentChat } from "./AgentChat";
import type { Attachment } from "./AgentChat";
import { Story } from "./Story";
import { SystemLog } from "./SystemLog";
import { Design } from "./Design";
import { Automation } from "./Automation";
import { Today } from "./Today";
import { Projects } from "./Projects";
import { Ideas } from "./Ideas";
import { Literature } from "./Literature";
import { Trends } from "./Trends";
import { Reading } from "./Reading";
import { Brain } from "./Brain";
import { Audiobooks } from "./Audiobooks";
import { Meetings } from "./Meetings";
import { Annotations } from "./Annotations";
import { Writing } from "./Writing";
import { Weekly } from "./Weekly";
import { CTX_TYPE, FileView, PageTabs, contextOf, resolveLink, Toasts } from "./common";
import { LivePdf } from "./LivePdf";
import { Splitter, useColumnWidths } from "./Splitter";
import { MusicPlayer } from "./MusicPlayer";
import { AudioDock, AudioProvider } from "./AudioDock";
import { PROJECT_VIEWS, navigate, useRoute } from "./route";

interface Panel { id: string; title: string; phase: number; ready?: boolean }

const MOBILE = "(max-width: 900px)";

function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() => typeof matchMedia === "function" && matchMedia(MOBILE).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const mq = matchMedia(MOBILE);
    const on = () => setMobile(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return mobile;
}

// Keeps the drawer above the on-screen keyboard: iOS Safari ignores
// interactive-widget=resizes-content, so size from the visual viewport instead.
function useVisualViewportVars() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty("--vv-h", `${vv.height}px`);
      root.style.setProperty("--vv-bottom", `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); };
  }, []);
}

type PanelsState = { status: "loading" } | { status: "ok"; panels: Panel[] } | { status: "error"; message: string };

export default function App() {
  // #/pdf/<project>: stand-alone live PDF page for a second screen (no sidebar)
  const pdfMatch = /^#\/pdf\/([A-Za-z][\w-]*)\b/.exec(window.location.hash);
  if (pdfMatch) return <LivePdf project={pdfMatch[1]} />;
  return <MainApp />;
}

function MainApp() {
  const [panels, setPanels] = useState<PanelsState>({ status: "loading" });
  // Viewers (colleagues): read-only, no agent. The server enforces this; the UI just hides what they can't use.
  const [me, setMe] = useState<{ email: string | null; role: string } | null>(null);
  const readOnly = me?.role === "viewer";
  // Sidebar dots: things waiting for the user (backend/badges.py). Refreshed every 5 min and on every panel switch.
  const [badges, setBadges] = useState<Record<string, Badge>>({});
  // The address says where we are (#/<panel>/…), so Back/Forward and reload work.
  const route = useRoute();
  const active = route.panel || "today";
  // Projects from projects.yaml (owner only; viewers see everything unscoped). Project views without a project in
  // the address (old links, #/story) go to the last project used.
  const [projects, setProjects] = useState<{ names: string[]; error: string | null }>({ names: [], error: null });
  const project = route.project;
  useEffect(() => {
    if (project) { try { localStorage.setItem("project", project); } catch { /* private mode */ } return; }
    if (active === "projects" || !PROJECT_VIEWS.includes(active) || !projects.names.length) return;
    let last = ""; try { last = localStorage.getItem("project") ?? ""; } catch { /* private mode */ }
    navigate(active, route.rest, true, projects.names.includes(last) ? last : projects.names[0]);
  }, [project, active, route.rest, projects.names]);
  useEffect(() => {
    if (readOnly || !me) return;
    let stop = false;
    const load = async () => {
      if (active === "today" || active === "internships") {
        await fetch("/api/badges/seen", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ panel: active }) }).catch(() => undefined);
      }
      const r = await fetch("/api/badges").catch(() => null);
      if (!stop && r?.ok) setBadges(await r.json() as Record<string, Badge>);
    };
    void load();
    const t = window.setInterval(() => void load(), 5 * 60_000);
    return () => { stop = true; window.clearInterval(t); };
  }, [active, readOnly, me]);
  const [drawer, setDrawer] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const ask = (label: string, text: string) => { setAttachment({ label, text }); setDrawer(true); };
  const [preset, setPreset] = useState<{ text: string; n: number; send?: boolean } | null>(null);
  const prompt = (text: string) => { setPreset((p) => ({ text, n: (p?.n ?? 0) + 1 })); setDrawer(true); };
  const run = (text: string) => { setPreset((p) => ({ text, n: (p?.n ?? 0) + 1, send: true })); setDrawer(true); };
  // Inline reply under a card: attach the card as context and send the reply right away.
  const reply = (label: string, context: string, text: string) => {
    setAttachment({ label, text: context });
    setPreset((p) => ({ text, n: (p?.n ?? 0) + 1, send: true }));
    setDrawer(true);
  };
  // A markdown file opened from a link is part of the address too (#/<panel>/~file/<path>[/<anchor>]).
  const viewer = route.rest[0] === "~file" && route.rest[1] ? { path: route.rest[1], anchor: route.rest[2] ?? null } : null;
  const pushedViewer = useRef(false);
  const setViewer = (t: { path: string; anchor: string | null } | null) => {
    if (t) { pushedViewer.current = true; navigate(active, ["~file", t.path, ...(t.anchor ? [t.anchor] : [])]); return; }
    if (!viewer) return;
    if (pushedViewer.current) { pushedViewer.current = false; window.history.back(); } else navigate(active);
  };
  // Relative links inside rendered markdown open in the in-app viewer instead of navigating away.
  const onMainClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    const href = a.getAttribute("href") ?? "";
    const base = (a.closest("[data-base]") as HTMLElement | null)?.dataset.base;
    if (base === undefined) return;
    if (href.startsWith("#")) return;
    const target = resolveLink(href, base);
    if (!target) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noreferrer"); return; }
    e.preventDefault();
    setViewer(target);
  };
  const aside = useRef<HTMLElement>(null);
  const [dropping, setDropping] = useState(false);
  // Dragging a selection out of an object on the page carries that object's context (AskContext) along.
  useEffect(() => {
    const on = (e: DragEvent) => {
      const c = contextOf(e.target as Node);
      if (c && e.dataTransfer) e.dataTransfer.setData(CTX_TYPE, JSON.stringify({ ...c, quote: window.getSelection()?.toString().trim() || undefined }));
    };
    document.addEventListener("dragstart", on);
    return () => document.removeEventListener("dragstart", on);
  }, []);
  const mobile = useIsMobile();
  // Immersive panels (Brain) fill the whole content area; the agent becomes a slide-out drawer there too.
  const immersive = !mobile && active === "brain";
  // Agent tucked away to the right edge by hand (remembered); it then slides out like on Brain.
  const [agentOff, setAgentOff] = useState(() => { try { return localStorage.getItem("agent:off") === "1"; } catch { return false; } });
  const toggleDock = () => setAgentOff((o) => { try { localStorage.setItem("agent:off", o ? "0" : "1"); } catch { /* private mode */ } return !o; });
  const tucked = !mobile && !immersive && !readOnly && agentOff;   // a thin strip at the right edge
  const hidden = ((mobile || immersive) && !drawer) || tucked;
  const [widths, setWidths] = useColumnWidths();
  useVisualViewportVars();

  useEffect(() => {
    const onNav = (e: Event) => navigate(String((e as CustomEvent).detail));
    window.addEventListener("rp:navigate", onNav);
    return () => window.removeEventListener("rp:navigate", onNav);
  }, []);

  useEffect(() => {
    fetch("/api/project-list").then((r) => (r.ok ? r.json() : null))
      .then((j: { projects: { name: string }[]; error: string | null } | null) => {
        if (j) setProjects({ names: j.projects.map((p) => p.name), error: j.error });
      }).catch(() => undefined);
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((m: unknown) => setMe(m && typeof m === "object" && !Array.isArray(m) ? m as { email: string | null; role: string } : null))
      .catch(() => setMe(null));
    fetch("/api/panels")
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data: unknown = await r.json();
        if (!Array.isArray(data)) throw new Error("unexpected response format");
        setPanels({ status: "ok", panels: data as Panel[] });
      })
      .catch((e: unknown) => {
        const why = e instanceof Error && e.message.startsWith("HTTP") ? e.message : `network error: ${String(e)}`;
        setPanels({ status: "error", message: `Could not load (${why}) — you may need to sign in again` });
      });
  }, []);

  // React 18 has no `inert` prop: set the attribute by hand, then move focus into the drawer.
  useEffect(() => {
    const el = aside.current;
    if (!el) return;
    el.toggleAttribute("inert", hidden);
    if (mobile && drawer) el.querySelector("textarea")?.focus();
  }, [hidden, mobile, drawer]);

  const list = panels.status === "ok" ? panels.panels : [];
  const current = list.find((p) => p.id === active) ?? (readOnly ? list[0] : undefined);
  const title = project ?? current?.title ?? "";
  useEffect(() => { document.title = title ? `${title} · Research` : "Research"; }, [title]);
  // Page tabs (level 3): a project's views. A panel with views of its own draws its PageTabs itself.
  const tabs = project ? PROJECT_VIEWS.map((id) => list.find((p) => p.id === id)).filter((p): p is Panel => !!p) : [];

  return (
    <AudioProvider>
    <div className={`layout${readOnly ? " readonly" : ""}${immersive ? " immersive" : tucked ? " agent-off" : ""}`}
      style={{ "--nav-w": `${widths.nav}px`, "--agent-w": `${widths.agent}px` } as React.CSSProperties}>
      {!mobile && <Splitter side="nav" widths={widths} onChange={setWidths} />}
      {!mobile && !immersive && !tucked && !readOnly && <Splitter side="agent" widths={widths} onChange={setWidths} />}
      {!mobile && !immersive && !readOnly && (
        <button className={`agent-edge${tucked ? " off" : ""}`} onClick={toggleDock} aria-controls="agent-drawer"
          aria-expanded={!tucked} title={tucked ? "Show the agent" : "Hide the agent"}>{tucked ? "‹" : "›"}</button>
      )}
      <nav className="nav">
        <div className="brand">Research</div>
        <NavTree panels={list} current={current?.id} flat={mobile} badges={badges} projects={projects.names} project={project}
          onGo={(id) => { pushedViewer.current = false; navigate(id, [], false, null); }}
          onProject={(name) => { pushedViewer.current = false; navigate(PROJECT_VIEWS.find((v) => list.some((p) => p.id === v)) ?? "projects", [], false, name); }} />
        {!readOnly && me && <MusicPlayer />}
        {readOnly && <p className="muted viewer-note">Read-only view shared by the user{me?.email ? ` · signed in as ${me.email}` : ""}</p>}
      </nav>
      <main className="main" onClick={onMainClick}>
        {panels.status === "error" ? (
          <p className="error" role="alert">{panels.message}</p>
        ) : (
          <>
            {/* An open paper (#/reading/<id>) shows "‹ Reading" in its own bar instead of the page title */}
            {!immersive && !(active === "reading" && route.rest.length > 0) && <h1>{title}</h1>}
            {projects.error && PROJECT_VIEWS.includes(active) && <p className="error" role="alert">projects.yaml: {projects.error}</p>}
            {tabs.length > 1 && <PageTabs tabs={tabs.map((t) => t.id)} active={active} onPick={(id) => navigate(id)} label="Project view"
              labels={Object.fromEntries(tabs.map((t) => [t.id, t.id === "projects" ? "Overview" : t.title]))} />}
            {viewer && (
              <div className="viewer">
                <FileView path={viewer.path} anchor={viewer.anchor} onClose={() => setViewer(null)} />
              </div>
            )}
            {viewer ? null
              : current?.id === "story" ? <Story project={project ?? ""} onAsk={ask} onPrompt={prompt} />
              : current?.id === "today" ? <Today onAsk={ask} onPrompt={prompt} onReply={reply} onRun={run} />
              : current?.id === "projects" ? <Projects project={project} onAsk={ask} onPrompt={prompt} />
              : current?.id === "ideas" ? <Ideas onAsk={ask} onPrompt={prompt} />
              : current?.id === "literature" ? <Literature onAsk={ask} onPrompt={prompt} />
              : current?.id === "trends" ? <Trends onAsk={ask} onPrompt={prompt} onReply={reply} />
              : current?.id === "reading" ? <Reading onAsk={ask} onPrompt={prompt} />
              : current?.id === "books" ? <Books onAsk={ask} onPrompt={prompt} />
              : current?.id === "audiobooks" ? <Audiobooks />
              : current?.id === "brain" ? <Brain />
              : current?.id === "annotations" ? <Annotations onAsk={ask} onPrompt={prompt} />
              : current?.id === "writing" ? <Writing project={project} onAsk={ask} onPrompt={prompt} readOnly={readOnly} />
              : current?.id === "meetings" ? <Meetings onAsk={ask} onPrompt={prompt} onReply={reply} />
              : current?.id === "weekly" ? <Weekly onAsk={ask} onPrompt={prompt} />
              : current?.id === "log" ? <SystemLog />
              : current?.id === "automation" ? <Automation />
              : current?.id === "design" ? <Design />
              : current && <p className="muted">This panel arrives in Phase {current.phase}. For now, ask the agent on the right.</p>}
          </>
        )}
        {!readOnly && <AudioDock />}
        <Toasts />
      </main>
      {!readOnly && <aside id="agent-drawer" ref={aside} className={`agent ${drawer ? "open" : ""}${dropping ? " drop-ctx" : ""}`} aria-hidden={hidden || undefined}
        onDragOver={(e) => { if (e.dataTransfer.types.includes(CTX_TYPE) || e.dataTransfer.types.includes("text/plain")) { e.preventDefault(); setDropping(true); } }}
        onDragLeave={(e) => { if (e.currentTarget === e.target) setDropping(false); }}
        onDrop={(e) => {
          // Something dragged in from the page: its object's full context (+ the selected text), or plain text.
          setDropping(false);
          const raw = e.dataTransfer.getData(CTX_TYPE), plain = e.dataTransfer.getData("text/plain").trim();
          if (!raw && !plain) return;
          e.preventDefault();
          if (tucked) toggleDock();
          const c = raw ? JSON.parse(raw) as { label: string; text: string; quote?: string } : null;
          if (c) ask(c.label, c.quote ? `${c.text}\n\nSelected: ${c.quote}` : c.text);
          else ask(plain.split("\n")[0].slice(0, 50), plain);
        }}>
        <AgentChat panel={active} attachment={attachment} preset={preset} onDetach={() => setAttachment(null)}
          onClose={() => setDrawer(false)} />
      </aside>}
      {/* Only while closed: when open it would sit on top of Send/Stop. */}
      {!drawer && !readOnly && (
        <button className="drawer-toggle" onClick={() => setDrawer(true)} aria-expanded="false" aria-controls="agent-drawer">
          Agent
        </button>
      )}
    </div>
    </AudioProvider>
  );
}
