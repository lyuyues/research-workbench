# UI unification — design (2026-12-02)

## Problem
- **Inside a panel, every panel works differently** (main pain): some open with a toolbar, some with an h2, some with an h3;
  most panels carry their own CSS family (`.idea-*`, `.tl-*`, `.ab-*`, `.mb-*` …); features sit behind per-panel
  show/hide toggles (Reading ~14, Story/Meetings ~10), and "add" buttons are worded differently everywhere.
- **Layout ignores what you are doing**: fixed nav | main | agent columns; only manual splitters; one-off `immersive`.
- **Navigation** (minor): 18 panels in one flat list.

## Governing principle
**Attention is the scarce resource.** Each screen shows only what the current task needs; everything else is one
predictable step away (same `⋯`, same "Show all", same place in every panel). When in doubt, show less, but never hide
the primary action.

## Decisions
1. **One panel skeleton** — `PanelShell`: title · one-line purpose · 1–2 primary actions always visible on the right ·
   `⋯` menu for secondary actions · optional tabs · content made of `Section`s.
2. **Content-adaptive `Section`** (title, count, optional action):
   - empty → one line ("Deadlines · 0 · Add"), no empty block;
   - ≤ N items → shown in full; more → first N + "Show all 37" (or scroll inside the section);
   - card lists use `auto-fill` grids, so few items = one column, many = grid.
   - "Add X" is always the same inline row, opened by the primary action.
3. **Task layout modes**, declared by each view, not dragged by hand:
   - **Browse** (default): nav + main + agent.
   - **Focus** (PDF reader, Writing, Story canvas, reports): nav shrinks to an icon rail, agent becomes a slide-over button.
   - **Chat**: nav hidden, agent ~half width.
   - Splitter widths remembered per mode; a corner toggle overrides; `immersive` folds into Focus.
4. **Projects are a level, not a panel list** (done first): the sidebar's Projects group lists All projects + each
   project from projects.yaml; a project opens at `#/p/<project>/<view>` with tabs Overview · Story · Writing · Study
   data. One current project for the whole site (remembered); the per-panel project switchers are gone. Ideas stays its
   own top-level item (projects not started yet). The rest of the sidebar was already grouped and stays.
5. **Status-driven ordering is NOT a generic rule.** Whether "needs attention" items (pending annotations, failed jobs,
   near deadlines) jump to the top is decided per panel, case by case, during that panel's migration.

## Rules added while migrating (owner feedback, 12-02)
- No Edit/Save/Cancel: edit in place, auto-save, small status pill. Tables behave like a spreadsheet.
- No explanatory text on pages; legends only as hover titles.
- Cards only for separate, repeated objects; related content on the background with hairlines.
- Cool grey / grey-blue palette, no yellow or warm greys.
- Controls sit where they act (canvas corner, border arrows, "updated" next to ↻).
- Inner pages longer than two screens with several headings: left-edge outline drawer. First-level panels: fold instead.

## Migration
1. Build `PanelShell`, `Section`, layout modes, nav groups (with tests).
2. Migrate Reading first as the reference panel; review with the owner before continuing.
3. Then the other panels with the most toggles, then the rest — one panel per deploy; delete each panel's dead CSS as it moves.

Out of scope for now: command palette, user-arranged dashboards.
