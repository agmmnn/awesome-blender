#!/usr/bin/env python3
"""
Build everything from the YAML source of truth in `data/`.

    data/**/*.yaml ──► README.md, docs/README.zh.md         (scripts/readme_model.py)
                  └──► web catalog JSON                    (scripts/catalog.py)
                       └──► sitemap, feed, RECENT.md, llms.txt bundle  (scripts/outputs.py)

Steps:
  1. Stamp `added: <today>` on new entries that have a URL but no date.
  2. Validate every data file against data/schema.json, plus cross-file rules
     (unique ids, category files match `_section.yaml`, canonical formatting, tags from
     data/vocabulary.yaml, evidence for enrichment fields in data/evidence/).
  3. Render the READMEs, build the catalog from data/, and derive every other output.

Usage:
    python3 scripts/build.py           # rebuild all outputs (also rewrites data/ in canonical YAML form)
    python3 scripts/build.py --check   # fail if data is invalid or any output is stale (CI)
    python3 scripts/build.py --validate  # only validate data/ (PR check for data-only changes)
    python3 scripts/build.py --fix     # same as a plain build (kept for clarity in error messages)
"""

from __future__ import annotations

import argparse
import copy
import json
import os
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog as cat  # noqa: E402
import enrich  # noqa: E402
import outputs as out  # noqa: E402
import readme_model as rm  # noqa: E402

SCHEMA_PATH = rm.DATA_DIR / "schema.json"
SYNONYMS_PATH = rm.DATA_DIR / "synonyms.yaml"
SEARCH_LEXICON_JSON = rm.ROOT_DIR / "web" / "src" / "data" / "search_lexicon.json"
BADGE_IN_TEXT_RE = re.compile(r"!\[\]\[\w+\]|\[!\[market\]\]")


def rel(path: Path) -> str:
    return str(path.relative_to(rm.ROOT_DIR))


# --------------------------------------------------------------------------- validation


def _validator(definition: str):
    try:
        import jsonschema
    except ImportError:  # pragma: no cover - CI installs it
        print("⚠️  jsonschema is not installed; skipping schema validation (pip install jsonschema)", file=sys.stderr)
        return None
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    wrapped = {"$schema": schema["$schema"], "$ref": f"#/$defs/{definition}", "$defs": schema["$defs"]}
    return jsonschema.Draft202012Validator(wrapped)


def _schema_errors(validator, data: Any, path: Path) -> list[str]:
    if validator is None:
        return []
    errors = []
    for err in sorted(validator.iter_errors(data), key=lambda e: list(e.absolute_path)):
        where = "/".join(str(p) for p in err.absolute_path) or "(root)"
        errors.append(f"{rel(path)}: {where}: {err.message}")
    return errors


