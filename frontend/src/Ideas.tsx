import { useState } from "react";
import { FileView, Inline, Markdown, Notice, Toolbar, postJson, useJson } from "./common";
import type { PanelProps } from "./common";

export interface Idea {
  path: string; id: string; title: string; status: string; kind?: string; created: string; updated: string;
  tags: string[]; related: string[]; summary: string; open_next: number; mtime: number;
}
interface IdeasData { ideas: Idea[]; statuses: string[]; insights: string; readme: string | null }

export const COMPARE: [string, string] = ["Find commonalities",
  "Read every idea in ideas/ and the active projects' key docs, then rewrite the '## Commonalities & direction' "
  + "section of ideas/README.md: shared themes, ideas that connect or could merge, overlap with current projects, "
  + "and which direction to push next (one-line reason each)."];

const STATUS_HELP: Record<string, string> = {
  seed: "just captured", exploring: "reading / brainstorming", scoped: "has a concrete first study or build",
  project: "became a project", parked: "on hold",
};

export function Ideas({ onAsk, onPrompt }: PanelProps) {
  const d = useJson<IdeasData>("/api/ideas");
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [oneliner, setOneliner] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const data = d.data;

  const add = async () => {
    const r = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, oneliner }) });
    const j = await r.json().catch(() => null) as { path?: string; detail?: string } | null;
    if (!r.ok) { setMsg(j?.detail ?? `HTTP ${r.status}`); return; }
    setTitle(""); setOneliner(""); setAdding(false); d.reload();
    if (j?.path) setOpen(j.path);
  };
  const setStatus = async (path: string, status: string) => {
    const err = await postJson("/api/ideas/status", { path, status });
    if (err) setMsg(err);
    d.reload();
  };

  if (open) {
    const isIdea = open !== data?.readme;
    return (
      <div className="ideas">
        <FileView path={open} onClose={() => { setOpen(null); d.reload(); }}
          onSave={isIdea ? (text, base) => postJson("/api/ideas/save", { path: open, text, expect: base }) : undefined} />
      </div>
    );
  }

  const tags = [...new Set((data?.ideas ?? []).flatMap((i) => i.tags))].sort();
  const shown = (data?.ideas ?? []).filter((i) => (!tag || i.tags.includes(tag)) && (!kind || (i.kind ?? "research") === kind));

  return (
    <div className="ideas">
      <Toolbar reload={d.reload} actions={[COMPARE]} onPrompt={onPrompt}>
        <button onClick={() => setAdding((a) => !a)}>{adding ? "Cancel" : "+ New idea"}</button>
      </Toolbar>
      <Notice msg={msg} onClear={() => setMsg(null)} />
      {d.error && <p className="error">{d.error}</p>}

      {adding && (
        <section className="card idea-new">
          <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea placeholder="One line: what is the idea?" rows={2} value={oneliner} onChange={(e) => setOneliner(e.target.value)} />
          <button disabled={!title.trim()} onClick={add}>Create</button>
        </section>
      )}

      {data && (
        <section className="card idea-insights">
          <div className="card-head"><h2>Commonalities &amp; direction</h2>
            {data.readme && <button className="linkish small" onClick={() => setOpen(data.readme)}>open README</button>}
            <button className="ask" onClick={() => onAsk("Ideas: commonalities", data.insights || "(empty)")}>Ask agent</button></div>
          {data.insights ? <Markdown text={data.insights} base="ideas/README.md" />
            : <p className="muted small">Nothing yet. Click “Find commonalities” to have the agent compare the ideas.</p>}
        </section>
      )}

      <div className="idea-tags small">
        {[null, "research", "engineering"].map((k) => (
          <button key={k ?? "all"} className={kind === k ? "chip active" : "chip"} title={k === "engineering" ? "no research angle found yet" : undefined}
            onClick={() => setKind(k)}>{k ?? "all kinds"}</button>
        ))}
      </div>
      {tags.length > 0 && (
        <div className="idea-tags small">
          <button className={!tag ? "chip active" : "chip"} onClick={() => setTag(null)}>all</button>
          {tags.map((t) => <button key={t} className={tag === t ? "chip active" : "chip"} onClick={() => setTag(tag === t ? null : t)}>{t}</button>)}
        </div>
      )}

      {data && (
        <div className="idea-board">
          {data.statuses.map((s) => {
            const col = shown.filter((i) => i.status === s);
            return (
              <div key={s} className={`idea-col st-${s}`}>
                <h3 title={STATUS_HELP[s]}>{s} <span className="muted small">{col.length}</span></h3>
                {col.map((i) => (
                  <article key={i.path} className="card idea-card">
                    <button className="linkish idea-title" onClick={() => setOpen(i.path)}>{i.title}</button>
                    {i.summary && <p className="small"><Inline text={i.summary} base={i.path} /></p>}
                    <div className="small muted">
                      {i.kind === "engineering" && <span className="chip">engineering</span>} {i.id && <code>{i.id}</code>} · {i.updated || i.created}
                      {i.open_next > 0 && ` · ${i.open_next} next`}
                    </div>
                    {i.tags.length > 0 && <div className="idea-tags small">{i.tags.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
                    <div className="idea-actions">
                      <select aria-label={`status of ${i.title}`} value={i.status} onChange={(e) => setStatus(i.path, e.target.value)}>
                        {data.statuses.map((x) => <option key={x} value={x}>{x}</option>)}
                      </select>
                      <button className="ask" onClick={() => onAsk(`Idea: ${i.title}`, `${i.path}\n\n${i.summary}`)}>Ask agent</button>
                    </div>
                  </article>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
