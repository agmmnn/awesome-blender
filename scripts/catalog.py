"""
Build the web catalog (sections → categories → entries) straight from data/.

The shape matches web/src/data/schema.ts. `line` is the entry's line in the generated
README.md (the web app sorts by it); `id` is the stable id from data/.
"""

from __future__ import annotations

import re
from collections import Counter
from typing import Any

import readme_model as rm

URL_RE = re.compile(r"https?://[^\s\)\]>\"']+")
MD_LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^\)]+)\)")
HTML_BADGE_RE = re.compile(r'<a\s+href="(https?://[^"]+)"[^>]*>.*?<img\s+alt="([^"]+)"', re.I)
GH_REPO_RE = re.compile(r"https?://github\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+?)(?:[/?#]|$)")
EXT_ID_RE = re.compile(r"https?://extensions\.blender\.org/(?:add-ons|themes)/([A-Za-z0-9_.-]+?)(?:[/?#]|$)")

INLINE_REPO_RE = re.compile(r"\s*\[!\[\]\[repo\]\]\((https?://[^)\s]+)\)")

LINK_TYPES = {
    "docs": ("docs", "doc", "manual", "documentation", "wiki"),
    "website": ("website", "site", "homepage"),
    "thread": ("thread", "post", "forum", "blenderartists"),
    "info": ("video", "youtube", "demo", "more info", "info"),
}


def slugify(text: str) -> str:
    """URL-safe slug from an English title."""
    cleaned = re.sub(r"\[([^\]]+)\]\([^\)]+\)", r"\1", text)
    cleaned = re.sub(r"[^\w\s/-]", "", cleaned, flags=re.ASCII)
    cleaned = cleaned.strip().lower()
    cleaned = re.sub(r"[\s/_-]+", "-", cleaned).strip("-")
    return cleaned or "item"


def strip_markdown_to_text(md: str) -> str:
    """Inline Markdown → plain text for search and previews."""
    s = md
    s = re.sub(r"\[!\[\]\[\w+\]\]\([^\)]+\)", "", s)
    s = re.sub(r"\[!\[\w+\]\]\([^\)]+\)", "", s)
    s = re.sub(r"!\[\]\[\w+\]", "", s)
    s = re.sub(r"\[\[([^\]]+)\]\]\([^\)]+\)", r"(\1)", s)
    s = re.sub(r"\[([^\]]+)\]\([^\)]+\)", r"\1", s)
    s = re.sub(r"(\*\*|__|\*|_|\`)", "", s)
    s = s.replace(r"\_", "_")
    return re.sub(r"\s+", " ", s).strip()


def classify_platforms(urls: list[str], open_source_hint: bool) -> tuple[list[str], str | None, str | None]:
    """Platform tags, primary GitHub `owner/repo` and Blender Extension id from an entry's URLs."""
    platforms: list[str] = []
    gh_repo: str | None = None
    ext_id: str | None = None

    def add(tag: str) -> None:
        if tag not in platforms:
            platforms.append(tag)

    for u in urls:
        ul = u.lower()
        if "extensions.blender.org" in ul or "projects.blender.org/extensions" in ul:
            add("extensions")
            m = EXT_ID_RE.search(u)
            if m and not ext_id:
                ext_id = m.group(1)
        if "github.com/" in ul:
            add("github")
            m = GH_REPO_RE.search(u)
            if m and not gh_repo:
                gh_repo = m.group(1)[:-4] if m.group(1).endswith(".git") else m.group(1)
        if "gitlab.com/" in ul:
            add("gitlab")
        if "bitbucket.org/" in ul:
            add("bitbucket")
        if "superhivemarket.com/" in ul:
            add("superhive")
        if "gumroad.com/" in ul:
            add("gumroad")
        if "youtube.com/" in ul or "youtu.be/" in ul:
            add("youtube")
        if "docs.blender.org/" in ul:
            add("blender-docs")
    if open_source_hint or {"github", "gitlab", "bitbucket"} & set(platforms):
        add("open-source")
    return platforms, gh_repo, ext_id


def _loc(value: Any) -> dict[str, str]:
    return {"en": rm._t(value, "en"), "zh": rm._t(value, "zh")}


