import { useState } from "react";
import { AskContext, AudioMark, FileBody, FileFolds, Notice, PageTabs, Toolbar, ago, postJson, useJson } from "./common";
import { useSubRoute } from "./route";
import { Stars, Tags } from "./Reading";
import { navigate } from "./route";
import type { PanelProps } from "./common";

interface Reading { last_read: number; att?: string; page: number | null; pages: number | null; percent: number | null }
interface Book { key: string; title: string; authors: string[]; year: string; collections: string[]; tags: string[];
  attachment: { key?: string; format: string } | null; reading: Reading | null; audiobook: string | null; status: string | null;
  readable?: boolean; paper?: { id: string; rating: number; tags: string[]; notes: string | null } }
interface Shelf { books: Book[]; updated: number }

const RECENT_DAYS = 30;
const ACTIONS: [string, string][] = [["What I'm reading", "Look at the Books panel (books recently opened in Zotero) and recap, for each book I'm reading, where I am and what it covers so far"]];

const shelf = (b: Book) => {
  const c = b.collections.find((x) => /BOOKS/i.test(x)) ?? b.collections[0] ?? "";
  return c.split(" / ").slice(1).join(" › ") || c;
};

function BookCard({ b, allTags, onMsg, onChanged }: { b: Book; allTags: string[]; onMsg: (m: string) => void; onChanged: () => void }) {
  const [notes, setNotes] = useState(false);
  const meta = async (body: { rating?: number; tags?: string[] }) => {
    const err = await postJson(`/api/bookshelf/${b.key}/meta`, body);
    if (err) onMsg(err);
    onChanged();
  };
  const r = b.reading!;
  const [asked, setAsked] = useState(false);
  const [opening, setOpening] = useState(false);
  const pct = r.percent ?? null;
  const att = r.att ?? b.attachment?.key;
  const zot = att ? `zotero://open-pdf/library/items/${att}${r.page ? `?page=${r.page}` : ""}` : null;
  const readHere = b.readable && b.attachment?.format === "pdf";
  const read = async () => {
    setOpening(true);
    const res = await fetch(`/api/bookshelf/${b.key}/read`, { method: "POST" });
    const j = await res.json().catch(() => null) as { id?: string; detail?: string } | null;
    setOpening(false);
    if (!j?.id) { onMsg(j?.detail ?? `Could not open (HTTP ${res.status})`); return; }
    navigate("reading", [j.id]);
  };
  return (
    <article className="card reading-card">
      <div className="reading-head">
        {zot ? <a className="zmark in" href={zot} aria-label="Open in Zotero" title="Open in Zotero at your page">Z</a>
          : <span className="zmark" aria-hidden>Z</span>}
        {readHere ? <button className="reading-title" title={b.title} disabled={opening} onClick={read}>{b.title}</button>
          : <span className="reading-title" title={b.title}>{b.title}</span>}
        {b.audiobook && <AudioMark title="Audiobook ready" />}
      </div>
      <div className="reading-cite">{[b.authors.slice(0, 2).join(", "), b.year, shelf(b)].filter(Boolean).join(" · ")}</div>
      {(r.page || pct !== null) && <div className="book-progress small muted">
        {pct !== null && <span className="bar"><span style={{ width: `${Math.max(2, pct)}%` }} /></span>}
        <span>{r.page ? `p. ${r.page}${r.pages ? ` / ${r.pages}` : ""}` : ""}{pct !== null ? ` · ${pct}%` : ""}</span>
      </div>}
      <div className="reading-meta">
        <Stars value={b.paper?.rating ?? 0} onChange={(n) => void meta({ rating: n })} />
        <Tags tags={b.paper?.tags ?? []} all={allTags} onChange={(t) => void meta({ tags: t })} />
        {b.paper?.notes && <button className={`tag-chip${notes ? " active" : ""}`} aria-pressed={notes} onClick={() => setNotes((x) => !x)}>Notes</button>}
        {b.readable && b.attachment?.format === "epub" && <a href={`/api/bookshelf/${b.key}/file`}>Download EPUB</a>}
        {!b.audiobook && (b.status ? <span>🎧 audiobook {b.status}</span> : b.attachment && (
          <button className="tag-chip" disabled={asked} onClick={async () => {
            setAsked(true);
            const err = await postJson(`/api/bookshelf/${b.key}/audiobook`, {});
            onMsg(err ?? `Audiobook requested for “${b.title}”. The Mac sends the file within ~10 min.`);
          }}>Make audiobook</button>))}
        <AskContext label={`Book: ${b.title.slice(0, 50)}`} text={() => `${b.title}\n${b.authors.join("; ")}\nShelf: ${shelf(b)}\nLast opened ${new Date(r.last_read * 1000).toLocaleDateString()}, page ${r.page ?? "?"}${r.pages ? ` of ${r.pages}` : ""}`} />
        <span className="reading-added">{ago(r.last_read * 1000)}</span>
      </div>
      {notes && b.paper?.notes && <div className="book-notes"><FileBody path={b.paper.notes} /></div>}
    </article>
  );
}

