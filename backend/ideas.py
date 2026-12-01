"""Ideas panel: one markdown file per research idea in Research/ideas/, plus ideas/README.md whose
"## Commonalities & direction" section the agent rewrites when asked to compare the ideas.

Each idea file starts with a YAML front matter block (id, title, status, created, updated, tags, related).
Markdown stays the source of truth: the panel only reads the files, changes `status`/`updated` in the front
matter, creates new files from a template, and saves whole-file edits (refused if the file changed meanwhile).
"""
from __future__ import annotations

import os
import re
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from ruamel.yaml import YAML

TZ = ZoneInfo(os.environ.get("RP_TZ", "UTC"))
DIR = "ideas"
README = "README.md"
INBOX = "inbox.md"  # raw notes dropped from the panel; sorted into ideas by the agent (pipeline/prompts/ideas_sort.md)
GROUPS = "groups.yaml"  # backbone sentence + ordered groups ({name, note, main}); ideas name theirs in `group:`
STATUSES = ("seed", "exploring", "scoped", "project", "parked")
KINDS = ("research", "engineering", "map")  # engineering = no research angle found yet; map = a field landscape ideas sit on
INSIGHTS = re.compile(r"^## Commonalities & direction[^\n]*\n(.*?)(?=^## |\Z)", re.M | re.S)
FRONT = re.compile(r"\A---\n(.*?)\n---\n?", re.S)
NAME = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}_[a-z0-9-]+\.md$")

TEMPLATE = """---
id: {id}
title: {title}
status: seed
kind: research
created: {day}
updated: {day}
tags: []
related: []
---

# {title}

## One line
{oneliner}

## Example / starting point

## Core idea

## Related work

## Open gaps

## Open questions

## Next
- [ ]
"""


class IdeaConflict(Exception):
    pass


