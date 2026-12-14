"""
Shared data model for Awesome Blender: load the YAML source of truth in `data/`,
dump it in canonical form, and render README.md / docs/README.zh.md from it.

Layout:
    data/sections/_index.yaml              ordered list of section ids
    data/sections/<section>/_section.yaml  section heading, intro and category order
    data/sections/<section>/<category>.yaml category heading, intro and entries
    scripts/templates/README.<lang>.md             static header/footer with {{NAV}}, {{TOC}}, {{RECENT}}, {{BODY}}
"""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path
from typing import Any

import yaml

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
SECTIONS_DIR = DATA_DIR / "sections"
I18N_DIR = DATA_DIR / "i18n"
TEMPLATES_DIR = ROOT_DIR / "scripts" / "templates"

LANGS = ("en", "zh", "ru", "ja", "es", "fr", "tr")
README_PATHS = {
    "en": ROOT_DIR / "README.md",
    "zh": ROOT_DIR / "docs" / "README.zh.md",
    "ru": ROOT_DIR / "docs" / "README.ru.md",
    "ja": ROOT_DIR / "docs" / "README.ja.md",
    "es": ROOT_DIR / "docs" / "README.es.md",
    "fr": ROOT_DIR / "docs" / "README.fr.md",
    "tr": ROOT_DIR / "docs" / "README.tr.md",
}

MEDIA_SYMBOLS = {"video": "▷", "playlist": "☰", "channel": "☷", "doc": "🧾", "course": "📦"}
LICENSES = ("gpl", "mit", "zero", "cc", "by", "nc")

BACK_TO_TOP = {
    "en": '<p align="right"><sub><a href="#table">↑ Back to top</a></sub></p>',
    "zh": '<p align="right"><sub><a href="#table">↑ 返回顶部</a></sub></p>',
    "ru": '<p align="right"><sub><a href="#table">↑ Наверх</a></sub></p>',
    "ja": '<p align="right"><sub><a href="#table">↑ トップへ戻る</a></sub></p>',
    "es": '<p align="right"><sub><a href="#table">↑ Volver arriba</a></sub></p>',
    "fr": '<p align="right"><sub><a href="#table">↑ Haut de page</a></sub></p>',
    "tr": '<p align="right"><sub><a href="#table">↑ Yukarı çık</a></sub></p>',
}
RECENT_START = "<!-- RECENT:START -->"
RECENT_END = "<!-- RECENT:END -->"

# Default punctuation per language. Entries may override with `fmt`.
DEFAULTS = {
    "en": {"sep": " : ", "group_sep": ":", "gap": " ", "also": " & ", "end": ".", "list_sep": ", "},
    "zh": {"sep": "：", "group_sep": "：", "gap": "", "also": " 与 ", "end": "。", "list_sep": ", "},
    "ru": {"sep": " : ", "group_sep": ":", "gap": " ", "also": " и ", "end": ".", "list_sep": ", "},
    "ja": {"sep": "：", "group_sep": "：", "gap": " ", "also": "・", "end": "。", "list_sep": "、"},
    "es": {"sep": " : ", "group_sep": ":", "gap": " ", "also": " y ", "end": ".", "list_sep": ", "},
    "fr": {"sep": " : ", "group_sep": " :", "gap": " ", "also": " et ", "end": ".", "list_sep": ", "},
    "tr": {"sep": " : ", "group_sep": ":", "gap": " ", "also": " ve ", "end": ".", "list_sep": ", "},
}


# --------------------------------------------------------------------------- YAML I/O


class _Dumper(yaml.SafeDumper):
    pass


def _str_representer(dumper: yaml.SafeDumper, value: str) -> Any:
    if "\n" in value:
        return dumper.represent_scalar("tag:yaml.org,2002:str", value, style="|")
    return dumper.represent_scalar("tag:yaml.org,2002:str", value)


_Dumper.add_representer(str, _str_representer)