def validate(fix: bool = False, strict_format: bool = True) -> list[str]:
    """Validate data/ and return a list of error messages.

    fix:           rewrite files that are not in canonical YAML form.
    strict_format: report non-canonical files as errors (otherwise only as a notice).
    """
    errors: list[str] = []
    section_validator = _validator("sectionFile")
    category_validator = _validator("categoryFile")
    i18n_validator = _validator("i18nFile")

    index_path = rm.SECTIONS_DIR / "_index.yaml"
    index = rm.load_yaml(index_path)
    listed_sections = index.get("sections", [])
    on_disk_sections = sorted(p.name for p in rm.SECTIONS_DIR.iterdir() if p.is_dir())
    if sorted(listed_sections) != on_disk_sections:
        errors.append(f"{rel(index_path)}: sections {listed_sections} do not match folders {on_disk_sections}")

    ids: Counter[str] = Counter()
    urls: Counter[str] = Counter()
    valid_section_ids: set[str] = set()
    valid_category_keys: set[str] = set()
    valid_group_keys: set[str] = set()
    valid_entry_ids: set[str] = set()
    files: list[tuple[Path, Any, str]] = []

    for sec_id in listed_sections:
        sec_dir = rm.SECTIONS_DIR / sec_id
        sec_path = sec_dir / "_section.yaml"
        if not sec_path.exists():
            errors.append(f"{rel(sec_path)}: missing")
            continue
        valid_section_ids.add(sec_id)
        sec = rm.load_yaml(sec_path)
        files.append((sec_path, sec, "section"))
        errors += _schema_errors(section_validator, sec, sec_path)
        if sec.get("id") != sec_id:
            errors.append(f"{rel(sec_path)}: id {sec.get('id')!r} does not match folder {sec_id!r}")
        listed = sec.get("categories", [])
        on_disk = sorted(p.stem for p in sec_dir.glob("*.yaml") if p.name != "_section.yaml")
        if sorted(listed) != on_disk:
            errors.append(f"{rel(sec_path)}: categories {listed} do not match files {on_disk}")
        for cat_id in listed:
            cat_path = sec_dir / f"{cat_id}.yaml"
            if not cat_path.exists():
                continue
            cat_key = f"{sec_id}/{cat_id}"
            valid_category_keys.add(cat_key)
            cat = rm.load_yaml(cat_path)
            files.append((cat_path, cat, "category"))
            if not strict_format:
                # New entries get `added` stamped by the build; don't require it from contributors.
                cat = copy.deepcopy(cat)
                for entry in rm.iter_entries(cat.get("entries")):
                    if entry.get("url") and "kind" not in entry:
                        entry.setdefault("added", date.today().isoformat())
            errors += _schema_errors(category_validator, cat, cat_path)
            if cat.get("id") != cat_id:
                errors.append(f"{rel(cat_path)}: id {cat.get('id')!r} does not match file name {cat_id!r}")
            for node in cat.get("entries", []) or []:
                if "group" in node:
                    ids[f"group:{node.get('id')}"] += 0  # group ids only need to be unique per category
                    valid_group_keys.add(f"{cat_key}/{node.get('id')}")
            for entry in rm.iter_entries(cat.get("entries")):
                ids[entry.get("id")] += 1
                if entry.get("id"):
                    valid_entry_ids.add(entry["id"])
                desc = entry.get("description")
                if isinstance(desc, str) and BADGE_IN_TEXT_RE.search(desc):
                    errors.append(
                        f"{rel(cat_path)}: {entry.get('id')}: description contains a badge; "
                        "use the `repo`, `market`, `license` fields instead"
                    )
                if entry.get("url"):
                    urls[entry["url"]] += 1
            for acc in cat.get("accounts", []) or []:
                ids[acc.get("id")] += 1

    # Validate i18n translation overlay files in data/i18n/<lang>.yaml
    for lang in rm.LANGS:
        if lang == "en":
            continue
        i18n_file = rm.i18n_path(lang)
        if not i18n_file.exists():
            continue
        tr = rm.load_yaml(i18n_file) or {}
        files.append((i18n_file, tr, "i18n"))
        errors += _schema_errors(i18n_validator, tr, i18n_file)
        for sec_k in tr.get("sections") or {}:
            if sec_k not in valid_section_ids:
                errors.append(f"{rel(i18n_file)}: unknown section id {sec_k!r}")
        for cat_k in tr.get("categories") or {}:
            if cat_k not in valid_category_keys:
                errors.append(f"{rel(i18n_file)}: unknown category id {cat_k!r}")
        for grp_k in tr.get("groups") or {}:
            if grp_k not in valid_group_keys:
                errors.append(f"{rel(i18n_file)}: unknown group id {grp_k!r}")
        for ent_k, etr in (tr.get("entries") or {}).items():
            if ent_k not in valid_entry_ids:
                errors.append(f"{rel(i18n_file)}: unknown entry id {ent_k!r}")
            desc = (etr or {}).get("description")
            if isinstance(desc, str) and BADGE_IN_TEXT_RE.search(desc):
                errors.append(
                    f"{rel(i18n_file)}: {ent_k}: description contains a badge; "
                    "use the `repo`, `market`, `license` fields instead"
                )

    # Tags come from the controlled vocabulary; enrichment values need evidence.
    errors += enrich.vocabulary_errors()
    errors += synonyms_errors()
    if not errors:
        sections = rm.load_data()
        errors += enrich.evidence_errors(sections, enrich.load_vocabulary())
        for sec in sections:
            for c in sec["categories"]:
                ev_path = enrich.evidence_path(sec["id"], c["id"])
                if ev_path.exists():
                    files.append((ev_path, rm.load_yaml(ev_path), "evidence"))

    for entry_id, n in ids.items():
        if n > 1:
            errors.append(f"duplicate entry id {entry_id!r} ({n}×)")
    for url, n in urls.items():
        if n > 1:
            errors.append(f"duplicate primary url {url} ({n}×)")

    # Canonical formatting: files must equal their own canonical dump.
    for path, data, kind in files:
        if kind == "evidence":
            canonical = enrich.dump_evidence(data or {})
        elif kind == "i18n":
            canonical = rm.dump_yaml(rm.canonical_i18n(data or {}))
        else:
            canonical = rm.dump_yaml(rm.canonical_section(data) if kind == "section" else rm.canonical_category(data))
        if path.read_text(encoding="utf-8") != canonical:
            if fix:
                path.write_text(canonical, encoding="utf-8")
                print(f"🧹 Reformatted {rel(path)}")
            elif strict_format:
                errors.append(f"{rel(path)}: not in canonical form (run `python3 scripts/build.py --fix`)")
            else:
                print(f"ℹ️  {rel(path)} will be reformatted to canonical YAML on build.")
    return errors