def _atomic(p: Path, text: str) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name(f".{p.name}.tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, p)


def _today() -> str:
    return datetime.now(TZ).date().isoformat()


def front_matter(text: str) -> dict:
    m = FRONT.match(text)
    if not m:
        return {}
    try:
        data = YAML(typ="safe").load(m.group(1))
    except Exception:
        return {}
    return data if isinstance(data, dict) else {}


def _str(v) -> str:
    return v.isoformat() if isinstance(v, (date, datetime)) else ("" if v is None else str(v))


def _list(v) -> list[str]:
    if isinstance(v, list):
        return [_str(x) for x in v if x is not None]
    return [_str(v)] if v else []


def _first_paragraph(body: str) -> str:
    """The text under the first '## ' heading (the one-liner), else the first non-heading paragraph."""
    m = re.search(r"^## [^\n]*\n+(.+?)(?:\n\s*\n|\n## |\Z)", body, re.S | re.M)
    if m:
        return m.group(1).strip()
    for para in re.split(r"\n\s*\n", body):
        if para.strip() and not para.lstrip().startswith("#"):
            return para.strip()
    return ""


def slugify(s: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:48].strip("-")


class Ideas:
    def __init__(self, research_root: Path):
        self.root = Path(research_root)
        self.dir = self.root / DIR

    def _path(self, rel: str) -> Path:
        name = rel.removeprefix(f"{DIR}/")
        if not NAME.match(name):
            raise ValueError("not an idea file")
        return self.dir / name

    def list(self) -> dict:
        ideas = []
        for p in sorted(self.dir.glob("*.md")) if self.dir.is_dir() else []:
            if not NAME.match(p.name):
                continue
            text = p.read_text(encoding="utf-8")
            fm = front_matter(text)
            body = FRONT.sub("", text, count=1)
            status = _str(fm.get("status")).split("#")[0].strip() or "seed"
            next_open = len(re.findall(r"^\s*- \[ \]\s*\S", body, re.M))
            ideas.append({
                "path": f"{DIR}/{p.name}",
                "id": _str(fm.get("id")),
                "title": _str(fm.get("title")) or p.stem,
                "status": status if status in STATUSES else "seed",
                "group": _str(fm.get("group")),
                "kind": _str(fm.get("kind")) if _str(fm.get("kind")) in KINDS else "research",
                "created": _str(fm.get("created")),
                "updated": _str(fm.get("updated")),
                "tags": _list(fm.get("tags")),
                "related": _list(fm.get("related")),
                "summary": _first_paragraph(body)[:400],
                "open_next": next_open,
                "mtime": int(p.stat().st_mtime * 1000),
            })
        ideas.sort(key=lambda i: i["updated"] or i["created"], reverse=True)
        readme = self.dir / README
        insights = ""
        if readme.is_file():
            m = INSIGHTS.search(readme.read_text(encoding="utf-8"))
            if m:
                insights = re.sub(r"<!--.*?-->", "", m.group(1), flags=re.S).strip()
        return {"ideas": ideas, "statuses": list(STATUSES), "insights": insights,
                "readme": f"{DIR}/{README}" if readme.is_file() else None, "inbox": self.inbox(), **self._groups()}

    def inbox(self) -> list[dict]:
        """Notes waiting to be sorted: one '### <stamp>' block each in ideas/inbox.md."""
        p = self.dir / INBOX
        if not p.is_file():
            return []
        out = []
        for m in re.finditer(r"^### ([^\n]*)\n(.*?)(?=^### |\Z)", p.read_text(encoding="utf-8"), re.S | re.M):
            if m.group(2).strip():
                out.append({"stamp": m.group(1).strip(), "text": m.group(2).strip()})
        return out

    def add_inbox(self, text: str) -> None:
        text = text.strip()
        if not text:
            raise ValueError("the note is empty")
        if len(text) > 50_000:
            raise ValueError("the note is too long")
        text = re.sub(r"^###", "\\###", text, flags=re.M)  # keep block markers unambiguous
        p = self.dir / INBOX
        head = p.read_text(encoding="utf-8") if p.is_file() else (
            "# Ideas inbox\n\nRaw notes dropped from the Ideas panel. The agent sorts them into ideas and moves them "
            "to inbox_archive.md.\n\n")
        stamp = datetime.now(TZ).strftime("%Y-%m-%d %H:%M")
        _atomic(p, head.rstrip() + f"\n\n### {stamp}\n{text}\n")

    def _groups(self) -> dict:
        p = self.dir / GROUPS
        out: dict = {"backbone": "", "first_step": "", "groups": []}
        if not p.is_file():
            return out
        try:
            data = YAML(typ="safe").load(p.read_text(encoding="utf-8")) or {}
        except Exception:
            return out
        if not isinstance(data, dict):
            return out
        out["backbone"] = _str(data.get("backbone"))
        out["first_step"] = _str(data.get("first_step"))
        for g in data.get("groups") or []:
            if isinstance(g, dict) and _str(g.get("name")):
                out["groups"].append({"name": _str(g["name"]), "note": _str(g.get("note")), "main": bool(g.get("main"))})
        return out

    def create(self, title: str, oneliner: str = "", slug: str = "") -> str:
        title = " ".join(title.split())
        if not title:
            raise ValueError("title is empty")
        if len(title) > 200 or len(oneliner) > 2000:
            raise ValueError("too long")
        day = _today()
        s = slugify(slug) or slugify(title) or "idea"
        name = f"{day}_{s}.md"
        n = 2
        while (self.dir / name).exists():
            name = f"{day}_{s}-{n}.md"
            n += 1
        ident = "I-" + (slugify(slug or title).upper()[:24] or day.replace("-", ""))
        safe_title = title.replace("\n", " ")
        yaml_title = safe_title if re.fullmatch(r"[^:#\[\]{}&*!|>'\"%@`,]+", safe_title) else \
            '"' + safe_title.replace("\\", "\\\\").replace('"', '\\"') + '"'
        text = TEMPLATE.format(id=ident, title=yaml_title, day=day, oneliner=oneliner.strip())
        text = text.replace(f"# {yaml_title}\n", f"# {safe_title}\n", 1)
        _atomic(self.dir / name, text)
        return f"{DIR}/{name}"

    def set_status(self, rel: str, status: str) -> None:
        if status not in STATUSES:
            raise ValueError("unknown status")
        p = self._path(rel)
        if not p.is_file():
            raise ValueError("not found")
        text = p.read_text(encoding="utf-8")
        m = FRONT.match(text)
        if not m:
            raise ValueError("the idea file has no front matter")
        head = m.group(1)
        head = (re.sub(r"^status:.*$", f"status: {status}", head, count=1, flags=re.M)
                if re.search(r"^status:", head, re.M) else head + f"\nstatus: {status}")
        head = (re.sub(r"^updated:.*$", f"updated: {_today()}", head, count=1, flags=re.M)
                if re.search(r"^updated:", head, re.M) else head + f"\nupdated: {_today()}")
        _atomic(p, f"---\n{head}\n---\n" + text[m.end():])

    def save(self, rel: str, text: str, expect: str) -> None:
        """Whole-file save from the editor; refuses if the file changed since it was opened."""
        p = self._path(rel)
        current = p.read_text(encoding="utf-8") if p.is_file() else ""
        if current != expect and current.rstrip() + "\n" != expect:
            raise IdeaConflict("the idea changed since you opened it — reload and try again")
        if not text.strip():
            raise ValueError("the idea is empty")
        if not FRONT.match(text):
            raise ValueError("keep the front matter (--- ... ---) at the top")
        _atomic(p, text.rstrip() + "\n")
