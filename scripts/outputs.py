"""
Derived outputs of the catalog: web JSON, sitemap, RSS feed, RECENT.md, llms.txt bundle,
and the README "Recently Added" block. scripts/build.py calls these with the catalog that
scripts/catalog.py builds from data/.
"""

from __future__ import annotations

import html
import re
import unicodedata
from datetime import datetime, timezone
from email.utils import format_datetime
from pathlib import Path
from typing import Any

import readme_model as rm

ROOT_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT_DIR / "web"
OUTPUT_JSON = WEB_DIR / "src" / "data" / "catalog.json"
OUTPUT_LITE_JSON = WEB_DIR / "src" / "data" / "directory_lite.json"
OUTPUT_I18N_DIR = WEB_DIR / "src" / "data" / "i18n"
OUTPUT_PUBLIC_JSON = WEB_DIR / "public" / "catalog.json"
OUTPUT_SITEMAP = WEB_DIR / "public" / "sitemap.xml"
OUTPUT_FEED_XML = WEB_DIR / "public" / "feed.xml"
OUTPUT_LLMS_TXT = WEB_DIR / "public" / "llms.txt"
OUTPUT_LLMS_FULL_TXT = WEB_DIR / "public" / "llms-full.txt"
OUTPUT_LLMS_DIR = WEB_DIR / "public" / "llms"
OUTPUT_RECENT_MD = ROOT_DIR / "docs" / "RECENT.md"
RECENT_MD_LIMIT = 100
README_RECENT_LIMIT = 7
FEED_LIMIT = 50
RECENT_START_MARKER = "<!-- RECENT:START -->"
RECENT_END_MARKER = "<!-- RECENT:END -->"

DIRECTORY_SECTION_IDS = {
    "add-ons",
    "ai-mcp",
    "resources",
    "standalone",
    "tutorials",
    "social",
}
EXCLUDED_DIRECTORY_CATEGORIES = {
    "resources/art-reference",
    "resources/related-awesome-lists",
}





def build_sitemap_xml(catalog: dict[str, Any], site_url: str) -> str:
    """Generate a multilingual sitemap.xml with lastmod dates for indexable directory views."""
    base = site_url.rstrip("/")

    def add_lang_param(url: str, lang: str) -> str:
        sep = "&" if "?" in url else "?"
        return f"{url}{sep}lang={lang}"

    def max_added(items: list[dict[str, Any]]) -> str | None:
        dates = [str(e["addedAt"]) for e in items if e.get("addedAt")]
        return max(dates) if dates else None

    entries: list[tuple[str, str, str, str | None]] = []
    all_dir_items: list[dict[str, Any]] = []
    section_entries: list[tuple[str, str, str, str | None]] = []

    for sec in catalog["sections"]:
        if sec["id"] not in DIRECTORY_SECTION_IDS:
            continue
        sec_items: list[dict[str, Any]] = []
        cat_entries: list[tuple[str, str, str, str | None]] = []

        for cat in sec["categories"]:
            if cat["id"] in EXCLUDED_DIRECTORY_CATEGORIES:
                continue
            valid_items = [
                e for e in cat["entries"] if e["kind"] == "item" and e.get("url")
            ]
            if not valid_items:
                continue
            sec_items.extend(valid_items)
            cat_url = f"{base}/?section={sec['id']}&category={cat['slug']}"
            cat_entries.append((cat_url, "weekly", "0.8", max_added(valid_items)))

        all_dir_items.extend(sec_items)
        sec_url = f"{base}/?section={sec['id']}"
        section_entries.append((sec_url, "weekly", "0.9", max_added(sec_items)))
        section_entries.extend(cat_entries)

    entries.append((f"{base}/", "weekly", "1.0", max_added(all_dir_items)))
    entries.extend(section_entries)

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ]
    for url, changefreq, priority, lastmod in entries:
        esc_en = html.escape(url, quote=True)
        alt_lines = [f'    <xhtml:link rel="alternate" hreflang="en" href="{esc_en}" />']
        for lang in rm.LANGS:
            if lang == "en":
                continue
            esc_lang = html.escape(add_lang_param(url, lang), quote=True)
            alt_lines.append(f'    <xhtml:link rel="alternate" hreflang="{lang}" href="{esc_lang}" />')
        alt_lines.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{esc_en}" />')
        url_block = [
            "  <url>",
            f"    <loc>{esc_en}</loc>",
            *alt_lines,
        ]
        if lastmod:
            url_block.append(f"    <lastmod>{lastmod}</lastmod>")
        url_block.extend(
            [
                f"    <changefreq>{changefreq}</changefreq>",
                f"    <priority>{priority}</priority>",
                "  </url>",
            ]
        )
        lines.extend(url_block)
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


