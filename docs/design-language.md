# Design language — research platform

One way to show each kind of thing. A panel is assembled from the patterns below and the tokens at the top of
`frontend/src/index.css`; it has no CSS of its own unless it draws something no pattern covers (PDF reader, Story
canvas, Brain map). The live reference is the **Design** panel (System › Design).

## Principles
1. **Attention first.** The first screen shows what the page holds; more is one predictable step away (fold, hover,
   outline). Nothing has to be discovered by scrolling.
2. **Content is the interface.** No explanatory or instructional text, no Edit / Save / Cancel: edit in place,
   save on its own. Show content in place rather than linking to it.
3. **Controls sit where they act.** Full screen at the canvas corner, hide/show arrows on the border they move,
   "updated" next to ↻, agent shortcuts in the agent column.
4. **One way per thing.** A second way to do the same thing is a bug; the older one is deleted.

## Buttons: ask what each one is for (239 in the app on 12-02)
Every button is one of six kinds. Five of them are replaced by design; only filters and at most one primary
action per page stay buttons.

| Kind | Examples | Instead of a button |
|---|---|---|
| **Go** (navigate) | Open, project tabs | The title / name itself is the link; page tabs |
| **Show** (filter / classify) | Papers / Books, To read | Filter pills — kept, one row per level |
| **Act on an object** | Read, Add to Zotero, set status | On the object: click its status label to change it; other actions appear on hover |
| **Create** | Add idea, + Evidence | A ghost row "+ …" at the end of the list; type into it |
| **Ask the agent** | Score this week's papers, Ask agent | Suggestion chips in the agent column; the selected / hovered object is the agent's context |
| **Show / hide / refresh / save** | Close, Hide panel, ↻, Save | Edge arrows, ▸ fold marks, refresh on open + every few minutes ("updated …" stays), auto-save |

## Links and folds
- **Underlined text = opens a new tab** (external page, DOI, PDF). Nothing else is underlined.
- In-page things open in place: a list of files / days / months is a fold (`details.fold`: ▸ turns ▾, content
  loads when first opened); a title that opens its object is plain bold text that turns accent on hover.

## Content
- **When a card**: only a separate object that repeats and is compared side by side (a child, a paper, an idea, a
  meeting). Everything else sits on the background.
- **Leave out** what the context already says (the project's name inside its page, the page title inside a card),
  system detail (file paths, versions, internal IDs), zero counts, and anything that explains the interface.
- **IDs are for machines.** Task IDs (S-MEET1120-10, O-10.5), commit hashes, file keys are never shown; show the
  thing in words. `hideIds` strips task IDs from every task / progress line (`Inline`).
- **Generated text** (summaries, notes, digests, agent output on pages): the point first; one line (~20 words) per
  item in lists; detail behind hover / expand; no restating the title, no hedging, plain words.

## Tokens (index.css `:root`)
- Colour: cool greys `--bg --panel --tool --line --muted --text`, one accent `--accent` (+ `--user` tint),
  meaning only: `--ok` green, `--err` red. No yellow / amber / warm greys.
- Type: four sizes — `--fs-title` page title, `--fs-head` section heading, `--fs-body` body, `--fs-meta` meta.
- Space: `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 16 · `--sp-4` 24 · `--sp-5` 32.
- Shape: one hairline `1px solid var(--line)`; radius `--r` 6px (controls, cards), `--r-pill` (pills).

## Navigation: levels and their looks
1. **Sidebar, level 1 — places**: groups (Today, Research, Meetings, Reading, Internships, System).
2. **Sidebar, level 2 — pages**: a group expands to its pages (Reading → LitRadar · Trends · Papers · Books ·
   Audiobooks · Brain; Research → All projects · each project · Ideas).
3. **Page title + page tabs (underlined) — a page's own views**: LitRadar → Radar · Reading notes · Settings;
   a project → Overview · Story · Writing · Study data.
4. **Filter pills — what a view shows**: kinds, statuses, a child, a week. One row per level.

## Page skeleton
Sidebar → page title → page tabs → **toolbar** (primary action · filter pills · … · updated · ↻) → content.
The agent column on the right; its border arrow hides it.

## Patterns
| Content | Pattern | Component |
|---|---|---|
| A panel's / project's views | Page tabs: underlined, one row | `PageTabs` |
| Filters inside a view | Small pills | `.subnav.sub2` |
| Page actions | Toolbar: primary (filled) first, ↻ + updated at the right end | `Toolbar` |
| Things with a date (logs, meetings, notes, progress) | **Timeline**: line + dots; date + title, hover/focus shows the summary and tags | `Timeline` |
| A group of related content | **Fold line** on the background (hairline, ▸ title · count) | `Section` |
| Separate, repeated objects compared side by side (a child, a paper, an idea) | **Card** in a grid — the only use of a box | `.cards > .card` |
| Data | Table that edits like a spreadsheet | `.table-wrap table` / report grid notes |
| Show / hide / full screen / refresh | Icon on the edge it acts on: ‹ › arrows, ⛶ corners, ↻ | `FullscreenButton`, edge tabs |
| Long inner page (reports) | Left-edge ‹ › outline | `report-outline.js` |
| Agent shortcuts | Suggestion chips above the agent's input, per panel | `AgentChat` |
| Status after an action | Small pill, bottom right; errors stay | report notes / `Toasts` |
| Legends, explanations | Hover title only, no visible mark | `.hint` |