def dump_yaml(data: Any) -> str:
    """Canonical YAML: key order preserved, no line folding, unicode kept as-is."""
    return yaml.dump(
        data,
        Dumper=_Dumper,
        allow_unicode=True,
        sort_keys=False,
        width=100_000,
        default_flow_style=False,
        indent=2,
    )


# Canonical key order for each kind of object (unknown keys keep their relative order at the end).
SECTION_KEYS = ("id", "emoji", "title", "before", "intro", "categories")
CATEGORY_KEYS = ("id", "emoji", "title", "intro", "fmt", "accounts", "entries")
GROUP_KEYS = ("id", "group", "fmt", "entries")
ENTRY_KEYS = (
    "id", "kind", "media", "title", "url", "also", "after", "paid",
    "label", "links", "description", "note",
    "repo", "market", "license", "license_url",
    "install", "blender", "tags", "engines", "agent",
    "added", "fmt",
)
I18N_TOP_KEYS = ("sections", "categories", "groups", "entries")
I18N_SECTION_KEYS = ("emoji", "title", "before", "intro")
I18N_CATEGORY_KEYS = ("emoji", "title", "intro")
I18N_ENTRY_KEYS = ("title", "also", "links", "after", "label", "description", "note")


def _ordered(obj: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    out = {k: obj[k] for k in keys if k in obj}
    out.update({k: v for k, v in obj.items() if k not in out})
    return out


def canonical_nodes(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for node in nodes or []:
        if "group" in node:
            node = _ordered(node, GROUP_KEYS)
            node["entries"] = canonical_nodes(node.get("entries", []))
            out.append(node)
        else:
            out.append(_ordered(node, ENTRY_KEYS))
    return out


def canonical_category(cat: dict[str, Any]) -> dict[str, Any]:
    cat = _ordered(cat, CATEGORY_KEYS)
    if "entries" in cat:
        cat["entries"] = canonical_nodes(cat["entries"])
    return cat


def canonical_section(sec: dict[str, Any]) -> dict[str, Any]:
    return _ordered(sec, SECTION_KEYS)


def canonical_i18n(data: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for top in I18N_TOP_KEYS:
        if top not in data or not data[top]:
            continue
        block = data[top]
        if top == "sections":
            out[top] = {k: _ordered(v, I18N_SECTION_KEYS) for k, v in block.items()}
        elif top == "categories":
            out[top] = {k: _ordered(v, I18N_CATEGORY_KEYS) for k, v in block.items()}
        elif top == "entries":
            out[top] = {k: _ordered(v, I18N_ENTRY_KEYS) for k, v in block.items()}
        else:
            out[top] = dict(block)
    return out


def load_yaml(path: Path) -> Any:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def i18n_path(lang: str) -> Path:
    return I18N_DIR / f"{lang}.yaml"


def load_i18n(lang: str) -> dict[str, Any]:
    path = i18n_path(lang)
    if not path.exists():
        return {}
    return load_yaml(path) or {}


def _overlay_field(obj: dict[str, Any], field: str, lang: str, translated: str) -> None:
    cur = obj.get(field)
    if isinstance(cur, dict):
        cur[lang] = translated
    else:
        obj[field] = {"en": cur if cur is not None else "", lang: translated}


def _apply_i18n(sections: list[dict[str, Any]], lang: str, tr: dict[str, Any]) -> None:
    sec_map = tr.get("sections") or {}
    cat_map = tr.get("categories") or {}
    grp_map = tr.get("groups") or {}
    ent_map = tr.get("entries") or {}

    for sec in sections:
        if sec["id"] in sec_map:
            for field, val in sec_map[sec["id"]].items():
                _overlay_field(sec, field, lang, val)
        for cat in sec["categories"]:
            cat_key = f"{sec['id']}/{cat['id']}"
            if cat_key in cat_map:
                for field, val in cat_map[cat_key].items():
                    _overlay_field(cat, field, lang, val)

            def apply_nodes(nodes: list[dict[str, Any]] | None) -> None:
                for node in nodes or []:
                    if "group" in node:
                        g_key = f"{cat_key}/{node['id']}"
                        if g_key in grp_map:
                            _overlay_field(node, "group", lang, grp_map[g_key])
                        apply_nodes(node.get("entries"))
                    else:
                        etr = ent_map.get(node["id"])
                        if not etr:
                            continue
                        if "title" in etr:
                            _overlay_field(node, "title", lang, etr["title"])
                        for list_field in ("also", "links"):
                            if list_field in etr and list_field in node:
                                for item, t_val in zip(node[list_field], etr[list_field]):
                                    _overlay_field(item, "title", lang, t_val)
                        for field in ("after", "label", "description", "note"):
                            if field in etr:
                                _overlay_field(node, field, lang, etr[field])

            apply_nodes(cat.get("entries"))


def load_data() -> list[dict[str, Any]]:
    """Return sections with their categories loaded and i18n overlays applied, in README order."""
    order = load_yaml(SECTIONS_DIR / "_index.yaml")["sections"]
    sections = []
    for sec_id in order:
        sec_dir = SECTIONS_DIR / sec_id
        sec = load_yaml(sec_dir / "_section.yaml")
        sec["categories"] = [load_yaml(sec_dir / f"{cat_id}.yaml") for cat_id in sec["categories"]]
        sections.append(sec)
    for lang in LANGS:
        if lang != "en":
            _apply_i18n(sections, lang, load_i18n(lang))
    return sections


def iter_entries(nodes: list[dict[str, Any]]):
    """Yield every entry in a category's `entries`, descending into groups."""
    for node in nodes or []:
        if "group" in node:
            yield from iter_entries(node.get("entries", []))
        else:
            yield node


# --------------------------------------------------------------------------- anchors


def github_anchor(heading: str) -> str:
    """GitHub heading anchor (github-slugger rules), with U+FE0F percent-encoded as in the README."""
    out = []
    for ch in heading.lower():
        cat = unicodedata.category(ch)
        if ord(ch) > 0xFFFF:  # emoji and other astral symbols (e.g. 𝕏) are dropped
            continue
        if ch in (" ", "-") or cat[0] in ("L", "N", "M") or cat == "Pc":
            out.append(ch)
    slug = "".join(out).replace(" ", "-")
    return slug.replace("️", "%ef%b8%8f")


class AnchorRegistry:
    """Tracks duplicate headings the way GitHub does (`-1`, `-2` suffixes)."""

    def __init__(self) -> None:
        self.seen: dict[str, int] = {}

    def anchor(self, heading: str) -> str:
        base = github_anchor(heading)
        n = self.seen.get(base, 0)
        self.seen[base] = n + 1
        return base if n == 0 else f"{base}-{n}"


# --------------------------------------------------------------------------- entry rendering


def _t(value: Any, lang: str) -> str:
    """Pick a localized value: plain strings are shared by both languages."""
    if value is None:
        return ""
    if isinstance(value, dict):
        return value.get(lang, value.get("en", ""))
    return value


def _fmt(entry: dict[str, Any], key: str, lang: str) -> str:
    fmt = entry.get("fmt") or {}
    val = fmt.get(key)
    if isinstance(val, dict) and lang in val:
        return val[lang]
    if isinstance(val, str):
        return val
    return DEFAULTS[lang][key]


def _link(title: str, url: str) -> str:
    return f"[{title}]({url})"


def _badges(entry: dict[str, Any]) -> list[str]:
    out = []
    if entry.get("repo"):
        out.append(f"[![][repo]]({entry['repo']})")
    if entry.get("market"):
        out.append(f"[![market]]({entry['market']})")
    lic = entry.get("license")
    if lic:
        lic_url = entry.get("license_url")
        out.append(f"[![][{lic}]]({lic_url})" if lic_url else f"![][{lic}]")
    return out


def _title(item: dict[str, Any], lang: str) -> str:
    return _t(item.get("title"), lang)


def render_entry(entry: dict[str, Any], lang: str, indent: str = "") -> str:
    """Render one list entry as a README bullet line."""
    if "note" in entry:
        # Free-text bullet (no primary link), rendered verbatim.
        return f"{indent}- {_t(entry['note'], lang)}"

    media = MEDIA_SYMBOLS[entry["media"]] if entry.get("media") else ""
    kind = entry.get("kind", "item")

    if kind == "collection":
        links = _fmt(entry, "list_sep", lang).join(_link(_title(l, lang), l["url"]) for l in entry["links"])
        end = _fmt(entry, "end", lang)
        label = _t(entry.get("label"), lang)
        body = f"{label}{_fmt(entry, 'sep', lang)}{links}{end}" if label else f"{links}{end}"
        line = f"- {media}{body}"
    else:
        title = _title(entry, lang)
        if entry.get("media") and not (entry.get("fmt") or {}).get("no_period"):
            title += "。" if lang in ("zh", "ja") else "."
        head = _link(title, entry["url"])
        for extra in entry.get("also", []):
            head += _fmt(entry, "also", lang) + _link(_title(extra, lang), extra["url"])
        if entry.get("after"):
            head += _t(entry["after"], lang)
        if entry.get("paid"):
            head += " 💰"
        desc = _t(entry.get("description"), lang)
        line = f"- {media}{head}"
        if desc:
            line += _fmt(entry, "sep", lang) + desc

    badges = _badges(entry)
    if badges:
        line += _fmt(entry, "gap", lang) + " ".join(badges)
    return indent + line


def render_nodes(
    nodes: list[dict[str, Any]],
    lang: str,
    depth: int = 0,
    out: list[str] | None = None,
    positions: dict[tuple, int] | None = None,
    cat_key: str = "",
) -> list[str]:
    """Render entries/groups as bullet lines. `positions` receives each node's index in `out`."""
    indent = "    " * depth
    lines: list[str] = [] if out is None else out
    for node in nodes or []:
        if "group" in node:
            sep = (node.get("fmt") or {}).get("group_sep", DEFAULTS[lang]["group_sep"])
            if isinstance(sep, dict):
                sep = sep.get(lang, DEFAULTS[lang]["group_sep"])
            if positions is not None:
                positions[("group", cat_key, node["id"])] = len(lines)
            lines.append(f"{indent}- {_t(node['group'], lang)}{sep}")
            render_nodes(node.get("entries", []), lang, depth + 1, lines, positions, cat_key)
        else:
            if positions is not None:
                positions[("entry", node["id"])] = len(lines)
            lines.append(render_entry(node, lang, indent))
    return lines


# --------------------------------------------------------------------------- document rendering


def _heading(obj: dict[str, Any], lang: str) -> str:
    title = _t(obj["title"], lang)
    emoji = _t(obj.get("emoji"), lang)
    return f"{emoji} {title}" if emoji else title


def render_body(
    sections: list[dict[str, Any]],
    lang: str,
    anchors: AnchorRegistry,
    positions: dict[tuple, int] | None = None,
) -> tuple[str, list]:
    """Render the content region and collect TOC data (heading text, anchor, children).

    If `positions` is given, it receives the 0-based body line index of every section,
    category, intro block, group, entry and account (keyed by kind and id)."""
    out: list[str] = []
    pos = positions if positions is not None else {}
    toc = []
    for sec in sections:
        out += ["---", ""]
        if sec.get("before"):
            out += [_t(sec["before"], lang), ""]
        sec_heading = _heading(sec, lang)
        sec_toc = (sec_heading, anchors.anchor(sec_heading), [])
        pos[("section", sec["id"])] = len(out)
        out += [f"## {sec_heading}", ""]
        if sec.get("intro"):
            pos[("intro", sec["id"])] = len(out)
            out += [_t(sec["intro"], lang), ""]
        for cat in sec["categories"]:
            cat_heading = _heading(cat, lang)
            cat_anchor = anchors.anchor(cat_heading)
            override = (cat.get("fmt") or {}).get("toc_anchor")
            if isinstance(override, dict) and lang in override:
                cat_anchor = override[lang]
            sec_toc[2].append((cat_heading, cat_anchor))
            cat_key = f"{sec['id']}/{cat['id']}"
            pos[("category", cat_key)] = len(out)
            out += [f"### {cat_heading}", ""]
            if cat.get("intro"):
                pos[("intro", cat_key)] = len(out)
                out += [_t(cat["intro"], lang), ""]
            if cat.get("accounts"):
                accounts = cat["accounts"]
                for i, acc in enumerate(accounts):
                    pos[("account", acc["id"])] = len(out)
                    out.append(_link(acc["title"], acc["url"]) + ("," if i < len(accounts) - 1 else ""))
                out.append("")
            if cat.get("entries"):
                render_nodes(cat["entries"], lang, 0, out, positions, cat_key)
                out.append("")
            out += [BACK_TO_TOP[lang], ""]
        toc.append(sec_toc)
    out += ["---", ""]
    if positions is not None:
        # `out` items may span several lines (intro blocks); convert item index -> line index.
        line_of, line = [], 0
        for item in out:
            line_of.append(line)
            line += item.count("\n") + 1
        for key, idx in positions.items():
            positions[key] = line_of[idx]
    return "\n".join(out) + "\n", toc


def render_nav(toc: list, lang: str) -> str:
    links = [f'<a href="#{anchor}">{heading}</a>' for heading, anchor, _ in toc]
    return "    <p>" + " &nbsp;·&nbsp; ".join(links) + "</p>"


def render_toc(toc: list) -> str:
    lines = []
    for heading, anchor, cats in toc:
        lines.append(f'    <li><a href="#{anchor}">{heading}</a>')
        lines.append("        <ul>")
        for cat_heading, cat_anchor in cats:
            lines.append(f'            <li><a href="#{cat_anchor}">{cat_heading}</a></li>')
        lines.append("        </ul>")
        lines.append("    </li>")
    return "\n".join(lines)


def extract_recent_block(text: str) -> str:
    """Carry over the RECENT block on disk; scripts/build.py regenerates it from the catalog."""
    start = text.find(RECENT_START)
    end = text.find(RECENT_END)
    if start == -1 or end == -1:
        return f"{RECENT_START}\n{RECENT_END}"
    return text[start : end + len(RECENT_END)]


def render_readme(
    sections: list[dict[str, Any]],
    lang: str,
    current_text: str = "",
    line_numbers: dict[tuple, int] | None = None,
) -> str:
    """Render a README. If `line_numbers` is given, it receives the 1-based README line of
    every section, category, intro block, group, entry and account (see `render_body`)."""
    template = (TEMPLATES_DIR / f"README.{lang}.md").read_text(encoding="utf-8")
    anchors = AnchorRegistry()
    # Headings that precede the body in the document (the RECENT block heading) register first.
    for pre in re.findall(r"^#{1,6} (.+)$", template.split("{{BODY}}")[0], flags=re.M):
        anchors.anchor(pre)
    recent = extract_recent_block(current_text)
    for pre in re.findall(r"^#{1,6} (.+)$", recent, flags=re.M):
        anchors.anchor(pre)
    positions: dict[tuple, int] = {}
    body, toc = render_body(sections, lang, anchors, positions)
    head, _, tail = template.partition("{{BODY}}")
    head = head.replace("{{NAV}}", render_nav(toc, lang)).replace("{{TOC}}", render_toc(toc)).replace("{{RECENT}}", recent)
    tail = tail.replace("{{NAV}}", render_nav(toc, lang)).replace("{{TOC}}", render_toc(toc)).replace("{{RECENT}}", recent)
    if line_numbers is not None:
        offset = head.count("\n")
        line_numbers.update({key: offset + idx + 1 for key, idx in positions.items()})
    return head + body + tail