def _format_llms_entry(entry: dict[str, Any]) -> str:
    """Format a non-social CatalogEntry as a concise Markdown bullet for LLMs."""
    indent = "  " if entry.get("parentId") else ""
    kind = entry.get("kind", "item")
    title = entry["title"]["en"]
    url = entry.get("url")
    desc = (
        entry.get("descriptionMd", {}).get("en")
        or entry.get("description", {}).get("en")
        or ""
    ).strip()

    tags: list[str] = []
    if entry.get("isPaid"):
        tags.append("paid")
    if entry.get("mediaType"):
        tags.append(entry["mediaType"])
    for lic in entry.get("licenses", []):
        tags.append(lic.upper())
    if entry.get("blenderExtensionId"):
        tags.append(f"ext:{entry['blenderExtensionId']}")
    elif "open-source" in entry.get("platforms", []) and not any(
        l in ("gpl", "mit", "zero") for l in entry.get("licenses", [])
    ):
        tags.append("open-source")

    if kind == "collection":
        links = [
            f"[{sl['label']['en']}]({sl['url']})"
            for sl in entry.get("secondaryLinks", [])
            if sl.get("url")
        ]
        if links:
            return f"{indent}- **{title}**: {', '.join(links)}"
        return f"{indent}- **{title}**"

    head = f"[{title}]({url})" if url else f"**{title}**"

    extra_links: list[str] = []
    for sl in entry.get("secondaryLinks", []):
        s_url = sl.get("url")
        if not s_url or s_url == url or sl.get("type") == "license":
            continue
        s_lbl = sl.get("label", {}).get("en") or sl.get("type") or "Link"
        extra_links.append(f"[{s_lbl}]({s_url})")

    parts = [head]
    if desc:
        parts.append(f": {desc}")
    if tags:
        parts.append(f" `[{' · '.join(tags)}]`")
    if extra_links:
        parts.append(f" ({', '.join(extra_links)})")
    return f"{indent}- {''.join(parts)}"


