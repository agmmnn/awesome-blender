#!/usr/bin/env python3
"""
Enrich entries with agent-facing fields, backed by evidence.

Enrichment fields live on the entry in data/sections/<section>/<category>.yaml:

    install   how it is installed (extensions, github-release, pip, standalone, …)
    blender   supported Blender versions: {min: "4.2", max: "4.5"}
    engines   game engines it targets
    agent     what an AI agent can drive: {mcp, cli, python_api, headless}
    license   license badge (only proposed when the entry has none)
    tags      task tags from data/vocabulary.yaml

Every value except `tags` must have evidence in data/evidence/<section>/<category>.yaml:

    meshsync:
      install:
        value: github-release
        source: https://github.com/unity3d-jp/MeshSync/releases
        quote: Download the latest zip from the Releases page
        checked: '2026-12-13'
        confidence: high

`python3 scripts/build.py` rejects enrichment values without matching evidence and tags that
are not in the vocabulary.

Workflow (see CONTRIBUTING.md):
    python3 scripts/enrich.py todo add-ons/gamedev > work.json        # entries + fields to research
    # … research each entry (by hand or with agents), write proposals.json …
    python3 scripts/enrich.py verify proposals.json                   # check every quote against its source
    python3 scripts/enrich.py apply proposals.json                    # validate + write data/
    python3 scripts/build.py

Proposal file format (one or more categories):
    {"category": "add-ons/gamedev",
     "entries": [{"id": "meshsync",
                  "fields": {"install": {"value": "github-release", "source": "https://…",
                                         "quote": "…", "confidence": "high"}},
                  "tags": ["live-link", "import-export"],
                  "new_tags": [{"tag": "…", "why": "…"}]}]}

A field may carry `"replace": true` to correct an existing license; the evidence is recorded the same way.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import readme_model as rm  # noqa: E402

VOCABULARY_PATH = rm.DATA_DIR / "vocabulary.yaml"
EVIDENCE_DIR = rm.DATA_DIR / "evidence"
EVIDENCED_FIELDS = ("install", "blender", "engines", "agent", "license")
CONFIDENCE = ("high", "medium")  # "low" proposals are reported, never applied
QUOTE_MAX_CHARS = 160


# --------------------------------------------------------------------------- vocabulary


def load_vocabulary() -> dict[str, dict[str, Any]]:
    """tag -> {facet, meaning, aliases}."""
    raw = rm.load_yaml(VOCABULARY_PATH)
    tags: dict[str, dict[str, Any]] = {}
    for facet, entries in (raw.get("facets") or {}).items():
        for tag, info in (entries or {}).items():
            tags[tag] = {"facet": facet, "meaning": info.get("meaning", ""), "aliases": list(info.get("aliases") or [])}
    return tags


def vocabulary_errors(vocab: dict[str, dict[str, Any]] | None = None) -> list[str]:
    import re

    errors = []
    raw = rm.load_yaml(VOCABULARY_PATH)
    seen: dict[str, str] = {}
    for facet, entries in (raw.get("facets") or {}).items():
        for tag, info in (entries or {}).items():
            where = f"data/vocabulary.yaml: {facet}.{tag}"
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", str(tag)):
                errors.append(f"{where}: tag must be kebab-case")
            if not isinstance((info or {}).get("meaning"), str):
                errors.append(f"{where}: missing `meaning`")
            extra = set(info or {}) - {"meaning", "aliases"}
            if extra:
                errors.append(f"{where}: unexpected keys {sorted(extra)} (quote a meaning that contains commas)")
            for name in [tag] + list((info or {}).get("aliases") or []):
                if name in seen:
                    errors.append(f"{where}: {name!r} is already used by {seen[name]!r}")
                seen[name] = tag
    return errors


# --------------------------------------------------------------------------- evidence


def evidence_path(section: str, category: str) -> Path:
    return EVIDENCE_DIR / section / f"{category}.yaml"


def load_evidence(section: str, category: str) -> dict[str, dict[str, Any]]:
    path = evidence_path(section, category)
    return (rm.load_yaml(path) or {}) if path.exists() else {}


def dump_evidence(evidence: dict[str, dict[str, Any]]) -> str:
    keyed = {
        eid: {f: {k: v[k] for k in ("value", "source", "quote", "checked", "confidence") if k in v} for f, v in sorted(fields.items())}
        for eid, fields in sorted(evidence.items())
        if fields
    }
    return rm.dump_yaml(keyed)


def evidence_errors(sections: list[dict[str, Any]], vocab: dict[str, dict[str, Any]]) -> list[str]:
    """Tags must be in the vocabulary; evidenced fields must match their evidence."""
    errors: list[str] = []
    known_files = set()
    for sec in sections:
        for cat in sec["categories"]:
            path = evidence_path(sec["id"], cat["id"])
            known_files.add(path)
            evidence = load_evidence(sec["id"], cat["id"])
            entries = {e["id"]: e for e in rm.iter_entries(cat.get("entries"))}
            where = f"data/sections/{sec['id']}/{cat['id']}.yaml"
            for eid, entry in entries.items():
                for tag in entry.get("tags") or []:
                    if tag not in vocab:
                        errors.append(f"{where}: {eid}: tag {tag!r} is not in data/vocabulary.yaml")
                ev = evidence.get(eid) or {}
                for field in EVIDENCED_FIELDS:
                    if field == "license" and field not in ev:
                        continue  # licenses predating the evidence files need none
                    if field in entry and field not in ev:
                        errors.append(f"{where}: {eid}: `{field}` has no evidence in {rel(path)}")
                    elif field in ev and ev[field].get("value") != entry.get(field):
                        errors.append(f"{rel(path)}: {eid}.{field}: evidence value does not match the entry")
            for eid, fields in evidence.items():
                if eid not in entries:
                    errors.append(f"{rel(path)}: {eid!r} is not an entry of {sec['id']}/{cat['id']}")
                    continue
                for field, ev in (fields or {}).items():
                    if field not in EVIDENCED_FIELDS:
                        errors.append(f"{rel(path)}: {eid}.{field}: not an evidenced field")
                    if not ev.get("source"):
                        errors.append(f"{rel(path)}: {eid}.{field}: missing `source`")
                    if len(ev.get("quote") or "") > QUOTE_MAX_CHARS:
                        errors.append(f"{rel(path)}: {eid}.{field}: quote longer than {QUOTE_MAX_CHARS} characters")
                    if ev.get("confidence") not in CONFIDENCE:
                        errors.append(f"{rel(path)}: {eid}.{field}: confidence must be one of {CONFIDENCE}")
    for path in EVIDENCE_DIR.glob("*/*.yaml") if EVIDENCE_DIR.exists() else []:
        if path not in known_files:
            errors.append(f"{rel(path)}: no matching category in data/sections/")
    return errors


def rel(path: Path) -> str:
    return str(path.relative_to(rm.ROOT_DIR))


# --------------------------------------------------------------------------- todo / apply


def find_category(spec: str) -> tuple[dict[str, Any], dict[str, Any]]:
    section_id, _, category_id = spec.partition("/")
    for sec in rm.load_data():
        if sec["id"] == section_id:
            for c in sec["categories"]:
                if c["id"] == category_id:
                    return sec, c
    raise SystemExit(f"❌ Unknown category {spec!r} (expected <section>/<category>)")


def cmd_todo(args: argparse.Namespace) -> int:
    vocab = load_vocabulary()
    out = []
    for spec in args.categories:
        sec, c = find_category(spec)
        for e in rm.iter_entries(c.get("entries")):
            if e.get("kind") or not e.get("url"):
                continue
            out.append(
                {
                    "category": spec,
                    "id": e["id"],
                    "title": e.get("title"),
                    "url": e.get("url"),
                    "repo": e.get("repo"),
                    "market": e.get("market"),
                    "description": (e.get("description") or {}).get("en"),
                    "paid": bool(e.get("paid")),
                    "current": {k: e[k] for k in (*EVIDENCED_FIELDS, "tags") if k in e},
                }
            )
    json.dump(
        {
            "fields": {
                "install": rm_enum("install"),
                "engines": rm_enum("engines"),
                "license": rm_enum("license"),
                "agent": ["mcp", "cli", "python_api", "headless"],
                "blender": "{min: 'X.Y', max: 'X.Y'} (max only if it is known to break on newer versions)",
            },
            "tags": {t: v["meaning"] for t, v in vocab.items()},
            "entries": out,
        },
        sys.stdout,
        ensure_ascii=False,
        indent=2,
    )
    print()
    return 0


def rm_enum(field: str) -> list[str]:
    schema = json.loads((rm.DATA_DIR / "schema.json").read_text(encoding="utf-8"))
    prop = schema["$defs"]["entry"]["properties"][field]
    return prop.get("enum") or prop.get("items", {}).get("enum") or []


def cmd_apply(args: argparse.Namespace) -> int:
    vocab = load_vocabulary()
    today = date.today().isoformat()
    proposals = []
    for p in args.proposals:
        data = json.loads(Path(p).read_text(encoding="utf-8"))
        proposals += data if isinstance(data, list) else [data]

    applied = skipped = 0
    tag_requests: list[str] = []
    for prop in proposals:
        sec, c = find_category(prop["category"])
        cat_path = rm.SECTIONS_DIR / sec["id"] / f"{c['id']}.yaml"
        cat_data = rm.load_yaml(cat_path)
        entries = {e["id"]: e for e in rm.iter_entries(cat_data.get("entries"))}
        evidence = load_evidence(sec["id"], c["id"])
        for item in prop.get("entries", []):
            entry = entries.get(item["id"])
            if entry is None:
                print(f"⚠️  {prop['category']}: no entry {item['id']!r}; skipped", file=sys.stderr)
                continue
            for field, ev in (item.get("fields") or {}).items():
                reason = _reject_reason(field, ev, entry)
                if reason:
                    skipped += 1
                    print(f"  ↷ {item['id']}.{field}: {reason}", file=sys.stderr)
                    continue
                entry[field] = ev["value"]
                evidence.setdefault(item["id"], {})[field] = {
                    "value": ev["value"],
                    "source": ev["source"],
                    **({"quote": ev["quote"].strip()} if ev.get("quote") else {}),
                    "checked": ev.get("checked") or today,
                    "confidence": ev["confidence"],
                }
                applied += 1
            tags = [t for t in item.get("tags") or [] if t in vocab]
            unknown = [t for t in item.get("tags") or [] if t not in vocab]
            if unknown:
                print(f"  ↷ {item['id']}.tags: not in vocabulary: {', '.join(unknown)}", file=sys.stderr)
            if tags:
                entry["tags"] = sorted(dict.fromkeys(tags), key=lambda t: (list(vocab).index(t)))
                applied += 1
            for req in item.get("new_tags") or []:
                tag_requests.append(f"{req.get('tag')} ({item['id']}): {req.get('why', '')}")
        if args.dry_run:
            continue
        cat_path.write_text(rm.dump_yaml(rm.canonical_category(cat_data)), encoding="utf-8")
        ev_path = evidence_path(sec["id"], c["id"])
        if evidence:
            ev_path.parent.mkdir(parents=True, exist_ok=True)
            ev_path.write_text(dump_evidence(evidence), encoding="utf-8")

    print(f"{'Would apply' if args.dry_run else 'Applied'} {applied} field values; skipped {skipped}.")
    if tag_requests:
        print("Tag requests (add to data/vocabulary.yaml if they are worth it):")
        for r in sorted(set(tag_requests)):
            print(f"  - {r}")
    return 0


def _reject_reason(field: str, ev: dict[str, Any], entry: dict[str, Any]) -> str | None:
    if field not in EVIDENCED_FIELDS:
        return "not an enrichment field"
    if ev.get("confidence") not in CONFIDENCE:
        return f"confidence {ev.get('confidence')!r}"
    if not ev.get("source") or not str(ev["source"]).startswith(("http://", "https://")):
        return "no source URL"
    if ev.get("value") in (None, "", [], {}):
        return "empty value"
    if field == "license" and entry.get("license") and not ev.get("replace"):
        return "entry already has a license (set \"replace\": true to correct it)"
    if len(ev.get("quote") or "") > QUOTE_MAX_CHARS:
        return "quote too long"
    return None


# --------------------------------------------------------------------------- verify


def _normalize(text: str) -> str:
    import html
    import re

    text = html.unescape(re.sub(r"<[a-zA-Z/!][^>]*>", " ", text))
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)  # Markdown links -> their text
    return re.sub(r"[\s`*_>#|\[\]]+", " ", text).replace(" ,", ",").strip().lower()


def _fetch_source(url: str) -> str | None:
    """Text of a source URL. GitHub files come from raw.githubusercontent.com, release pages
    from the API (their HTML is rendered client-side)."""
    import re
    import urllib.request

    m = re.match(r"https://github\.com/([^/]+)/([^/]+)/blob/([^/]+)/(.+)$", url)
    if m:
        url = "https://raw.githubusercontent.com/{}/{}/{}/{}".format(*m.groups())
    m = re.match(r"https://github\.com/([^/]+)/([^/]+)/releases(?:/tag/([^/?#]+))?/?$", url)
    if m:
        owner, repo, tag = m.groups()
        url = f"https://api.github.com/repos/{owner}/{repo}/releases" + (f"/tags/{tag}" if tag else "")
    req = urllib.request.Request(url, headers={"User-Agent": "awesome-blender-enrich"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.read().decode("utf-8", "replace")
    except Exception:
        return None


def cmd_verify(args: argparse.Namespace) -> int:
    """Check that every proposed quote appears verbatim in its source."""
    cache: dict[str, str | None] = {}
    ok = problems = 0
    for p in args.proposals:
        data = json.loads(Path(p).read_text(encoding="utf-8"))
        for prop in data if isinstance(data, list) else [data]:
            for item in prop.get("entries", []):
                for field, ev in (item.get("fields") or {}).items():
                    src = ev.get("source", "")
                    if src not in cache:
                        cache[src] = _fetch_source(src)
                    text = cache[src]
                    label = f"{prop.get('category')}: {item['id']}.{field}"
                    if text is None:
                        problems += 1
                        print(f"  ✗ {label}: could not fetch {src}")
                    elif not ev.get("quote") or _normalize(ev["quote"]) not in _normalize(text):
                        problems += 1
                        print(f"  ✗ {label}: quote not found in {src}: {ev.get('quote')!r}")
                    else:
                        ok += 1
    print(f"Verified {ok} quotes; {problems} need a manual check.")
    return 1 if problems else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_todo = sub.add_parser("todo", help="print the entries of one or more categories as research input (JSON)")
    p_todo.add_argument("categories", nargs="+", help="<section>/<category>")
    p_apply = sub.add_parser("apply", help="apply proposal JSON files to data/ and data/evidence/")
    p_apply.add_argument("proposals", nargs="+")
    p_apply.add_argument("--dry-run", action="store_true")
    p_verify = sub.add_parser("verify", help="check proposal quotes against their sources (network)")
    p_verify.add_argument("proposals", nargs="+")
    args = parser.parse_args()
    return {"todo": cmd_todo, "apply": cmd_apply, "verify": cmd_verify}[args.cmd](args)


if __name__ == "__main__":
    raise SystemExit(main())
