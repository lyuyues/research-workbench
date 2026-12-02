import { useState } from "react";
import { AskContext, Markdown, Notice, PageTabs, Toolbar, ago, postJson, useJson, when } from "./common";
import { useSubRoute } from "./route";
import { navigate } from "./route";
import type { PanelProps } from "./common";

interface Reading { last_read: number; att?: string; page: number | null; pages: number | null; percent: number | null }
interface Book { key: string; title: string; authors: string[]; year: string; collections: string[]; tags: string[];
  attachment: { key?: string; format: string } | null; reading: Reading | null; audiobook: string | null; status: string | null;
  readable?: boolean }
interface Shelf { books: Book[]; updated: number }

const RECENT_DAYS = 30;
const ACTIONS: [string, string][] = [["What I'm reading", "Look at the Books panel (books recently opened in Zotero) and recap, for each book I'm reading, where I am and what it covers so far"]];

const shelf = (b: Book) => {
  const c = b.collections.find((x) => /BOOKS/i.test(x)) ?? b.collections[0] ?? "";
  return c.split(" / ").slice(1).join(" › ") || c;
};

function BookCard({ b, onMsg }: { b: Book; onMsg: (m: string) => void }) {
  const r = b.reading!;
  const [asked, setAsked] = useState(false);
  const [opening, setOpening] = useState(false);
  const pct = r.percent ?? null;
  const att = r.att ?? b.attachment?.key;
  const zot = att ? `zotero://open-pdf/library/items/${att}${r.page ? `?page=${r.page}` : ""}` : null;
  return (
    <article className="card book">
      <div className="card-head">
        <b className="book-title">{b.title}</b>
        <AskContext label={`Book: ${b.title.slice(0, 50)}`} text={() => `${b.title}\n${b.authors.join("; ")}\nShelf: ${shelf(b)}\nLast opened ${new Date(r.last_read * 1000).toLocaleDateString()}, page ${r.page ?? "?"}${r.pages ? ` of ${r.pages}` : ""}`} />
      </div>
      <div className="muted small">{[b.authors.slice(0, 2).join(", "), b.year, shelf(b)].filter(Boolean).join(" · ")}</div>
      <div className="book-progress">
        {pct !== null && <div className="progress"><span style={{ width: `${Math.max(2, pct)}%` }} /></div>}
        <span className="small">{r.page ? `p. ${r.page}${r.pages ? ` / ${r.pages}` : ""}` : "opened"}{pct !== null ? ` · ${pct}%` : ""}
          <span className="muted"> · last opened {ago(r.last_read * 1000)}</span></span>
      </div>
      <div className="book-open small">
        {b.readable && b.attachment?.format === "pdf" && <button className="linkish small" disabled={opening} onClick={async () => {
          setOpening(true);
          const r = await fetch(`/api/bookshelf/${b.key}/read`, { method: "POST" });
          const j = await r.json().catch(() => null) as { id?: string; detail?: string } | null;
          setOpening(false);
          if (!j?.id) { onMsg(j?.detail ?? `Could not open (HTTP ${r.status})`); return; }
          navigate("reading", [j.id]);
        }}>{opening ? "Opening…" : "Read here"}</button>}
        {b.readable && b.attachment?.format === "epub" && <a href={`/api/bookshelf/${b.key}/file`}>Download EPUB</a>}
        {zot && <a href={zot} title="Opens the book in the Zotero app on this computer, at your page; progress and notes stay in Zotero">Open in Zotero</a>}
      </div>
      <div className="small">
        {b.audiobook ? <span className="muted">🎧 audiobook ready (Audiobooks)</span>
          : b.status ? <span className="muted">🎧 audiobook {b.status}</span>
          : b.attachment && <button className="linkish small" disabled={asked} onClick={async () => {
            setAsked(true);
            const err = await postJson(`/api/bookshelf/${b.key}/audiobook`, {});
            onMsg(err ?? `Audiobook requested for “${b.title}”. The Mac sends the file within ~10 min.`);
          }}>Make audiobook</button>}
      </div>
    </article>
  );
}

/** One reading-log file, loaded the first time its fold opens. */
function LogBody({ path }: { path: string }) {
  const f = useJson<{ text: string }>(`/api/file?path=${encodeURIComponent(path)}`);
  return f.error ? <p className="error">{f.error}</p> : f.data ? <Markdown text={f.data.text} base={path} /> : <p className="muted small">…</p>;
}

const VIEWS = ["now", "earlier", "log"] as const;
type View = (typeof VIEWS)[number];

export function Books({ onPrompt }: PanelProps) {
  const s = useJson<Shelf>("/api/bookshelf");
  const log = useJson<{ name: string; path: string; mtime: number | null }[]>("/api/reading-log").data ?? [];
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const load = (p: string) => setLoaded((x) => new Set(x).add(p));
  const [msg, setMsg] = useState<string | null>(null);
  // The tab is part of the address: #/books | #/books/earlier | #/books/log
  const [sub, setSub] = useSubRoute("books");
  const view: View = VIEWS.includes(sub[0] as View) ? (sub[0] as View) : "now";
  const opened = (s.data?.books ?? []).filter((b) => b.reading).sort((a, b) => b.reading!.last_read - a.reading!.last_read);
  const cutoff = Date.now() / 1000 - RECENT_DAYS * 86400;
  const recent = opened.filter((b) => b.reading!.last_read >= cutoff);
  const earlier = opened.filter((b) => b.reading!.last_read < cutoff);
  return (
    <div className="books">
      <PageTabs tabs={VIEWS} active={view} label="View" onPick={(v) => { setSub(v === "now" ? [] : [v]); }}
        labels={{ now: `Reading now ${recent.length}`, earlier: `Earlier ${earlier.length}`, log: "Reading log" }} />
      <Toolbar reload={s.reload} actions={ACTIONS} onPrompt={onPrompt} updated={s.data?.updated ? ago(s.data.updated * 1000) : undefined} />
      <Notice msg={msg} onClear={() => setMsg(null)} />
      {s.error && <p className="error">{s.error}</p>}
      {s.data && view === "now" && (recent.length === 0
        ? <p className="muted">No book opened in Zotero in the last {RECENT_DAYS} days.</p>
        : <div className="cards">{recent.map((b) => <BookCard key={b.key} b={b} onMsg={setMsg} />)}</div>)}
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
      {view === "log" && log.map((f) => (
        <details key={f.path} className="fold" onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && load(f.path)}>
          <summary>{f.name.replace(/\.md$/, "").replace(/_/g, " ")} <span className="muted small">{when(f.mtime)}</span></summary>
          {loaded.has(f.path) && <LogBody path={f.path} />}
        </details>))}
    </div>
  );
}