def build_llms_section_md(
    sec: dict[str, Any], site_url: str, heading_level: int = 1
) -> str:
    """Render one top-level catalog section into clean LLM-friendly Markdown."""
    base = site_url.rstrip("/")
    h_sec = "#" * heading_level
    h_cat = "#" * (heading_level + 1)
    h_sub = "#" * (heading_level + 2)

    total_entries = sum(len(cat["entries"]) for cat in sec["categories"])
    lines: list[str] = [f"{h_sec} {sec['title']['en']}"]
    if heading_level == 1:
        lines.append("")
        lines.append(
            f"> {total_entries} curated entries across {len(sec['categories'])} categories. Index: {base}/llms.txt"
        )

    if sec.get("banners"):
        lines.append("")
    for banner in sec.get("banners", []):
        b_title = banner.get("title", {}).get("en", "")
        b_url = banner.get("url")
        if b_url and b_title:
            lines.append(f"- [{b_title}]({b_url})")
        elif b_title:
            lines.append(f"- {b_title}")

    for cat in sec["categories"]:
        lines.append("")
        cat_heading = (
            f"[{cat['title']['en']}]({cat['url']})" if cat.get("url") else cat["title"]["en"]
        )
        lines.append(f"{h_cat} {cat_heading}")
        if cat.get("note") and cat["note"].get("en"):
            lines.append("")
            lines.append(f"> {cat['note']['en']}")

        sg_map = {sg["id"]: sg for sg in cat.get("subgroups", [])}
        current_sg: str | None = "__unset__"
        social_handles: list[str] = []

        def flush_handles() -> None:
            if social_handles:
                lines.append("")
                lines.append(f"- Accounts: {', '.join(social_handles)}")
                social_handles.clear()

        for entry in cat["entries"]:
            if entry.get("kind") == "social-handle":
                social_handles.append(f"[{entry['title']['en']}]({entry['url']})")
                continue

            flush_handles()
            sg_id = entry.get("subgroupId")
            if sg_id != current_sg:
                current_sg = sg_id
                if sg_id and sg_id in sg_map:
                    sg = sg_map[sg_id]
                    sg_label = (
                        f"[{sg['title']['en']}]({sg['url']})"
                        if sg.get("url")
                        else sg["title"]["en"]
                    )
                    lines.append("")
                    lines.append(f"{h_sub} {sg_label}")
                lines.append("")

            if current_sg == "__unset__":
                current_sg = None
                lines.append("")

            lines.append(_format_llms_entry(entry))

        flush_handles()

    return "\n".join(lines).rstrip() + "\n"


def build_llms_txt(catalog: dict[str, Any], site_url: str) -> str:
    """Generate the `llmstxt.org`-compliant root index file."""
    base = site_url.rstrip("/")
    st = catalog["stats"]
    lines: list[str] = [
        "# Awesome Blender",
        "",
        (
            f"> Curated bilingual (EN/ZH) directory of {st['totalEntries']} Blender add-ons, "
            f"AI & MCP tools, 3D assets, HDRIs, standalone utilities, tutorials, and community resources — "
            f"{st['freeEntries']} free entries, {st['uniqueGithubRepos']} GitHub repositories, "
            f"and {st['uniqueBlenderExtensions']} official Blender Extensions."
        ),
        "",
        (
            "Use the section Markdown indexes or JSON catalog below to retrieve verified URLs, "
            "licenses, and descriptions without hallucinating links. The web directory at "
            f"`{base}/` supports query filters: `?section=`, `?category=`, `?subgroup=`, `?q=`, "
            "`?price=free|paid`, `?platform=extensions|github|open-source|superhive|gumroad`, and "
            "`?license=gpl|mit|zero|cc`."
        ),
        "",
        "## Machine-Readable Catalog",
        "",
        (
            f"- [MCP Server]({base}/api/mcp): Remote MCP endpoint (Streamable HTTP) with `search_resources`, "
            "`get_resources` and `catalog_overview` tools: multilingual ranked search with filters for "
            "license, price, game engine, install route, Blender version and agent support."
        ),
        (
            f"- [Full Catalog (Markdown)]({base}/llms-full.txt): Complete plain-Markdown dump of all "
            f"{st['totalSections']} sections, {st['totalCategories']} categories, and {st['totalEntries']} entries."
        ),
        (
            f"- [Structured Catalog (JSON)]({base}/catalog.json): Lossless bilingual EN/ZH catalog JSON "
            "(aggregate `stats` plus structured `sections -> categories -> entries`)."
        ),
        (
            f"- [Interactive Web Directory]({base}/): Searchable directory of downloadable add-ons, "
            "AI/MCP tools, 3D assets, and standalone apps."
        ),
        "",
        "## Sections",
        "",
    ]

    for sec in catalog["sections"]:
        cnt = sum(len(cat["entries"]) for cat in sec["categories"])
        preview_cats = ", ".join(cat["title"]["en"] for cat in sec["categories"][:5])
        if len(sec["categories"]) > 5:
            preview_cats += f" (+{len(sec['categories']) - 5} more)"
        lines.append(
            f"- [{sec['title']['en']}]({base}/llms/{sec['id']}.md): "
            f"{cnt} entries across {len(sec['categories'])} categories ({preview_cats})."
        )

    lines.extend(["", "## Directory Categories", ""])
    for sec in catalog["sections"]:
        if sec["id"] not in DIRECTORY_SECTION_IDS:
            continue
        for cat in sec["categories"]:
            if cat["id"] in EXCLUDED_DIRECTORY_CATEGORIES:
                continue
            valid_cnt = sum(
                1 for e in cat["entries"] if e["kind"] == "item" and e.get("url")
            )
            if not valid_cnt:
                continue
            lines.append(
                f"- [{sec['title']['en']} / {cat['title']['en']}]({base}/?section={sec['id']}&category={cat['slug']}): "
                f"{valid_cnt} downloadable items."
            )

    lines.extend(
        [
            "",
            "## Optional",
            "",
            "- [Canonical Markdown Source (English)](https://github.com/agmmnn/awesome-blender/blob/master/README.md): Upstream curated README list.",
            "- [Canonical Markdown Source (Chinese)](https://github.com/agmmnn/awesome-blender/blob/master/docs/README.zh.md): Synchronized Simplified Chinese edition.",
            "- [Contributing Guidelines](https://github.com/agmmnn/awesome-blender/blob/master/.github/CONTRIBUTING.md): Submission rules and formatting standards.",
            f"- [XML Sitemap]({base}/sitemap.xml): Bilingual `hreflang` sitemap for indexable directory views.",
            "",
        ]
    )
    return "\n".join(lines)