def _title(item: dict[str, Any]) -> dict[str, str]:
    return {"en": item["title"], "zh": item.get("title_zh", item["title"])}


def _link_type(label: str) -> str:
    low = label.lower()
    for ltype, words in LINK_TYPES.items():
        if low in words:
            return ltype
    return "other"


def _badge_links(entry: dict[str, Any]) -> list[dict[str, Any]]:
    links = []
    if entry.get("repo"):
        links.append({"label": {"en": "Repository", "zh": "源码仓库"}, "url": entry["repo"], "type": "repo"})
    if entry.get("market"):
        links.append({"label": {"en": "Superhive", "zh": "Superhive"}, "url": entry["market"], "type": "market"})
    if entry.get("license_url"):
        code = entry["license"].upper()
        links.append(
            {"label": {"en": f"License ({code})", "zh": f"许可证 ({code})"}, "url": entry["license_url"], "type": "license"}
        )
    return links


def build_entry(entry: dict[str, Any], ctx: dict[str, Any]) -> dict[str, Any]:
    """Catalog entry for an item or collection from data/."""
    en_line = rm.render_entry(entry, "en")[2:]
    zh_line = rm.render_entry(entry, "zh")[2:]
    secondary: list[dict[str, Any]] = []
    inline_repo = None
    kind = entry.get("kind", "item")
    url = None
    desc_md = {"en": "", "zh": ""}

    if kind == "collection":
        links = entry["links"]
        for link in links:
            t = _title(link)
            secondary.append(
                {
                    "label": {"en": strip_markdown_to_text(t["en"]), "zh": strip_markdown_to_text(t["zh"])},
                    "url": link["url"],
                    "type": "collection-item",
                }
            )
        if entry.get("label"):
            label = _loc(entry["label"])
            title = {"en": strip_markdown_to_text(label["en"]).rstrip(":"), "zh": strip_markdown_to_text(label["zh"]).rstrip("：:")}
            # Description = the rendered link list after the label.
            for lang, line in (("en", en_line), ("zh", zh_line)):
                desc_md[lang] = line[len(label[lang]) + len(rm._fmt(entry, "sep", lang)) :].strip()
        else:
            sub = ctx.get("subgroup")
            titles = {lang: [strip_markdown_to_text(_title(l)[lang]) for l in links] for lang in ("en", "zh")}
            if len(links) > 3:
                title = (
                    dict(sub)
                    if sub
                    else {
                        "en": " / ".join(titles["en"][:3]) + f" (+{len(links) - 3} more)",
                        "zh": " / ".join(titles["zh"][:3]) + f" (等 {len(links)} 项)",
                    }
                )
            else:
                title = {lang: " / ".join(titles[lang]) for lang in ("en", "zh")}
            desc_md = {"en": en_line.strip(), "zh": zh_line.strip()}
    else:
        t = _title(entry)
        url = entry["url"]
        desc = entry.get("description")
        if desc:
            title = {"en": strip_markdown_to_text(t["en"]), "zh": strip_markdown_to_text(t["zh"])}
            # A repo badge written inside the description still counts as the repo link.
            m = INLINE_REPO_RE.search(desc["en"])
            if m and not entry.get("repo"):
                inline_repo = m.group(1)
            desc = {lang: INLINE_REPO_RE.sub("", desc[lang]) for lang in ("en", "zh")}
            desc_md = {"en": desc["en"].strip(), "zh": desc["zh"].strip()}
        else:
            title = {"en": strip_markdown_to_text(t["en"]).rstrip("."), "zh": strip_markdown_to_text(t["zh"]).rstrip("。.")}
        for extra in entry.get("also", []):
            et = _title(extra)
            label = {"en": strip_markdown_to_text(et["en"]), "zh": strip_markdown_to_text(et["zh"])}
            if not desc:
                label = {k: v.strip("[]") for k, v in label.items()}
            secondary.append({"label": label, "url": extra["url"], "type": "companion"})
        if desc:
            links_en = MD_LINK_RE.findall(desc["en"])
            links_zh = MD_LINK_RE.findall(desc["zh"])
            for idx, (lbl_e, u_e) in enumerate(links_en):
                lbl_z = links_zh[idx][0] if idx < len(links_zh) else lbl_e
                lbl_e, lbl_z = lbl_e.strip("[]"), lbl_z.strip("[]")
                secondary.append({"label": {"en": lbl_e, "zh": lbl_z}, "url": u_e, "type": _link_type(lbl_e)})

    if inline_repo:
        secondary.append({"label": {"en": "Repository", "zh": "源码仓库"}, "url": inline_repo, "type": "repo"})
    secondary += _badge_links(entry)
    all_urls = URL_RE.findall(en_line)
    licenses = [entry["license"]] if entry.get("license") else []
    open_source_hint = bool(entry.get("repo") or inline_repo or any(c in ("gpl", "mit") for c in licenses))
    platforms, gh_repo, ext_id = classify_platforms(all_urls, open_source_hint)
    paid = bool(entry.get("paid"))
    return {
        "id": entry["id"],
        "line": ctx["line"],
        "kind": kind,
        "sectionId": ctx["sectionId"],
        "categoryId": ctx["categoryId"],
        "subgroupId": ctx.get("subgroupId"),
        "subgroup": ctx.get("subgroup"),
        "title": title,
        "url": url,
        "description": {lang: strip_markdown_to_text(desc_md[lang]) for lang in ("en", "zh")},
        "descriptionMd": desc_md,
        "secondaryLinks": secondary,
        "allUrls": all_urls,
        "isPaid": paid,
        "isFree": not paid,
        "licenses": licenses,
        "mediaType": entry.get("media"),
        "platforms": platforms,
        "githubRepo": gh_repo,
        "blenderExtensionId": ext_id,
        **_enrichment(entry),
        "addedAt": entry.get("added") if kind == "item" else None,
    }


