import { useState } from "react";
import { PageTabs, useJson } from "./common";
import { MyBooks } from "./MyBooks";

import { mmss, useAudio } from "./AudioDock";
import type { Book, Chapter, Progress } from "./AudioDock";

interface Overview { feeds: { books?: string | null; research?: string | null }; books: Book[] }


/** Copies a feed URL; if the clipboard API is unavailable, shows the URL to copy by hand. */
function CopyLink({ url, label = "Copy link" }: { url: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("manual");
    }
  };
  return (
    <span className="ab-copy">
      <button className="ask" onClick={() => void copy()}>{state === "copied" ? "Copied ✓" : label}</button>
      {state === "manual" && <input className="ab-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} autoFocus aria-label="Feed URL" />}
    </span>
  );
}

export function Audiobooks() {
  const [tab, setTab] = useState<"books" | "research" | "mine">("books");
  const { data, error, reload } = useJson<Overview>("/api/audiobooks");
  const prog = useJson<Progress>("/api/audiobooks/progress");
  const audio = useAudio();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const progress: Progress = { ...(prog.data ?? {}), ...audio.saved };
  const playing = audio.now ? { slug: audio.now.book.slug, file: audio.now.file } : null;
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const play = (b: Book, c: Chapter) => {
    const p = progress[b.slug];
    audio.play(b, c.file, p && p.file === c.file ? p.pos : 0);
  };
  const resume = (b: Book) => {
    const p = progress[b.slug];
    const c = (p && b.chapters.find((x) => x.file === p.file && x.ready)) || b.chapters.find((x) => x.ready);
    if (c) play(b, c);
  };
  const listenTo = (slug: string) => {
    const b = data.books.find((x) => x.slug === slug);
    if (b) setTab(b.feed === "research" ? "research" : "books");
    if (b) { setOpen((o) => ({ ...o, [slug]: true })); resume(b); }
  };
  const count = (f: "books" | "research") => f === "research"
    ? data.books.filter((b) => b.feed === f).reduce((n, b) => n + b.chapters.length, 0) : data.books.filter((b) => b.feed === f).length;
  const episodes = (b: Book) => (
    <ol className="ab-eps">
      {b.chapters.map((c) => {
        const cur = playing?.slug === b.slug && playing.file === c.file;
        return (
          <li key={c.file} className={cur ? "current" : ""}>
            <button className="ab-ep" disabled={!c.ready} onClick={() => play(b, c)}>
              <span className="ab-n">{cur ? "♪" : c.n}</span>
              <span className="ab-ep-title">{c.title}</span>
              <span className="muted small">{c.ready ? mmss(c.duration) : "…"}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
  return (
    <div className="audiobooks">
      <PageTabs tabs={["books", "research", "mine"] as const} active={tab} onPick={setTab} label="Audiobooks"
        labels={{ books: `Audiobooks ${count("books")}`, research: `Paper briefs ${count("research")}`, mine: "My books" }} />
      {tab === "mine" ? <MyBooks onListen={listenTo} /> : <>
      <div className="toolbar">
        {data.feeds[tab] ? <CopyLink url={data.feeds[tab]!} label={tab === "books" ? "Copy podcast link (all books)" : "Copy podcast link (all briefs)"} />
          : <span className="muted small">no feed token</span>}
        <span className="toolbar-end"><button className="refresh-btn" onClick={reload} title="Refresh" aria-label="Refresh">↻</button></span>
      </div>
      {tab === "research" ? data.books.filter((b) => b.feed === "research").map((b) => <div key={b.slug}>{episodes(b)}</div>) :
      <section>
          <ul className="ab-list">
            {data.books.filter((b) => b.feed === tab).map((b) => (
              <li key={b.slug} className="card ab-book">
                <div className="ab-head">
                  <div className="ab-main">
                    <div className="ab-title">{b.title}</div>
                    <div className="muted small">
                      {b.author && <>{b.author} · </>}
                      {b.complete ? `${b.episodes} episodes · ${b.hours} h` : `converting ${b.ready}/${b.episodes} · ${b.hours} h so far`}
                    </div>
                  </div>
                  <button className="ask ab-resume" disabled={b.ready === 0} onClick={() => resume(b)}>
                    {(() => {
                      const p = progress[b.slug];
                      const c = p && b.chapters.find((x) => x.file === p.file);
                      return c ? `▶ Continue · ${c.n} (${mmss(p.pos)})` : "▶ Start";
                    })()}
                  </button>
                  <button className="ask" aria-expanded={!!open[b.slug]} onClick={() => setOpen((o) => ({ ...o, [b.slug]: !o[b.slug] }))}>
                    {open[b.slug] ? "Hide episodes" : "Episodes"}
                  </button>
                  {b.feed_url && <CopyLink url={b.feed_url} />}
                </div>
                {open[b.slug] && episodes(b)}
              </li>
            ))}
          </ul>
      </section>}
      {count(tab) === 0 && <p className="muted">No audiobooks yet — pick one under “My books”.</p>}
      </>}
    </div>
  );
}