def build_llms_full_txt(catalog: dict[str, Any], site_url: str) -> str:
    """Generate the complete plain-Markdown catalog file (`llms-full.txt`)."""
    base = site_url.rstrip("/")
    st = catalog["stats"]
    header = [
        "# Awesome Blender — Full Catalog",
        "",
        (
            f"> Complete plain-Markdown index of {st['totalEntries']} curated Blender add-ons, "
            f"AI & MCP workflows, 3D assets, standalone tools, tutorials, and community links "
            f"({st['freeEntries']} free, {st['paidEntries']} paid, {st['uniqueGithubRepos']} GitHub repos, "
            f"{st['uniqueBlenderExtensions']} Blender Extensions). Index: {base}/llms.txt"
        ),
        "",
    ]
    body = [
        build_llms_section_md(sec, site_url, heading_level=2).rstrip()
        for sec in catalog["sections"]
    ]
    return "\n".join(header) + "\n\n".join(body) + "\n"


def _collect_recent_items(
    catalog: dict[str, Any], limit: int = RECENT_MD_LIMIT
) -> list[dict[str, Any]]:
    """Collect the latest `limit` directory items ordered by addedAt desc, then README line asc."""
    used_slugs: set[str] = set()
    items: list[dict[str, Any]] = []

    for sec in catalog["sections"]:
        if sec["id"] not in DIRECTORY_SECTION_IDS:
            continue
        for cat in sec["categories"]:
            if cat["id"] in EXCLUDED_DIRECTORY_CATEGORIES:
                continue
            for entry in cat["entries"]:
                if entry.get("kind") != "item" or not entry.get("url"):
                    continue
                base_slug = re.sub(r"^L\d+-", "", entry["id"]) or entry["id"]
                slug = base_slug
                if slug in used_slugs:
                    slug = f"{base_slug}-{cat['slug']}"
                if slug in used_slugs:
                    slug = entry["id"].lower()
                used_slugs.add(slug)
                items.append(
                    {
                        "slug": slug,
                        "title": entry["title"]["en"],
                        "titleByLang": entry["title"],
                        "url": entry["url"],
                        "description": entry["description"]["en"],
                        "descriptionByLang": entry["description"],
                        "sectionEmoji": sec.get("emoji") or "",
                        "sectionTitle": sec["title"]["en"],
                        "sectionTitleByLang": sec["title"],
                        "categoryTitle": cat["title"]["en"],
                        "categoryTitleByLang": cat["title"],
                        "addedAt": entry.get("addedAt") or "",
                        "line": entry["line"],
                    }
                )

    items.sort(key=lambda x: (x["addedAt"], -x["line"]), reverse=True)
    return items[:limit]