# --------------------------------------------------------------------------- build steps


def stamp_added_dates() -> int:
    """Give new entries (URL but no `added`) today's date, writing it back into data/."""
    today = date.today().isoformat()
    stamped = 0
    for cat_path in sorted(rm.SECTIONS_DIR.glob("*/*.yaml")):
        if cat_path.name == "_section.yaml":
            continue
        cat = rm.load_yaml(cat_path)
        changed = False
        for entry in rm.iter_entries(cat.get("entries")):
            if entry.get("url") and "kind" not in entry and not entry.get("added"):
                entry["added"] = today
                changed = True
                stamped += 1
        if changed:
            cat_path.write_text(rm.dump_yaml(rm.canonical_category(cat)), encoding="utf-8")
    return stamped


def expected_outputs(site_url: str) -> list[tuple[Path, str]]:
    """Every generated file and its expected content, all derived from data/."""
    sections = rm.load_data()
    readmes = {lang: (path.read_text(encoding="utf-8") if path.exists() else "") for lang, path in rm.README_PATHS.items()}

    # README line numbers feed the catalog (`line`), and the catalog feeds the README's
    # "Recently Added" block, so iterate until the READMEs stop changing (normally twice).
    for _ in range(4):
        lines: dict[tuple, int] = {}
        rendered = {
            lang: rm.render_readme(sections, lang, readmes[lang], lines if lang == "en" else None)
            for lang in rm.LANGS
        }
        catalog = cat.build_catalog(sections, lines)
        updated = {
            lang: out.apply_readme_recent_block(
                rendered[lang], out.build_readme_recent_block(catalog, site_url, rendered[lang], lang=lang)
            )
            for lang in rm.LANGS
        }
        if updated == readmes:
            break
        readmes = updated
    else:  # pragma: no cover - would mean the RECENT block never settles
        raise RuntimeError("README rendering did not converge")

    outputs: list[tuple[Path, str]] = [(rm.README_PATHS[lang], readmes[lang]) for lang in rm.LANGS]
    outputs += [
        (out.OUTPUT_JSON, json.dumps(catalog, ensure_ascii=False, indent=2) + "\n"),
        (out.OUTPUT_LITE_JSON, json.dumps(out.build_directory_lite(catalog), ensure_ascii=False, separators=(",", ":")) + "\n"),
        (out.OUTPUT_PUBLIC_JSON, json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n"),
        (out.OUTPUT_SITEMAP, out.build_sitemap_xml(catalog, site_url)),
        (out.OUTPUT_FEED_XML, out.build_feed_xml(catalog, site_url)),
        (out.OUTPUT_RECENT_MD, out.build_recent_md(catalog, site_url, readmes["en"])),
        (out.OUTPUT_LLMS_TXT, out.build_llms_txt(catalog, site_url)),
        (out.OUTPUT_LLMS_FULL_TXT, out.build_llms_full_txt(catalog, site_url)),
    ]
    outputs += [
        (
            out.OUTPUT_I18N_DIR / f"{lang}.json",
            json.dumps(out.build_web_locale_bundle(catalog, lang), ensure_ascii=False, separators=(",", ":")) + "\n",
        )
        for lang in rm.LANGS
        if lang != "en"
    ]
    outputs.append((SEARCH_LEXICON_JSON, json.dumps(search_lexicon(), ensure_ascii=False, separators=(",", ":")) + "\n"))
    outputs += [
        (out.OUTPUT_LLMS_DIR / f"{sec['id']}.md", out.build_llms_section_md(sec, site_url, heading_level=1))
        for sec in catalog["sections"]
    ]
    return outputs


def search_lexicon() -> dict[str, Any]:
    """Tag vocabulary + synonyms, for the catalog search (web/src/lib/search)."""
    syn = rm.load_yaml(SYNONYMS_PATH) or {}
    return {
        "tags": {
            tag: {"facet": v["facet"], "meaning": v["meaning"], "aliases": v["aliases"]}
            for tag, v in enrich.load_vocabulary().items()
        },
        "tr": {str(k).lower(): list(v) for k, v in (syn.get("tr") or {}).items()},
        "en": {str(k).lower(): list(v) for k, v in (syn.get("en") or {}).items()},
    }


def synonyms_errors() -> list[str]:
    errors = []
    syn = rm.load_yaml(SYNONYMS_PATH) or {}
    for lang in syn:
        if lang not in ("tr", "en"):
            errors.append(f"data/synonyms.yaml: unknown language {lang!r}")
            continue
        for key, terms in (syn[lang] or {}).items():
            if not isinstance(terms, list) or not all(isinstance(t, str) and t for t in terms):
                errors.append(f"data/synonyms.yaml: {lang}.{key}: expected a list of terms")
    return errors


def stale_llms_files(outputs: list[tuple[Path, str]]) -> list[Path]:
    expected = {path for path, _ in outputs}
    return [p for p in out.OUTPUT_LLMS_DIR.glob("*.md") if p not in expected]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="validate and verify outputs without writing")
    group.add_argument("--fix", action="store_true", help="rewrite data files in canonical form before building")
    group.add_argument("--validate", action="store_true", help="only validate data/, write nothing")
    parser.add_argument(
        "--site-url",
        default=os.environ.get("SITE_URL", "https://awesome-blender.vercel.app"),
        help="base URL used in sitemap.xml, feed.xml and llms.txt",
    )
    args = parser.parse_args()

    stamped = 0 if (args.check or args.validate) else stamp_added_dates()
    if stamped:
        print(f"📅 Stamped `added` on {stamped} new entr{'y' if stamped == 1 else 'ies'}.")

    writing = not (args.check or args.validate)
    errors = validate(fix=writing, strict_format=args.check)
    if errors:
        print("❌ data/ is invalid:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    if args.validate:
        print("✅ data/ is valid.")
        return 0

    outputs = expected_outputs(args.site_url)

    if args.check:
        stale = [path for path, content in outputs if not path.exists() or path.read_text(encoding="utf-8") != content]
        stale += stale_llms_files(outputs)
        if stale:
            print("❌ Generated files are out of date with data/:", file=sys.stderr)
            for path in stale:
                print(f"  - {rel(path)}", file=sys.stderr)
            print("Edit data/**/*.yaml (not the generated files) and run `python3 scripts/build.py`.", file=sys.stderr)
            return 1
        print(f"✅ data/ is valid and all {len(outputs)} generated files match it.")
        return 0

    for path in stale_llms_files(outputs):
        path.unlink()
    for path, content in outputs:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    catalog_stats = json.loads(out.OUTPUT_JSON.read_text(encoding="utf-8"))["stats"]
    print(
        f"✅ Built {len(outputs)} files from data/: {catalog_stats['totalEntries']} entries "
        f"{catalog_stats['entryKinds']}, {catalog_stats['uniqueGithubRepos']} GitHub repos, "
        f"{catalog_stats['uniqueBlenderExtensions']} Blender Extensions."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