def _enrichment(entry: dict[str, Any]) -> dict[str, Any]:
    """Optional agent-facing fields, passed through only when present."""
    out = {}
    for key, out_key in (("install", "install"), ("blender", "blender"), ("tags", "tags"), ("engines", "engines"), ("agent", "agent")):
        if key in entry:
            out[out_key] = entry[key]
    return out


def _simple_entry(eid: str, line: int, kind: str, ctx: dict[str, Any], title: str, url: str, urls: list[str], platforms: list[str]) -> dict[str, Any]:
    return {
        "id": eid,
        "line": line,
        "kind": kind,
        "sectionId": ctx["sectionId"],
        "categoryId": ctx["categoryId"],
        "subgroupId": None,
        "subgroup": None,
        "title": {"en": title, "zh": title},
        "url": url,
        "description": {"en": "", "zh": ""},
        "descriptionMd": {"en": "", "zh": ""},
        "secondaryLinks": [],
        "allUrls": urls,
        "isPaid": False,
        "isFree": True,
        "licenses": [],
        "mediaType": None,
        "platforms": platforms,
        "githubRepo": None,
        "blenderExtensionId": None,
        "addedAt": None,
    }


def _intro_badges(intro: Any, start_line: int) -> list[tuple[int, str, str, list[str]]]:
    """`<p>` badge blocks in an intro → (line, href, alt, urls) per badge line."""
    out = []
    for offset, line in enumerate(rm._t(intro, "en").split("\n")):
        m = HTML_BADGE_RE.search(line)
        if m:
            out.append((start_line + offset, m.group(1), m.group(2), URL_RE.findall(line)))
    return out


def _intro_note(intro: Any) -> dict[str, str] | None:
    """A one-line italic (`_…_`) or quoted (`> …`) intro becomes a note."""
    note = {}
    for lang in ("en", "zh"):
        text = rm._t(intro, lang)
        if "\n" in text:
            return None
        if text.startswith("> "):
            text = text[2:]
        elif not (text.startswith("_") and text.endswith("_")):
            return None
        note[lang] = strip_markdown_to_text(text)
    return note