def _extract_toc_anchors(text: str) -> dict[str, str]:
    """Read exact GitHub heading anchor hrefs from a README's Table of Contents (section-scoped)."""
    anchors: dict[str, str] = {}
    cur_sec = ""
    for line in text.splitlines():
        if "</details>" in line:
            break
        m = re.search(r'<a href="(#[^"]+)">([^<]+)</a>', line)
        if not m:
            continue
        href, label = m.group(1), html.unescape(m.group(2)).strip()
        # Strip leading emoji/symbol prefixes while preserving letters/digits in any script
        idx = 0
        while idx < len(label) and (
            unicodedata.category(label[idx])[0] not in ("L", "N")
            and label[idx] not in "[(\"`"
        ):
            idx += 1
        key_title = (label[idx:] or label).lower()
        indent = len(line) - len(line.lstrip())
        if indent <= 4:
            cur_sec = key_title
            anchors.setdefault(key_title, href)
        else:
            anchors[f"{cur_sec}|{key_title}"] = href
            anchors.setdefault(key_title, href)
    return anchors


def _fallback_github_anchor(title: str) -> str:
    slug = re.sub(r"[^\w\s-]", "", title.lower()).strip().replace(" ", "-")
    return f"#-{slug}"


def build_recent_md(
    catalog: dict[str, Any], site_url: str, readme_en: str, limit: int = RECENT_MD_LIMIT
) -> str:
    """Generate RECENT.md showing the latest `limit` curated additions grouped by date."""
    base = site_url.rstrip("/")
    recent = _collect_recent_items(catalog, limit=limit)
    en_anchors = _extract_toc_anchors(readme_en)
    lines = [
        "# ✨ Recently Added to Awesome Blender",
        "",
        (
            f"> Latest {len(recent)} curated additions to [Awesome Blender](../README.md) "
            f"(auto-generated, capped at {limit} entries). "
            f"Browse interactively at [Web Directory]({base}/?sort=added) · "
            f"[RSS Feed]({base}/feed.xml)"
        ),
        "",
    ]

    grouped: list[tuple[str, list[dict[str, Any]]]] = []
    for item in recent:
        dt = item["addedAt"] or "Unknown"
        if not grouped or grouped[-1][0] != dt:
            grouped.append((dt, [item]))
        else:
            grouped[-1][1].append(item)

    for dt, group_items in grouped:
        lines.append(f"## {dt} · {len(group_items)} new")
        lines.append("")
        for item in group_items:
            sec_prefix = f"{item['sectionEmoji']} " if item["sectionEmoji"] else ""
            sec_title = item["sectionTitle"]
            cat_title = item["categoryTitle"]
            cat_label = f"{sec_prefix}{sec_title} · {cat_title}"
            anchor = (
                en_anchors.get(f"{sec_title.lower()}|{cat_title.lower()}")
                or en_anchors.get(cat_title.lower())
                or _fallback_github_anchor(cat_title)
            )
            desc = item["description"].strip()
            desc_clean = re.sub(r"\s+", " ", desc)
            detail_url = f"{base}/#{item['slug']}"
            bullet = f"- **[{item['title']}]({item['url']})** ([`{cat_label}`](../README.md{anchor}))"
            if desc_clean:
                bullet += f" — {desc_clean}"
            bullet += f" · [Details]({detail_url})"
            lines.append(bullet)
        lines.append("")

    return "\n".join(lines)


