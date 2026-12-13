#!/usr/bin/env python3
"""
One-time (re-runnable) migration: README.md + README_ZH.md  ->  data/**/*.yaml + templates/.

The two READMEs are line-aligned, so they are walked in parallel. Every bullet is parsed
into structured fields and immediately re-rendered with `readme_model.render_entry`; any
punctuation that differs from the language defaults is recorded under `fmt` so the
round-trip stays byte-identical. Entries that still cannot be reproduced fall back to `raw`
(the script reports how many).

Stable ids come from the current catalog (`L<line>-<slug>` minus the line prefix) and
`added` dates from web/src/data/added_dates.json.

This rewrites data/sections/ from the READMEs, so only run it while README.md is still the
source of truth (i.e. to pick up README-only changes from master before the YAML switch lands).
Existing templates/ are kept unless --rewrite-templates is given.

Usage:
    python3 scripts/migrate_from_readme.py                      # write data/sections/
    python3 scripts/migrate_from_readme.py --rewrite-templates  # also regenerate templates/
    python3 scripts/migrate_from_readme.py --dry-run            # only report
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import readme_model as rm  # noqa: E402

CATALOG_JSON = rm.ROOT_DIR / "web" / "src" / "data" / "catalog.json"
ADDED_JSON = rm.ROOT_DIR / "web" / "src" / "data" / "added_dates.json"

SYMBOL_MEDIA = {v: k for k, v in rm.MEDIA_SYMBOLS.items()}
LINK_RE = re.compile(r"\[((?:[^\[\]]|\[[^\[\]]*\])*)\]\(([^)\s]+)\)")
BADGE_RE = re.compile(
    r"(\[!\[\]\[repo\]\]\([^)\s]+\)|\[!\[market\]\]\([^)\s]+\)|\[!\[\]\[\w+\]\]\([^)\s]+\)|!\[\]\[\w+\])"
)
TRAILING_BADGES_RE = re.compile(r"((?:\s*" + BADGE_RE.pattern + r")+)$")
SEPS = (" : ", " ：", "：", ": ", " :")


def strip_id(entry_id: str) -> str:
    return re.sub(r"^L\d+-", "", entry_id)


# --------------------------------------------------------------------------- line parsing


def parse_badges(text: str) -> tuple[str, dict[str, Any], str | None]:
    """Split trailing badges off a line body. Returns (rest, fields, gap)."""
    m = TRAILING_BADGES_RE.search(text)
    if not m:
        return text, {}, None
    tail = m.group(1)
    gap = tail[: len(tail) - len(tail.lstrip())]
    fields: dict[str, Any] = {}
    for tok in BADGE_RE.findall(tail):
        if "[repo]" in tok:
            fields["repo"] = re.search(r"\((\S+)\)$", tok).group(1)
        elif "[market]" in tok:
            fields["market"] = re.search(r"\((\S+)\)$", tok).group(1)
        else:
            code = re.search(r"\]\[(\w+)\]", tok).group(1)
            fields["license"] = code
            if tok.startswith("[!"):
                fields["license_url"] = re.search(r"\((\S+)\)$", tok).group(1)
    return text[: m.start()], fields, gap


def parse_links_list(text: str) -> tuple[list[tuple[str, str]], str, str | None] | None:
    """Parse `[a](u), [b](v)<end>` -> ([(a,u),(b,v)], end, list_sep)."""
    links = []
    pos = 0
    list_sep = None
    while True:
        m = LINK_RE.match(text, pos)
        if not m:
            return None
        links.append((m.group(1), m.group(2)))
        pos = m.end()
        for sep in (", ", "、"):
            if text.startswith(sep, pos) and LINK_RE.match(text, pos + len(sep)):
                list_sep = list_sep or sep
                pos += len(sep)
                break
        else:
            return links, text[pos:], list_sep


def parse_line(body: str) -> dict[str, Any]:
    """Parse one bullet body (text after `- `) of a single language."""
    out: dict[str, Any] = {}
    if body and body[0] in SYMBOL_MEDIA:
        out["media"] = SYMBOL_MEDIA[body[0]]
        body = body[1:]
    elif body.startswith("🧾"):
        out["media"] = "doc"
        body = body[len("🧾") :]

    rest, badges, gap = parse_badges(body)
    out.update(badges)
    out["_gap"] = gap

    m = LINK_RE.match(rest)
    if m:
        # Multiple comma-separated links without a label: a collection.
        coll = parse_links_list(rest)
        if coll and len(coll[0]) > 1 and not coll[1].startswith((" :", "：", ": ")):
            out["kind"] = "collection"
            out["links"] = coll[0]
            out["_end"] = coll[1]
            out["_list_sep"] = coll[2]
            return out
        out["title"], out["url"] = m.group(1), m.group(2)
        pos = m.end()
        also = []
        while True:
            m2 = re.compile(r"( & | 与 |&| 和 )").match(rest, pos)
            if not m2:
                break
            m3 = LINK_RE.match(rest, m2.end())
            if not m3:
                break
            also.append((m3.group(1), m3.group(2), m2.group(1)))
            pos = m3.end()
        out["also"] = also
        rest = rest[pos:]
        if rest.startswith(" 💰"):
            out["paid"] = True
            rest = rest[2:]
        for sep in SEPS:
            if rest.startswith(sep):
                out["_sep"] = sep
                out["description"] = rest[len(sep) :]
                return out
        out["_after"] = rest
        return out

    # Labelled collection: `Label : [a](u), [b](v).`
    for i in range(len(rest)):
        for sep in SEPS:
            if rest.startswith(sep, i):
                coll = parse_links_list(rest[i + len(sep) :])
                if coll:
                    out["kind"] = "collection"
                    out["label"] = rest[:i]
                    out["_sep"] = sep
                    out["links"] = coll[0]
                    out["_end"] = coll[1]
                    out["_list_sep"] = coll[2]
                    return out
    out["kind"] = "unknown"
    return out


def merge_entry(en: dict[str, Any], zh: dict[str, Any]) -> dict[str, Any] | None:
    """Combine EN and ZH parses into one YAML entry (None if they disagree structurally)."""
    if en.get("kind") != zh.get("kind") or en.get("kind") == "unknown":
        return None
    for key in ("media", "repo", "market", "license", "license_url", "paid"):
        if en.get(key) != zh.get(key):
            return None
    entry: dict[str, Any] = {}
    fmt: dict[str, Any] = {}

    def set_fmt(key: str, en_val: str | None, zh_val: str | None) -> None:
        en_val = rm.DEFAULTS["en"][key] if en_val is None else en_val
        zh_val = rm.DEFAULTS["zh"][key] if zh_val is None else zh_val
        diff = {}
        if en_val != rm.DEFAULTS["en"][key]:
            diff["en"] = en_val
        if zh_val != rm.DEFAULTS["zh"][key]:
            diff["zh"] = zh_val
        if diff:
            fmt[key] = diff

    if en.get("kind") == "collection":
        if len(en["links"]) != len(zh["links"]):
            return None
        entry["kind"] = "collection"
        if en.get("media"):
            entry["media"] = en["media"]
        if "label" in en or "label" in zh:
            if ("label" in en) != ("label" in zh):
                return None
            entry["label"] = {"en": en["label"], "zh": zh["label"]}
            set_fmt("sep", en.get("_sep"), zh.get("_sep"))
        links = []
        for (t_en, u_en), (t_zh, u_zh) in zip(en["links"], zh["links"]):
            if u_en != u_zh:
                return None
            link = {"title": t_en, "url": u_en}
            if t_zh != t_en:
                link["title_zh"] = t_zh
            links.append(link)
        entry["links"] = links
        set_fmt("end", en["_end"], zh["_end"])
        set_fmt("list_sep", en.get("_list_sep"), zh.get("_list_sep"))
    else:
        if en["url"] != zh["url"] or len(en["also"]) != len(zh["also"]):
            return None
        if en.get("media"):
            entry["media"] = en["media"]
        t_en, t_zh = en["title"], zh["title"]
        if en.get("media"):
            p_en, p_zh = t_en.endswith("."), t_zh.endswith("。")
            if p_en and p_zh:
                t_en, t_zh = t_en[:-1], t_zh[:-1]
            elif not p_en and not p_zh:
                fmt["no_period"] = True
            else:
                return None
        entry["title"] = t_en
        if t_zh != t_en:
            entry["title_zh"] = t_zh
        entry["url"] = en["url"]
        if en["also"]:
            also = []
            for (a_en, au_en, j_en), (a_zh, au_zh, j_zh) in zip(en["also"], zh["also"]):
                if au_en != au_zh:
                    return None
                item = {"title": a_en, "url": au_en}
                if a_zh != a_en:
                    item["title_zh"] = a_zh
                also.append(item)
            entry["also"] = also
            set_fmt("also", en["also"][0][2], zh["also"][0][2])
        after_en, after_zh = en.get("_after", ""), zh.get("_after", "")
        if after_en or after_zh:
            entry["after"] = after_en if after_en == after_zh else {"en": after_en, "zh": after_zh}
        if en.get("paid"):
            entry["paid"] = True
        if "description" in en or "description" in zh:
            entry["description"] = {"en": en.get("description", ""), "zh": zh.get("description", "")}
            set_fmt("sep", en.get("_sep"), zh.get("_sep"))
    for key in ("repo", "market", "license", "license_url"):
        if en.get(key):
            entry[key] = en[key]
    if en.get("_gap") is not None or zh.get("_gap") is not None:
        set_fmt("gap", en.get("_gap"), zh.get("_gap"))
    if fmt:
        entry["fmt"] = fmt
    return entry


# --------------------------------------------------------------------------- document walk


def block_until_blank(lines: list[str], i: int) -> tuple[str, int]:
    """Collect lines from i up to (not including) the next blank line."""
    start = i
    while i < len(lines) and lines[i] != "":
        i += 1
    return "\n".join(lines[start:i]), i


def loc(en: str, zh: str) -> Any:
    return en if en == zh else {"en": en, "zh": zh}


def heading_parts(en: str, zh: str) -> tuple[str | None, Any]:
    """`🧊 Modeling` / `🧊 建模` -> ('🧊', {'en': 'Modeling', 'zh': '建模'})."""
    e_emoji, _, e_title = en.partition(" ")
    z_emoji, _, z_title = zh.partition(" ")
    if e_emoji == z_emoji and e_title and not re.match(r"[A-Za-z0-9一-鿿]", e_emoji):
        return e_emoji, loc(e_title, z_title)
    return None, loc(en, zh)


def migrate(dry_run: bool = False, rewrite_templates: bool = False) -> int:
    en_text = rm.README_PATHS["en"].read_text(encoding="utf-8")
    zh_text = rm.README_PATHS["zh"].read_text(encoding="utf-8")
    en_lines, zh_lines = en_text.split("\n"), zh_text.split("\n")
    if len(en_lines) != len(zh_lines):
        print(f"README line counts differ: {len(en_lines)} vs {len(zh_lines)}", file=sys.stderr)
        return 1

    catalog = json.loads(CATALOG_JSON.read_text(encoding="utf-8"))
    added = json.loads(ADDED_JSON.read_text(encoding="utf-8"))
    entry_ids: dict[int, str] = {}
    cat_slugs: dict[int, str] = {}
    sub_ids: dict[int, str] = {}
    for sec in catalog["sections"]:
        for cat in sec["categories"]:
            cat_slugs[cat["line"]] = cat["slug"]
            for sub in cat.get("subgroups", []):
                sub_ids[sub["line"]] = sub["id"]
            for e in cat["entries"]:
                entry_ids.setdefault(e["line"], strip_id(e["id"]))

    # Content region: first `---` before the first `## ` heading .. the `---` before `### Symbols`.
    first_h2 = next(i for i, l in enumerate(en_lines) if l.startswith("## "))
    body_start = max(i for i in range(first_h2) if en_lines[i] == "---")
    symbols = next(i for i, l in enumerate(en_lines) if l.startswith("### Symbols"))
    body_end = max(i for i in range(symbols) if en_lines[i] == "---") + 2  # include `---` and blank

    sections: list[dict[str, Any]] = []
    raw_count = 0
    fmt_count = 0
    used_ids: set[str] = set()

    def unique(eid: str) -> str:
        base, n = eid, 2
        while eid in used_ids:
            eid = f"{base}-{n}"
            n += 1
        used_ids.add(eid)
        return eid

    i = body_start
    sec: dict[str, Any] | None = None
    cat: dict[str, Any] | None = None
    pending_before: tuple[str, str] | None = None
    while i < body_end - 2:
        en, zh = en_lines[i], zh_lines[i]
        if en == "" or en == "---" or en == rm.BACK_TO_TOP["en"]:
            i += 1
            continue
        if en.startswith("<!--"):
            j = i
            while "-->" not in en_lines[j]:
                j += 1
            pending_before = ("\n".join(en_lines[i : j + 1]), "\n".join(zh_lines[i : j + 1]))
            i = j + 1
            continue
        if en.startswith("## "):
            emoji, title = heading_parts(en[3:], zh[3:])
            sec_id = next(s["id"] for s in catalog["sections"] if s["line"] == i + 1)
            sec = {"id": sec_id, "emoji": emoji, "title": title, "categories": []}
            if emoji is None:
                del sec["emoji"]
            if pending_before:
                sec["before"] = loc(*pending_before)
                pending_before = None
            sections.append(sec)
            cat = None
            i += 1
            continue
        if en.startswith("### "):
            emoji, title = heading_parts(en[4:], zh[4:])
            cat = {"id": cat_slugs[i + 1], "emoji": emoji, "title": title}
            if emoji is None:
                del cat["emoji"]
            sec["categories"].append(cat)
            i += 1
            continue
        if not en.lstrip().startswith("- ") and not en.startswith("[@"):
            block_en, j = block_until_blank(en_lines, i)
            block_zh, _ = block_until_blank(zh_lines, i)
            target = cat if cat is not None else sec
            target["intro"] = loc(block_en, block_zh)
            i = j
            continue
        if en.startswith("[@"):
            accounts = []
            while en_lines[i].startswith("[@"):
                m = LINK_RE.match(en_lines[i])
                accounts.append({"id": unique(entry_ids.get(i + 1, m.group(1))), "title": m.group(1), "url": m.group(2)})
                i += 1
            cat["accounts"] = accounts
            continue

        # Bullet list block (possibly nested groups).
        nodes: list[dict[str, Any]] = []
        group: dict[str, Any] | None = None
        while i < len(en_lines) and en_lines[i].lstrip().startswith("- "):
            en, zh = en_lines[i], zh_lines[i]
            depth = (len(en) - len(en.lstrip())) // 4
            body_en, body_zh = en.lstrip()[2:], zh.lstrip()[2:]
            is_group = (
                depth == 0
                and not LINK_RE.search(body_en)
                and body_en.endswith(":")
                and i + 1 < len(en_lines)
                and en_lines[i + 1].startswith("    - ")
            )
            if is_group:
                g_en, g_zh = body_en[:-1], body_zh
                sep_zh = "：" if g_zh.endswith("：") else ":"
                g_zh = g_zh[: -len(sep_zh)]
                group = {"id": sub_ids.get(i + 1), "group": loc(g_en, g_zh), "entries": []}
                if sep_zh != rm.DEFAULTS["zh"]["group_sep"]:
                    group["fmt"] = {"group_sep": {"zh": sep_zh}}
                nodes.append(group)
                i += 1
                continue
            p_en, p_zh = parse_line(body_en), parse_line(body_zh)
            entry = merge_entry(p_en, p_zh)
            eid = unique(entry_ids.get(i + 1) or f"line-{i + 1}")
            indent = "    " * depth
            if entry is not None:
                entry = {"id": eid, **entry}
                ok = all(rm.render_entry(entry, lang, indent) == line for lang, line in (("en", en), ("zh", zh)))
            else:
                ok = False
            if not ok:
                entry = {"id": eid, "note": loc(body_en, body_zh)}
                raw_count += 1
                print(f"  note L{i + 1}: {en.strip()[:110]}", file=sys.stderr)
            elif "fmt" in entry:
                fmt_count += 1
            url = entry.get("url")
            if url and url in added:
                entry["added"] = added[url]
            (group["entries"] if depth == 1 and group is not None else nodes).append(entry)
            if depth == 0:
                group = None
            i += 1
        cat["entries"] = nodes

    print(f"sections={len(sections)} categories={sum(len(s['categories']) for s in sections)} "
          f"entries={len(used_ids)} fmt-overrides={fmt_count} notes={raw_count}")

    # Templates: everything outside the content region, with generated parts as placeholders.
    def make_template(lines: list[str]) -> str:
        text = "\n".join(lines[:body_start]) + "\n{{BODY}}" + "\n".join(lines[body_end:])
        nav = next(l for l in lines[:body_start] if l.strip().startswith("<p><a href=\"#"))
        text = text.replace(nav, "{{NAV}}", 1)
        toc_start = text.index("<ul>\n") + len("<ul>\n")
        toc_end = text.index('    <li><a href="#', text.index("</details>") - 200)
        # TOC: from first section <li> to the line before the static footer items.
        lines_t = text[toc_start:].split("\n")
        k = 0
        depth = 0
        while k < len(lines_t):
            l = lines_t[k]
            if l.startswith("    <li>") and "<ul>" not in l and l.endswith("</li>") and depth == 0:
                break
            if l.strip().startswith("<li><a") and not l.strip().endswith("</li>"):
                depth += 1
            if l.strip() == "</li>":
                depth -= 1
            k += 1
        text = text[:toc_start] + "{{TOC}}\n" + "\n".join(lines_t[k:])
        start = text.index(rm.RECENT_START)
        end = text.index(rm.RECENT_END) + len(rm.RECENT_END)
        return text[:start] + "{{RECENT}}" + text[end:]

    templates = {"en": make_template(en_lines), "zh": make_template(zh_lines)}

    if dry_run:
        return 0

    if rm.SECTIONS_DIR.exists():
        shutil.rmtree(rm.SECTIONS_DIR)
    rm.SECTIONS_DIR.mkdir(parents=True)
    (rm.SECTIONS_DIR / "_index.yaml").write_text(
        rm.dump_yaml({"sections": [s["id"] for s in sections]}), encoding="utf-8"
    )
    for sec in sections:
        sec_dir = rm.SECTIONS_DIR / sec["id"]
        sec_dir.mkdir()
        cats = sec.pop("categories")
        sec["categories"] = [c["id"] for c in cats]
        (sec_dir / "_section.yaml").write_text(rm.dump_yaml(rm.canonical_section(sec)), encoding="utf-8")
        for c in cats:
            (sec_dir / f"{c['id']}.yaml").write_text(rm.dump_yaml(rm.canonical_category(c)), encoding="utf-8")
    rm.TEMPLATES_DIR.mkdir(exist_ok=True)
    for lang, text in templates.items():
        path = rm.TEMPLATES_DIR / f"README.{lang}.md"
        if rewrite_templates or not path.exists():
            path.write_text(text, encoding="utf-8")
    pin_toc_anchors({"en": en_text, "zh": zh_text})
    return 0


CAT_TOC_RE = re.compile(r'^ {12}<li><a href="#([^"]+)">(.*)</a></li>$', re.M)


def pin_toc_anchors(originals: dict[str, str]) -> None:
    """Keep hand-written TOC anchors that differ from the computed GitHub slug (e.g. percent-encoded)."""
    sections = rm.load_data()
    cats = [(sec["id"], cat) for sec in sections for cat in sec["categories"]]
    for lang, original in originals.items():
        want = CAT_TOC_RE.findall(original)
        have = CAT_TOC_RE.findall(rm.render_readme(sections, lang, original))
        for (sec_id, cat), (w_anchor, _), (h_anchor, _) in zip(cats, want, have):
            if w_anchor != h_anchor:
                cat.setdefault("fmt", {}).setdefault("toc_anchor", {})[lang] = w_anchor
    for sec_id, cat in cats:
        if "fmt" in cat:
            path = rm.SECTIONS_DIR / sec_id / f"{cat['id']}.yaml"
            data = rm.load_yaml(path)
            data["fmt"] = cat["fmt"]
            path.write_text(rm.dump_yaml(rm.canonical_category(data)), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--rewrite-templates", action="store_true")
    args = parser.parse_args()
    return migrate(args.dry_run, args.rewrite_templates)


if __name__ == "__main__":
    sys.exit(main())