def build_catalog(sections: list[dict[str, Any]], lines: dict[tuple, int]) -> dict[str, Any]:
    """Catalog dict from loaded data/ sections and README line numbers (see render_readme)."""
    out_sections = []
    content_urls: list[str] = []

    for sec in sections:
        banners = []
        if sec.get("intro"):
            start = lines[("intro", sec["id"])]
            for line, href, alt, urls in _intro_badges(sec["intro"], start):
                banners.append({"line": line, "title": {"en": alt, "zh": alt}, "url": href, "allUrls": urls})
                content_urls += urls
            note = _intro_note(sec["intro"])
            if note:
                urls = URL_RE.findall(rm._t(sec["intro"], "en"))
                banners.append({"line": start, "title": note, "url": None, "allUrls": urls})
                content_urls += urls
        out_sec = {
            "id": sec["id"],
            "line": lines[("section", sec["id"])],
            "emoji": rm._t(sec.get("emoji"), "en") or None,
            "title": _loc(sec["title"]),
            "banners": banners,
            "categories": [],
        }
        for cat in sec["categories"]:
            cat_key = f"{sec['id']}/{cat['id']}"
            ctx = {"sectionId": sec["id"], "categoryId": cat_key}
            entries: list[dict[str, Any]] = []
            subgroups: list[dict[str, Any]] = []
            note = None
            if cat.get("intro"):
                start = lines[("intro", cat_key)]
                for line, href, alt, urls in _intro_badges(cat["intro"], start):
                    entries.append(_simple_entry(slugify(alt), line, "quick-link", ctx, alt, href, urls, []))
                    content_urls += urls
                note = _intro_note(cat["intro"])
            for acc in cat.get("accounts", []) or []:
                handle = acc["title"].replace(r"\_", "_")
                entries.append(
                    _simple_entry(acc["id"], lines[("account", acc["id"])], "social-handle", ctx, handle, acc["url"], [acc["url"]], [])
                )
                content_urls.append(acc["url"])
            for node in cat.get("entries", []) or []:
                if "group" in node:
                    sub_title = _loc(node["group"])
                    subgroups.append(
                        {
                            "id": node["id"],
                            "line": lines[("group", cat_key, node["id"])],
                            "title": {k: strip_markdown_to_text(v) for k, v in sub_title.items()},
                            "url": None,
                            "mediaType": None,
                        }
                    )
                    children = node.get("entries", [])
                    sub_ctx = {**ctx, "subgroupId": node["id"], "subgroup": subgroups[-1]["title"]}
                else:
                    children, sub_ctx = [node], ctx
                for entry in children:
                    if "note" in entry:
                        continue  # free-text bullets are guidance, not directory entries
                    built = build_entry(entry, {**sub_ctx, "line": lines[("entry", entry["id"])]})
                    entries.append(built)
                    content_urls += built["allUrls"]
            out_sec["categories"].append(
                {
                    "id": cat_key,
                    "slug": cat["id"],
                    "sectionId": sec["id"],
                    "line": lines[("category", cat_key)],
                    "emoji": rm._t(cat.get("emoji"), "en") or None,
                    "title": _loc(cat["title"]),
                    "url": None,
                    "note": note,
                    "subgroups": subgroups,
                    "entries": entries,
                }
            )
        out_sections.append(out_sec)

    all_entries = [e for s in out_sections for c in s["categories"] for e in c["entries"]]
    lic_counter: Counter[str] = Counter()
    plat_counter: Counter[str] = Counter()
    for e in all_entries:
        lic_counter.update(e["licenses"])
        plat_counter.update(e["platforms"])
    stats = {
        "totalSections": len(out_sections),
        "totalCategories": sum(len(s["categories"]) for s in out_sections),
        "totalSubgroups": sum(len(c["subgroups"]) for s in out_sections for c in s["categories"]),
        "totalEntries": len(all_entries),
        "entryKinds": dict(Counter(e["kind"] for e in all_entries)),
        "totalContentUrls": len(content_urls),
        "uniqueContentUrls": len(set(content_urls)),
        "paidEntries": sum(1 for e in all_entries if e["isPaid"]),
        "freeEntries": sum(1 for e in all_entries if e["isFree"]),
        "uniqueGithubRepos": len({e["githubRepo"].lower() for e in all_entries if e["githubRepo"]}),
        "uniqueBlenderExtensions": len({e["blenderExtensionId"].lower() for e in all_entries if e["blenderExtensionId"]}),
        "licenseCounts": dict(lic_counter),
        "platformCounts": dict(plat_counter),
    }
    return {"version": "1.0.0", "stats": stats, "sections": out_sections}
