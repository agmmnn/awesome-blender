#!/usr/bin/env python3
"""
Add an entry to data/ from a README-style Markdown line.

Useful for pull requests that still edit README.md: copy the added line and run

    python3 scripts/add_entry.py add-ons/gamedev \
        "- [Tool Name](https://example.com) : Concise description. [![][repo]](https://github.com/u/r) ![][mit]"

The line may also come from stdin. Options:
    --group <id>   append inside this sub-group of the category (see the category file)
    --after <id>   insert right after this entry instead of at the end
    --dry-run      print the YAML entry without writing

The Chinese description starts as a copy of the English one; translate it in the YAML file
when you can. Run `python3 scripts/build.py` afterwards to regenerate the READMEs.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog as cat  # noqa: E402
import readme_model as rm  # noqa: E402

SYMBOL_MEDIA = {v: k for k, v in rm.MEDIA_SYMBOLS.items()}
LINK_RE = re.compile(r"\[((?:[^\[\]]|\[[^\[\]]*\])*)\]\((https?://[^)\s]+)\)")
BADGE_RE = re.compile(
    r"\[!\[\]\[repo\]\]\((?P<repo>[^)\s]+)\)"
    r"|\[!\[market\]\]\((?P<market>[^)\s]+)\)"
    r"|\[!\[\]\[(?P<lic_linked>\w+)\]\]\((?P<lic_url>[^)\s]+)\)"
    r"|!\[\]\[(?P<lic>\w+)\]"
)


def parse_line(line: str) -> dict[str, Any]:
    """Parse `- [Title](url) 💰 : Description. <badges>` into a data/ entry."""
    body = line.strip()
    if body.startswith("- "):
        body = body[2:]
    entry: dict[str, Any] = {}
    if body and body[0] in SYMBOL_MEDIA:
        entry["media"] = SYMBOL_MEDIA[body[0]]
        body = body[1:]

    badges: dict[str, str] = {}
    while True:
        m = re.search(r"\s*(?:" + BADGE_RE.pattern + r")\s*$", body)
        if not m:
            break
        for key in ("repo", "market", "lic_url"):
            if m.group(key):
                badges[key] = m.group(key)
        code = m.group("lic") or m.group("lic_linked")
        if code:
            badges["license"] = code
        body = body[: m.start()]

    m = LINK_RE.match(body)
    if not m:
        raise ValueError("expected the line to start with a Markdown link: [Title](https://…)")
    title, url = m.group(1), m.group(2)
    rest = body[m.end() :]
    paid = rest.startswith(" 💰")
    if paid:
        rest = rest[2:]
    m_sep = re.match(r"\s*:\s*", rest)
    description = rest[m_sep.end() :].strip() if m_sep else ""
    if not m_sep and rest.strip():
        raise ValueError(f"could not find the ` : ` separator before the description in: {rest!r}")
    if entry.get("media") and title.endswith("."):
        title = title[:-1]

    entry = {"id": cat.slugify(re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", title))[:48], **entry, "title": title, "url": url}
    if paid:
        entry["paid"] = True
    if description:
        entry["description"] = {"en": description, "zh": description}
    if badges.get("repo"):
        entry["repo"] = badges["repo"]
    if badges.get("market"):
        entry["market"] = badges["market"]
    if badges.get("license"):
        if badges["license"] not in rm.LICENSES:
            raise ValueError(f"unknown license badge {badges['license']!r} (expected one of {', '.join(rm.LICENSES)})")
        entry["license"] = badges["license"]
        if badges.get("lic_url"):
            entry["license_url"] = badges["lic_url"]
    return entry


def existing_ids() -> set[str]:
    ids = set()
    for sec in rm.load_data():
        for c in sec["categories"]:
            ids.update(e["id"] for e in rm.iter_entries(c.get("entries")))
            ids.update(a["id"] for a in c.get("accounts", []) or [])
    return ids


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("category", help="<section>/<category>, e.g. add-ons/gamedev")
    parser.add_argument("line", nargs="?", help="README-style Markdown line (default: read stdin)")
    parser.add_argument("--group", help="sub-group id inside the category")
    parser.add_argument("--after", help="insert after this entry id")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    path = rm.SECTIONS_DIR / f"{args.category}.yaml"
    if not path.exists():
        options = sorted(f"{p.parent.name}/{p.stem}" for p in rm.SECTIONS_DIR.glob("*/*.yaml") if p.name != "_section.yaml")
        print(f"❌ Unknown category {args.category!r}. Choose one of:\n  " + "\n  ".join(options), file=sys.stderr)
        return 1

    line = args.line if args.line is not None else sys.stdin.read()
    try:
        entry = parse_line(line)
    except ValueError as err:
        print(f"❌ {err}", file=sys.stderr)
        return 1

    ids = existing_ids()
    base, n = entry["id"], 2
    while entry["id"] in ids:
        entry["id"] = f"{base}-{n}"
        n += 1
    if any(e.get("url") == entry["url"] for sec in rm.load_data() for c in sec["categories"] for e in rm.iter_entries(c.get("entries"))):
        print(f"❌ {entry['url']} is already listed.", file=sys.stderr)
        return 1

    data = rm.load_yaml(path)
    nodes = data.setdefault("entries", [])
    if args.group:
        group = next((n for n in nodes if n.get("group") is not None and n.get("id") == args.group), None)
        if group is None:
            groups = [n["id"] for n in nodes if "group" in n]
            print(f"❌ No group {args.group!r} in {args.category}. Groups: {', '.join(groups) or '(none)'}", file=sys.stderr)
            return 1
        nodes = group["entries"]
    elif any("group" in n for n in nodes) and not args.after:
        groups = [n["id"] for n in nodes if "group" in n]
        print(f"ℹ️  {args.category} has sub-groups ({', '.join(groups)}); pass --group to place the entry in one.", file=sys.stderr)

    if args.after:
        idx = next((i for i, n in enumerate(nodes) if n.get("id") == args.after), None)
        if idx is None:
            print(f"❌ No entry {args.after!r} at that level of {args.category}.", file=sys.stderr)
            return 1
        nodes.insert(idx + 1, entry)
    else:
        nodes.append(entry)

    print(rm.dump_yaml([rm.canonical_nodes([entry])[0]]), end="")
    if args.dry_run:
        return 0
    path.write_text(rm.dump_yaml(rm.canonical_category(data)), encoding="utf-8")
    print(f"✅ Added {entry['id']!r} to {rm.SECTIONS_DIR.relative_to(rm.ROOT_DIR) / (args.category + '.yaml')}. "
          "Translate description.zh if you can, then run `python3 scripts/build.py`.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
