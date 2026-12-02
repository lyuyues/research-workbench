// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Ideas } from "./Ideas";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });

const DATA = {
  statuses: ["seed", "exploring", "scoped", "project", "parked"], insights: "- **shared** theme", readme: "ideas/README.md",
  backbone: "People set bounds, AI works inside them.", first_step: "Start with move-in.",
  groups: [{ name: "Bounds", note: "what AI may see", main: true }, { name: "Later", note: "", main: false }],
  ideas: [
    { path: "ideas/2026-12-01_lens.md", id: "I-LENS", title: "Purpose lens", status: "seed", group: "Bounds", created: "2026-12-01",
      updated: "2026-12-01", tags: ["AR"], related: [], summary: "A lens for the agent.", open_next: 2, mtime: 0 },
    { path: "ideas/2026-11-01_cam.md", id: "I-CAM", title: "Camera layers", status: "parked", group: "Later", kind: "engineering",
      created: "2026-11-01", updated: "2026-11-01", tags: [], related: [], summary: "", open_next: 0, mtime: 0 },
    { path: "ideas/2026-11-03_map.md", id: "M-1", title: "Field map", status: "exploring", kind: "map", created: "2026-11-03",
      updated: "2026-11-03", tags: [], related: [], summary: "", open_next: 0, mtime: 0 },
    { path: "ideas/2026-11-02_x.md", id: "I-X", title: "Loose idea", status: "seed", created: "2026-11-02",
      updated: "2026-11-02", tags: [], related: [], summary: "", open_next: 0, mtime: 0 },
  ],
};

describe("Ideas", () => {
  it("lays ideas out by backbone groups and changes a status", async () => {
    const fetchMock = vi.fn(async (url: string) => url === "/api/ideas" ? json(DATA) : json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    render(<Ideas onAsk={() => {}} onPrompt={() => {}} />);
    expect(await screen.findByText("People set bounds, AI works inside them.")).toBeTruthy();
    expect(screen.getByText("Purpose lens")).toBeTruthy();
    expect(screen.getByText("Not on the backbone")).toBeTruthy();
    expect(screen.getByText("Unsorted")).toBeTruthy();
    expect(screen.getByText("Loose idea")).toBeTruthy();
    expect(screen.getByText("🗺 Field map")).toBeTruthy();
    expect(screen.queryByLabelText("status of Field map")).toBeNull();  // a map is not a card in a group
    fireEvent.click(screen.getByText("notes"));
    expect(screen.getByText("shared")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("status of Purpose lens"), { target: { value: "exploring" } });
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => u === "/api/ideas/status")).toBe(true));
    const call = fetchMock.mock.calls.find(([u]) => u === "/api/ideas/status")! as unknown as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toEqual({ path: "ideas/2026-12-01_lens.md", status: "exploring" });
  });

  it("drops a note into the inbox and offers sorting", async () => {
    const fetchMock = vi.fn(async (url: string) => url === "/api/ideas"
      ? json({ ...DATA, inbox: [{ stamp: "2026-12-01 21:00", text: "old note" }] }) : json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const onPrompt = vi.fn();
    render(<Ideas onAsk={() => {}} onPrompt={onPrompt} />);
    expect(await screen.findByText("1 waiting")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Drop a note here/), { target: { value: "new thought" } });
    fireEvent.click(screen.getByText("Add to inbox"));
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => u === "/api/ideas/inbox")).toBe(true));
    const call = fetchMock.mock.calls.find(([u]) => u === "/api/ideas/inbox")! as unknown as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toEqual({ text: "new thought" });
    fireEvent.click(screen.getByText("Sort inbox now"));
    expect(onPrompt.mock.calls[0][0]).toContain("ideas_sort.md");
  });

  it("sends the compare prompt", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(DATA)));
    const onPrompt = vi.fn();
    const { AgentChips } = await import("./common");
    render(<><Ideas onAsk={() => {}} onPrompt={onPrompt} /><AgentChips /></>);   // shortcuts live in the agent column
    await screen.findByText("Purpose lens");
    fireEvent.click(await screen.findByText("Find commonalities"));
    expect(onPrompt.mock.calls[0][0]).toContain("groups.yaml");
  });

  it("creates an idea", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
      url === "/api/ideas" && init?.method === "POST" ? json({ ok: true, path: "ideas/2026-12-01_new.md" })
        : url.startsWith("/api/file") ? json({ text: "---\nid: x\n---\n# New", mtime: 0 }) : json(DATA));
    vi.stubGlobal("fetch", fetchMock);
    render(<Ideas onAsk={() => {}} onPrompt={() => {}} />);
    fireEvent.click(await screen.findByText("Add idea"));
    fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "New" } });
    fireEvent.click(screen.getByText("Create"));
    expect(await screen.findByText("ideas/2026-12-01_new.md")).toBeTruthy();
  });
});