def build_feed_xml(
    catalog: dict[str, Any], site_url: str, limit: int = FEED_LIMIT
) -> str:
    """Generate an RSS 2.0 feed (`public/feed.xml`) of the latest `limit` additions."""
    base = site_url.rstrip("/")
    feed_url = f"{base}/feed.xml"
    recent = _collect_recent_items(catalog, limit=limit)

    def to_rfc2822(iso_date: str) -> str:
        try:
            y, m, d = (int(p) for p in iso_date.split("-")[:3])
            dt = datetime(y, m, d, 12, 0, 0, tzinfo=timezone.utc)
        except Exception:
            dt = datetime(2026, 1, 1, 12, 0, 0, tzinfo=timezone.utc)
        return format_datetime(dt, usegmt=True)

    latest_pub = to_rfc2822(recent[0]["addedAt"]) if recent else to_rfc2822("")

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
        "  <channel>",
        "    <title>Awesome Blender — Recently Added</title>",
        f"    <link>{html.escape(base + '/?sort=added', quote=True)}</link>",
        f'    <atom:link href="{html.escape(feed_url, quote=True)}" rel="self" type="application/rss+xml" />',
        "    <description>Latest curated Blender add-ons, AI &amp; MCP tools, 3D assets, standalone software, tutorials, and community links.</description>",
        "    <language>en</language>",
        f"    <lastBuildDate>{latest_pub}</lastBuildDate>",
    ]

    for item in recent:
        item_link = f"{base}/#{item['slug']}"
        category = f"{item['sectionTitle']} / {item['categoryTitle']}"
        desc_text = item["description"].strip() or f"{item['title']} ({category})"
        desc_full = f"{desc_text} — {item['url']}"
        lines.extend(
            [
                "    <item>",
                f"      <title>{html.escape(item['title'])}</title>",
                f"      <link>{html.escape(item['url'], quote=True)}</link>",
                f'      <guid isPermaLink="true">{html.escape(item_link, quote=True)}</guid>',
                f"      <category>{html.escape(category)}</category>",
                f"      <pubDate>{to_rfc2822(item['addedAt'])}</pubDate>",
                f"      <description>{html.escape(desc_full)}</description>",
                "    </item>",
            ]
        )

    lines.extend(["  </channel>", "</rss>"])
    return "\n".join(lines) + "\n"


def build_directory_lite(catalog: dict[str, Any]) -> dict[str, Any]:
    """Build a minimal English-only subset of catalog.json for fast initial web UI bundling.

    Non-English translations are emitted separately to `web/src/data/i18n/<lang>.json`
    so adding more languages never inflates the initial client bundle.
    """
    scalar_fields = (
        "id",
        "line",
        "sectionId",
        "categoryId",
        "subgroupId",
        "url",
        "isPaid",
        "isFree",
        "licenses",
        "mediaType",
        "platforms",
        "githubRepo",
        "blenderExtensionId",
        "addedAt",
        "install",
        "engines",
    )
    lite_sections = []
    for sec in catalog["sections"]:
        if sec["id"] not in DIRECTORY_SECTION_IDS:
            continue
        lite_categories = []
        for cat in sec["categories"]:
            if cat["id"] in EXCLUDED_DIRECTORY_CATEGORIES:
                continue
            valid_entries = []
            for e in cat["entries"]:
                if e.get("kind") != "item" or not e.get("url"):
                    continue
                item = {k: e[k] for k in scalar_fields if k in e}
                item["title"] = e["title"]["en"]
                item["description"] = e["description"]["en"]
                agent = [k for k, v in (e.get("agent") or {}).items() if v]
                if agent:
                    item["agent"] = sorted(agent)
                blender_min = (e.get("blender") or {}).get("min")
                if blender_min:
                    item["blenderMin"] = blender_min
                if e.get("subgroup"):
                    item["subgroup"] = e["subgroup"]["en"]
                item["secondaryLinks"] = [
                    {"label": sl["label"]["en"], "url": sl["url"], "type": sl["type"]}
                    for sl in e.get("secondaryLinks", [])
                ]
                valid_entries.append(item)
            if not valid_entries:
                continue
            active_sg_ids = {
                e["subgroupId"] for e in valid_entries if e.get("subgroupId")
            }
            valid_subgroups = [
                {
                    "id": sg["id"],
                    "line": sg["line"],
                    "title": sg["title"]["en"],
                    "url": sg.get("url"),
                    "mediaType": sg.get("mediaType"),
                }
                for sg in cat["subgroups"]
                if sg["id"] in active_sg_ids
            ]
            lite_categories.append(
                {
                    "id": cat["id"],
                    "slug": cat["slug"],
                    "sectionId": cat["sectionId"],
                    "line": cat["line"],
                    "emoji": cat["emoji"],
                    "title": cat["title"]["en"],
                    "subgroups": valid_subgroups,
                    "entries": valid_entries,
                }
            )
        lite_sections.append(
            {
                "id": sec["id"],
                "line": sec["line"],
                "emoji": sec["emoji"],
                "title": sec["title"]["en"],
                "categories": lite_categories,
            }
        )
    return {"sections": lite_sections}


