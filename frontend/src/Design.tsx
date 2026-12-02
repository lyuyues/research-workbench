import { useState } from "react";
import { FullscreenButton, PageTabs, Section, Timeline, Toolbar } from "./common";

/** System › Design: the design language (docs/design-language.md) drawn with the real components and tokens,
 *  so what is shown here is what every panel looks like. */
const COLOURS = ["--bg", "--panel", "--tool", "--line", "--muted", "--text", "--accent", "--user", "--ok", "--err"];
const SIZES: [string, string][] = [["--fs-title", "Page title"], ["--fs-head", "Section heading"], ["--fs-body", "Body text"], ["--fs-meta", "Meta · dates · counts"]];
const SPACES = ["--sp-1", "--sp-2", "--sp-3", "--sp-4", "--sp-5"];
const STATUS = ["to read", "reading", "done"];

export function Design() {
  const [tab, setTab] = useState<"Patterns" | "Tokens">("Patterns");
  const [filter, setFilter] = useState("All");
  const [status, setStatus] = useState(0);
  const [rows, setRows] = useState(["Camera layers", "Zone of proximal delegation"]);
  const [draft, setDraft] = useState("");
  const [full, setFull] = useState(false);
  return (
    <div className="design">
      <PageTabs tabs={["Patterns", "Tokens"] as const} active={tab} onPick={setTab} label="Design" />
      {tab === "Tokens" ? (
        <>
          <h2 className="section-title">Colour</h2>
          <div className="dz-swatches">{COLOURS.map((c) => <div key={c}><i style={{ background: `var(${c})` }} /><code>{c}</code></div>)}</div>
          <h2 className="section-title">Type — four sizes</h2>
          {SIZES.map(([v, l]) => <div key={v} style={{ fontSize: `var(${v})`, fontWeight: v === "--fs-meta" ? 400 : 600 }}>{l} <code className="muted">{v}</code></div>)}
          <h2 className="section-title">Space — five steps</h2>
          {SPACES.map((v) => <div key={v} className="dz-space"><i style={{ width: `var(${v})` }} /><code>{v}</code></div>)}
        </>
      ) : (
        <>
          <h2 className="section-title">Page skeleton: page tabs → toolbar → content</h2>
          <Toolbar reload={() => undefined} updated="2 min ago"
            primary={<button className="primary">Add paper</button>}>
            <span className="subnav sub2">{["All", "Papers", "Books"].map((f) =>
              <button key={f} className={f === filter ? "active" : ""} onClick={() => setFilter(f)}>{f}</button>)}</span>
          </Toolbar>

          <h2 className="section-title">Things with a date → Timeline (hover to open)</h2>
          <Timeline items={[
            { key: "1", date: "2026-12-02", title: "Group meeting: Alpha results outline", body: "Agreed on three findings; Q3 still open.", tags: ["Alpha", "meeting"] },
            { key: "2", date: "2026-11-30", title: "Reading log — 4 papers, 12 highlights", body: "Mostly agency and scaffolding.", tags: ["reading"] },
            { key: "3", date: "2026-11-24", title: "Advisor meeting", body: "Headline: children judge, channels follow.", tags: ["Alpha"] },
          ]} />

          <h2 className="section-title">Related content → fold lines (no box)</h2>
          <Section id="design:a" title="Coding results" note="3 files" defaultOpen={false}><p>Contents appear here.</p></Section>
          <Section id="design:b" title="Video coding" note="codebook and coding files" defaultOpen={false}><p>Contents appear here.</p></Section>

          <h2 className="section-title">Separate, repeated objects → cards (the only boxes)</h2>
          <div className="cards">
            {["Child 18", "Child 17"].map((c) => (
              <article key={c} className="card dz-object">
                <div className="card-head"><h2>{c}</h2>
                  {/* act on an object: click the status itself; other actions show on hover */}
                  <button className="dz-status" onClick={() => setStatus((s) => (s + 1) % STATUS.length)}>{STATUS[status]}</button>
                  <span className="dz-hover">Ask agent · Open folder</span></div>
                <p className="muted small">Session 11-08 · 22 min</p>
              </article>
            ))}
          </div>

          <h2 className="section-title">Create → a ghost row at the end of the list</h2>
          <ul className="filelist">{rows.map((r) => <li key={r}>{r}</li>)}
            <li><input className="dz-ghost" value={draft} placeholder="+ New idea" onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && draft.trim()) { setRows((x) => [...x, draft.trim()]); setDraft(""); } }} /></li></ul>

          <h2 className="section-title">Data → a table that edits like a spreadsheet</h2>
          <div className="table-wrap"><table><thead><tr><th>Item</th><th>Alpha</th><th>Baseline</th></tr></thead>
            <tbody><tr><td contentEditable suppressContentEditableWarning>Q1 engaged</td><td>6 (5–7)</td><td>6 (5–6)</td></tr></tbody></table></div>

          <h2 className="section-title">Show / hide / full screen → icons on the edge they act on</h2>
          <div className="dz-row"><FullscreenButton full={full} onClick={() => setFull((f) => !f)} />
            <span className="agent-edge dz-inline">›</span><span className="fv-caret">▾</span></div>

          <h2 className="section-title">Ask the agent → chips in the agent column</h2>
          <div className="dz-row"><span className="dz-chip">Score this week's papers</span><span className="dz-chip">Summarize papers</span></div>
        </>
      )}
    </div>
  );
}
