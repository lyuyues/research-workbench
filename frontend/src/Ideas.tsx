import { useState } from "react";
import { AskContext, FileView, Inline, Markdown, Notice, Section, Toolbar, postJson, useJson } from "./common";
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
export function Ideas({ onPrompt }: PanelProps) {
  const d = useJson<IdeasData>("/api/ideas");
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const data = d.data;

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
        {!compact && <AskContext label={`Idea: ${i.title}`} text={() => `${i.path}\n\n${i.summary}`} />}
      </div>
    </article>
  );

  const waiting = data?.inbox?.length ?? 0;
  return (
    <div className="ideas">
      {/* agent shortcuts go to the agent column; "sort now" only while notes wait */}
      <Toolbar reload={d.reload} actions={waiting ? [COMPARE, SORT] : [COMPARE]} onPrompt={onPrompt} />
      <Notice msg={msg} onClear={() => setMsg(null)} />
      {d.error && <p className="error">{d.error}</p>}

      {data && <>
        {/* the backbone is the page's headline, on the background */}
        <p className="idea-backbone">{data.backbone}</p>
        {data.first_step && <p className="idea-first-step">{data.first_step}</p>}
        {/* create: one ghost row; Enter drops the note into the inbox (sorted into ideas tonight) */}
        <input className="idea-ghost" placeholder="+ A thought, an idea, a link…" value={note} onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && note.trim()) { e.preventDefault(); void drop(); } }} aria-label="New note" />
      </>}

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

      {data && <>
        {side.map((g) => (
          <Section key={g.name} id={`ideas:${g.name}`} title={g.name} note={`${inGroup(g.name).length}${g.note ? ` · ${g.note}` : ""}`} defaultOpen={!main.length}>
            <div className="idea-row-cards">{inGroup(g.name).map((i) => card(i, main.length > 0))}</div>
          </Section>
        ))}
        {waiting > 0 && (
          <Section id="ideas:inbox" title="Inbox" note={`${waiting} waiting for tonight`} defaultOpen={false}>
            <ul className="filelist">{data.inbox!.map((n, k) => <li key={k}><span className="muted small">{n.stamp}</span> {n.text.slice(0, 200)}</li>)}</ul>
          </Section>
        )}
        {maps.length > 0 && (
          <Section id="ideas:maps" title="Maps" note={`${maps.length}`} defaultOpen={false}>
            <ul className="filelist">{maps.map((m) => <li key={m.path}><button className="linkish" onClick={() => setOpen(m.path)}>{m.title}</button>
              {m.summary && <span className="muted small"> · {m.summary}</span>}</li>)}</ul>
          </Section>
        )}
        {data.insights && (
          <Section id="ideas:notes" title="Backbone notes" defaultOpen={false}>
            <Markdown text={data.insights} base="ideas/README.md" />
            {data.readme && <button className="linkish small" onClick={() => setOpen(data.readme)}>README</button>}
          </Section>
        )}
      </>}
    </div>
  );
}