def build_web_locale_bundle(catalog: dict[str, Any], lang: str) -> dict[str, Any]:
    """Build a compact per-locale overlay JSON for lazy loading in the web app."""
    sections: dict[str, str] = {}
    categories: dict[str, str] = {}
    subgroups: dict[str, str] = {}
    entries: dict[str, dict[str, Any]] = {}

    for sec in catalog["sections"]:
        if sec["id"] not in DIRECTORY_SECTION_IDS:
            continue
        sec_t = sec["title"].get(lang, "")
        if sec_t and sec_t != sec["title"]["en"]:
            sections[sec["id"]] = sec_t
        for cat in sec["categories"]:
            if cat["id"] in EXCLUDED_DIRECTORY_CATEGORIES:
                continue
            cat_t = cat["title"].get(lang, "")
            if cat_t and cat_t != cat["title"]["en"]:
                categories[cat["id"]] = cat_t
            for sg in cat.get("subgroups", []):
                sg_t = sg["title"].get(lang, "")
                if sg_t and sg_t != sg["title"]["en"]:
                    subgroups[f"{cat['id']}/{sg['id']}"] = sg_t
            for e in cat["entries"]:
                if e.get("kind") != "item" or not e.get("url"):
                    continue
                etr: dict[str, Any] = {}
                t_val = e["title"].get(lang, "")
                if t_val and t_val != e["title"]["en"]:
                    etr["t"] = t_val
                d_val = e["description"].get(lang, "")
                if d_val and d_val != e["description"]["en"]:
                    etr["d"] = d_val
                sec_links = e.get("secondaryLinks", [])
                if sec_links and any(
                    sl["label"].get(lang, sl["label"]["en"]) != sl["label"]["en"]
                    for sl in sec_links
                ):
                    etr["l"] = [
                        sl["label"].get(lang, sl["label"]["en"]) for sl in sec_links
                    ]
                if etr:
                    entries[e["id"]] = etr

    return {
        "sections": sections,
        "categories": categories,
        "subgroups": subgroups,
        "entries": entries,
    }


def _visual_width(text: str) -> int:
    """Estimate terminal/display column width (CJK full-width = 2, Latin/ASCII = 1)."""
    return sum(2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1 for ch in text)


def _truncate_text(text: str, max_width: int) -> str:
    clean = re.sub(r"\s+", " ", text).strip()
    if _visual_width(clean) <= max_width:
        return clean
    target = max(1, max_width - 1)
    width = 0
    idx = 0
    for i, ch in enumerate(clean):
        w = 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1
        if width + w > target:
            break
        width += w
        idx = i + 1
    cut = clean[:idx]
    # Avoid chopping mid-token for space-separated (Latin) text
    if idx < len(clean) and clean[idx].isascii() and not clean[idx].isspace() and " " in cut:
        cut = cut.rsplit(" ", 1)[0]
    cut = cut.rstrip(" ,;:-、，；：")
    return f"{cut}…"


