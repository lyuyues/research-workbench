import { useState } from "react";
import { FileView, Inline, Markdown, Notice, Toolbar, postJson, useJson } from "./common";
import type { PanelProps } from "./common";

export interface Idea {
  path: string; id: string; title: string; status: string; kind?: string; group?: string; created: string; updated: string;
  tags: string[]; related: string[]; summary: string; open_next: number; mtime: number;
}
interface Group { name: string; note: string; main: boolean }
interface IdeasData {
  ideas: Idea[]; statuses: string[]; insights: string; readme: string | null;
  backbone?: string; first_step?: string; groups?: Group[]; inbox?: { stamp: string; text: string }[];
}

export const COMPARE: [string, string] = ["Find commonalities",
  "Read every idea in ideas/ and the active projects' key docs. Then update ideas/groups.yaml (backbone sentence, "
  + "first_step, ordered groups; main: true = on the backbone), set each idea's `group:` in its front matter, and "
  + "rewrite the '## Commonalities & direction' section of ideas/README.md. Keep it short: one backbone, few groups."];

const UNSORTED = "Unsorted";

export const SORT: [string, string] = ["Sort inbox now",
  "Follow pipeline/prompts/ideas_sort.md: sort the notes in ideas/inbox.md into ideas, update the backbone only if warranted, "
  + "archive the notes, and tell me what changed."];

/** Ideas board, laid out by the backbone: main groups as columns, the rest as compact rows below. */
export function Ideas({ onAsk, onPrompt }: PanelProps) {
  const d = useJson<IdeasData>("/api/ideas");
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [details, setDetails] = useState(false);
  const [title, setTitle] = useState("");
  const [oneliner, setOneliner] = useState("");
  const [note, setNote] = useState("");
  const data = d.data;

  const add = async () => {
    const r = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, oneliner }) });
    const j = await r.json().catch(() => null) as { path?: string; detail?: string } | null;
    if (!r.ok) { setMsg(j?.detail ?? `HTTP ${r.status}`); return; }
    setTitle(""); setOneliner(""); setAdding(false); d.reload();
    if (j?.path) setOpen(j.path);
  };
  const drop = async () => {
    const err = await postJson("/api/ideas/inbox", { text: note });
    if (err) { setMsg(err); return; }
    setNote(""); d.reload();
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

  const groups = data?.groups ?? [];
  const known = new Set(groups.map((g) => g.name));
  const maps = (data?.ideas ?? []).filter((i) => i.kind === "map");
  const inGroup = (name: string) => (data?.ideas ?? []).filter((i) => i.kind !== "map").filter((i) =>
    name === UNSORTED ? !i.group || !known.has(i.group) : i.group === name);
  const main = groups.filter((g) => g.main);
  const side = [...groups.filter((g) => !g.main), { name: UNSORTED, note: "no group yet", main: false }]
    .filter((g) => inGroup(g.name).length > 0);

  const card = (i: Idea, compact = false) => (
    <article key={i.path} className={`idea-card${compact ? " compact" : ""} st-${i.status}`}>
      <button className="idea-title" onClick={() => setOpen(i.path)} title={i.path}>{i.title}</button>
      {!compact && i.summary && <p className="idea-sum"><Inline text={i.summary} base={i.path} /></p>}
      <div className="idea-meta">
        <select aria-label={`status of ${i.title}`} className={`idea-status st-${i.status}`} value={i.status}
          onChange={(e) => setStatus(i.path, e.target.value)}>
          {data!.statuses.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        {i.kind === "engineering" && <span className="chip" title="no research angle found yet">engineering</span>}
        {!compact && <button className="linkish small" onClick={() => onAsk(`Idea: ${i.title}`, `${i.path}\n\n${i.summary}`)}>ask</button>}
      </div>
    </article>
  );

  return (
    <div className="ideas">
      <Toolbar reload={d.reload} actions={[COMPARE]} onPrompt={onPrompt}
        primary={<button className="primary" onClick={() => setAdding((a) => !a)}>{adding ? "Cancel" : "Add idea"}</button>} />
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
        <section className="idea-backbone">
          <div className="idea-backbone-label">Backbone</div>
          <div className="idea-backbone-text">{data.backbone || "No backbone yet — click “Find commonalities”."}</div>
          {data.first_step && <div className="idea-first-step">{data.first_step}</div>}
          {data.insights && (
            <button className="linkish small" onClick={() => setDetails((x) => !x)}>{details ? "hide notes" : "notes"}</button>
          )}
          {data.readme && <button className="linkish small" onClick={() => setOpen(data.readme)}>open README</button>}
          {details && <div className="idea-notes"><Markdown text={data.insights} base="ideas/README.md" /></div>}
        </section>
      )}

      {maps.length > 0 && (
        <div className="idea-maps">
          <span className="idea-maps-label">Maps</span>
          {maps.map((m) => (
            <button key={m.path} className="idea-map" onClick={() => setOpen(m.path)} title={m.summary}>🗺 {m.title}</button>
          ))}
        </div>
      )}

      {data && (
        <section className="idea-inbox">
          <textarea placeholder="Drop a note here — anything. It is sorted into ideas tonight (23:00), and the backbone is updated only if the note changes it."
            rows={note ? 4 : 2} value={note} onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && note.trim()) { e.preventDefault(); void drop(); } }} />
          <div className="idea-inbox-bar">
            <button disabled={!note.trim()} onClick={drop}>Add to inbox</button>
            {(data.inbox?.length ?? 0) > 0 && (
              <>
                <details className="small"><summary>{data.inbox!.length} waiting</summary>
                  <ul>{data.inbox!.map((n, k) => <li key={k}><span className="muted">{n.stamp}</span> {n.text.slice(0, 200)}</li>)}</ul>
                </details>
                <button className="quick" onClick={() => onPrompt(SORT[1])}>{SORT[0]}</button>
              </>
            )}
          </div>
        </section>
      )}

      {data && main.length > 0 && (
        <div className="idea-pillars" style={{ gridTemplateColumns: `repeat(${main.length}, minmax(0, 1fr))` }}>
          {main.map((g) => (
            <div key={g.name} className="idea-pillar">
              <h3>{g.name} <span className="muted small">{inGroup(g.name).length}</span></h3>
              {g.note && <div className="idea-note">{g.note}</div>}
              {inGroup(g.name).map((i) => card(i))}
            </div>
          ))}
        </div>
      )}

      {data && side.length > 0 && (
        <>
          <h2 className="section-title">{main.length ? "Not on the backbone" : "Ideas"}</h2>
          {side.map((g) => (
            <div key={g.name} className="idea-row">
              <div className="idea-row-head">{g.name}{g.note && <span className="muted small"> · {g.note}</span>}</div>
              <div className="idea-row-cards">{inGroup(g.name).map((i) => card(i, main.length > 0))}</div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