const VIEWS = ["now", "earlier", "log"] as const;
type View = (typeof VIEWS)[number];

export function Books({ onPrompt }: PanelProps) {
  const s = useJson<Shelf>("/api/bookshelf");
  const log = useJson<{ name: string; path: string; mtime: number | null }[]>("/api/reading-log").data ?? [];
  const [msg, setMsg] = useState<string | null>(null);
  // The tab is part of the address: #/books | #/books/earlier | #/books/log
  const [sub, setSub] = useSubRoute("books");
  const view: View = VIEWS.includes(sub[0] as View) ? (sub[0] as View) : "now";
  const allTags = [...new Set((s.data?.books ?? []).flatMap((b) => b.paper?.tags ?? []))].sort((a, c) => a.localeCompare(c));
  const opened = (s.data?.books ?? []).filter((b) => b.reading).sort((a, b) => b.reading!.last_read - a.reading!.last_read);
  const cutoff = Date.now() / 1000 - RECENT_DAYS * 86400;
  const recent = opened.filter((b) => b.reading!.last_read >= cutoff);
  const earlier = opened.filter((b) => b.reading!.last_read < cutoff);
  return (
    <div className="books">
      <PageTabs tabs={VIEWS} active={view} label="View" onPick={(v) => { setSub(v === "now" ? [] : [v]); }}
        labels={{ now: `Reading ${recent.length}`, earlier: `To read ${earlier.length}`, log: "Reading log" }} />
      <Toolbar reload={s.reload} actions={ACTIONS} onPrompt={onPrompt} updated={s.data?.updated ? ago(s.data.updated * 1000) : undefined} />
      <Notice msg={msg} onClear={() => setMsg(null)} />
      {s.error && <p className="error">{s.error}</p>}
      {s.data && view === "now" && (recent.length === 0
        ? <p className="muted">No book opened in Zotero in the last {RECENT_DAYS} days.</p>
        : <div className="cards">{recent.map((b) => <BookCard key={b.key} b={b} allTags={allTags} onMsg={setMsg} onChanged={s.reload} />)}</div>)}
      {s.data && view === "earlier" && (
        <div className="book-rows">{earlier.map((b) => {
          const r = b.reading!;
          return (
            <div key={b.key} className="book-row">
              <span className="book-row-title" title={b.title}>{b.title}</span>
              <span className="muted">{shelf(b)}</span>
              <span className="book-row-progress" title={r.page ? `p. ${r.page}` : ""}>
                {r.percent !== null ? <><span className="bar"><span style={{ width: `${Math.max(2, r.percent)}%` }} /></span>{Math.round(r.percent)}%</>
                  : r.page ? `p. ${r.page}` : ""}</span>
              <span className="muted">{ago(r.last_read * 1000)}</span>
            </div>);
        })}</div>
      )}
      {view === "log" && <FileFolds files={log} />}
    </div>
  );
}