_SHORT_MONTHS_BY_LANG = {
    "en": ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"),
    "ru": ("янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"),
    "es": ("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"),
    "fr": ("janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"),
    "tr": ("Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"),
}

_RECENT_HEADERS = {
    "en": "### [✨ Recently Added](docs/RECENT.md)",
    "zh": "### [✨ 最近新增](RECENT.md)",
    "ru": "### [✨ Недавно добавлено](RECENT.md)",
    "ja": "### [✨ 新着](RECENT.md)",
    "es": "### [✨ Añadidos recientemente](RECENT.md)",
    "fr": "### [✨ Récemment ajoutés](RECENT.md)",
    "tr": "### [✨ Son Eklenenler](RECENT.md)",
}


def _format_short_month_day(iso_date: str, lang: str = "en") -> str:
    parts = iso_date.split("-")
    if len(parts) < 3:
        return iso_date
    try:
        month = int(parts[1])
        day = int(parts[2])
    except ValueError:
        return iso_date
    if not (1 <= month <= 12):
        return iso_date
    if lang in ("zh", "ja"):
        return f"{month}月{day}日"
    months = _SHORT_MONTHS_BY_LANG.get(lang, _SHORT_MONTHS_BY_LANG["en"])
    if lang in ("ru", "es", "fr", "tr"):
        return f"{day} {months[month - 1]}"
    return f"{months[month - 1]} {day}"


def build_readme_recent_block(
    catalog: dict[str, Any],
    site_url: str,
    readme_text: str,
    lang: str = "en",
    limit: int = README_RECENT_LIMIT,
) -> str:
    """Build the compact auto-updated Recently Added section for README.md / docs/README.<lang>.md."""
    recent = _collect_recent_items(catalog, limit=limit)
    header = _RECENT_HEADERS.get(lang, _RECENT_HEADERS["en"])

    anchors = _extract_toc_anchors(readme_text)
    lines = [RECENT_START_MARKER, "", header, ""]
    for item in recent:
        title = item["titleByLang"].get(lang, item["title"])
        sec_title = item["sectionTitleByLang"].get(lang, item["sectionTitle"])
        cat_title = item["categoryTitleByLang"].get(lang, item["categoryTitle"])
        anchor = (
            anchors.get(f"{sec_title.lower()}|{cat_title.lower()}")
            or anchors.get(cat_title.lower())
            or _fallback_github_anchor(cat_title)
        )
        desc_raw = item["descriptionByLang"].get(lang, item["description"])
        dt_short = _format_short_month_day(item["addedAt"], lang) if item["addedAt"] else ""
        date_suffix = f" _({dt_short})_" if dt_short else ""
        # Budget description visual width (CJK=2, ASCII=1) so each bullet stays cleanly on one line
        used_width = (
            _visual_width(title)
            + _visual_width(cat_title)
            + (_visual_width(dt_short) + 3 if dt_short else 0)
        )
        max_desc_width = max(24, 92 - used_width)
        desc = _truncate_text(desc_raw, max_desc_width)
        desc_part = f" — {desc}" if desc else ""
        lines.append(
            f"- **[{title}]({item['url']})** [`{cat_title}`]({anchor}){desc_part}{date_suffix}"
        )
    lines.extend(["", RECENT_END_MARKER])
    return "\n".join(lines)


def apply_readme_recent_block(content: str, block: str) -> str:
    """Replace the <!-- RECENT:START --> ... <!-- RECENT:END --> block inside README text."""
    pattern = re.compile(
        rf"{re.escape(RECENT_START_MARKER)}.*?{re.escape(RECENT_END_MARKER)}",
        re.DOTALL,
    )
    if not pattern.search(content):
        return content
    return pattern.sub(lambda _: block, content, count=1)
