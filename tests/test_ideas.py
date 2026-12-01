import pytest

from backend.ideas import IdeaConflict, Ideas, front_matter

IDEA = """---
id: I-X
title: "Purpose lens: AR"
status: seed            # seed → exploring
created: 2026-12-01
updated: 2026-12-01
tags: [AR, agent]
---

# Purpose lens

## One line
Give the agent a lens defined by the task.

## Next
- [ ] read StateScribe
- [x] done thing
"""


def test_list_parses_front_matter_and_insights(tmp_path):
    d = tmp_path / "ideas"
    d.mkdir()
    (d / "2026-12-01_lens.md").write_text(IDEA)
    (d / "notes.md").write_text("not an idea")
    (d / "README.md").write_text("# Ideas\n\n## Commonalities & direction\n<!-- hi -->\n- shared theme\n\n## Other\nx\n")
    out = Ideas(tmp_path).list()
    assert [i["path"] for i in out["ideas"]] == ["ideas/2026-12-01_lens.md"]
    i = out["ideas"][0]
    assert i["title"] == "Purpose lens: AR" and i["status"] == "seed" and i["updated"] == "2026-12-01"
    assert i["tags"] == ["AR", "agent"] and i["open_next"] == 1 and i["kind"] == "research"
    assert i["summary"] == "Give the agent a lens defined by the task."
    assert out["insights"] == "- shared theme" and out["readme"] == "ideas/README.md"


def test_list_without_folder(tmp_path):
    assert Ideas(tmp_path).list() == {"ideas": [], "statuses": ["seed", "exploring", "scoped", "project", "parked"],
                                      "insights": "", "readme": None, "inbox": [], "backbone": "", "first_step": "", "groups": []}


def test_groups_file(tmp_path):
    d = tmp_path / "ideas"
    d.mkdir()
    (d / "groups.yaml").write_text("backbone: One line.\ngroups:\n  - {name: Bounds, note: n, main: true}\n  - {name: Later}\n  - bad\n")
    (d / "2026-12-01_a.md").write_text("---\nid: I-A\ntitle: A\ngroup: Bounds\n---\n# A\n")
    out = Ideas(tmp_path).list()
    assert out["backbone"] == "One line." and out["ideas"][0]["group"] == "Bounds"
    assert out["groups"] == [{"name": "Bounds", "note": "n", "main": True}, {"name": "Later", "note": "", "main": False}]


def test_create_status_and_save(tmp_path):
    ideas = Ideas(tmp_path)
    rel = ideas.create("AR agent: lens", "one line")
    assert rel.startswith("ideas/") and rel.endswith("_ar-agent-lens.md")
    assert ideas.create("AR agent: lens") != rel  # no overwrite
    fm = front_matter((tmp_path / rel).read_text())
    assert fm["title"] == "AR agent: lens" and fm["status"] == "seed"
    ideas.set_status(rel, "exploring")
    text = (tmp_path / rel).read_text()
    assert front_matter(text)["status"] == "exploring"
    with pytest.raises(ValueError):
        ideas.set_status(rel, "nope")
    with pytest.raises(IdeaConflict):
        ideas.save(rel, text + "more", "stale")
    ideas.save(rel, text + "more\n", text)
    assert (tmp_path / rel).read_text().endswith("more\n")
    with pytest.raises(ValueError):
        ideas.save(rel, "no front matter", (tmp_path / rel).read_text())


def test_title_without_ascii_gets_fallback_slug(tmp_path):
    rel = Ideas(tmp_path).create("!!! ???")
    assert rel.endswith("_idea.md") and front_matter((tmp_path / rel).read_text())["title"] == "!!! ???"


@pytest.mark.parametrize("bad", ["../x.md", "ideas/README.md", "ideas/../../etc.md", "Alpha/a.md"])
def test_rejects_other_paths(tmp_path, bad):
    with pytest.raises(ValueError):
        Ideas(tmp_path).set_status(bad, "seed")


def test_inbox_append_and_list(tmp_path):
    ideas = Ideas(tmp_path)
    ideas.add_inbox("first thought")
    ideas.add_inbox("second\n### not a header")
    notes = ideas.list()["inbox"]
    assert [n["text"] for n in notes] == ["first thought", "second\n\\### not a header"]
    with pytest.raises(ValueError):
        ideas.add_inbox("   ")
