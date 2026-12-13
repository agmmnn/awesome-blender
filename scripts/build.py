#!/usr/bin/env python3
"""
Build everything from the YAML source of truth in `data/`.

    data/**/*.yaml ──► README.md, README_ZH.md ──► web/scripts/build_catalog.py
                                                    (catalog.json, llms*.txt, RECENT.md, feed.xml, …)

Steps:
  1. Validate every data file against data/schema.json, plus cross-file rules
     (unique ids, category files match `_section.yaml`, canonical formatting).
  2. Stamp `added: <today>` on new entries that have a URL but no date.
  3. Render README.md and README_ZH.md from data/ + templates/.
  4. Write web/src/data/added_dates.json from the `added` fields.
  5. Run web/scripts/build_catalog.py, which derives every other output.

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
import subprocess
import sys
from collections import Counter
from datetime import date
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import readme_model as rm  # noqa: E402

SCHEMA_PATH = rm.DATA_DIR / "schema.json"
ADDED_DATES_JSON = rm.ROOT_DIR / "web" / "src" / "data" / "added_dates.json"
BUILD_CATALOG = rm.ROOT_DIR / "web" / "scripts" / "build_catalog.py"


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

    index_path = rm.SECTIONS_DIR / "_index.yaml"
    index = rm.load_yaml(index_path)
    listed_sections = index.get("sections", [])
    on_disk_sections = sorted(p.name for p in rm.SECTIONS_DIR.iterdir() if p.is_dir())
    if sorted(listed_sections) != on_disk_sections:
        errors.append(f"{rel(index_path)}: sections {listed_sections} do not match folders {on_disk_sections}")

    ids: Counter[str] = Counter()
    urls: Counter[str] = Counter()
    files: list[tuple[Path, Any, str]] = []

    for sec_id in listed_sections:
        sec_dir = rm.SECTIONS_DIR / sec_id
        sec_path = sec_dir / "_section.yaml"
        if not sec_path.exists():
            errors.append(f"{rel(sec_path)}: missing")
            continue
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
            for entry in rm.iter_entries(cat.get("entries")):
                ids[entry.get("id")] += 1
                if entry.get("url"):
                    urls[entry["url"]] += 1
            for acc in cat.get("accounts", []) or []:
                ids[acc.get("id")] += 1

    for entry_id, n in ids.items():
        if n > 1:
            errors.append(f"duplicate entry id {entry_id!r} ({n}×)")
    for url, n in urls.items():
        if n > 1:
            errors.append(f"duplicate primary url {url} ({n}×)")

    # Canonical formatting: files must equal their own canonical dump.
    for path, data, kind in files:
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


def render_added_dates(sections: list[dict[str, Any]]) -> str:
    dates = {}
    for sec in sections:
        for cat in sec["categories"]:
            for entry in rm.iter_entries(cat.get("entries")):
                if entry.get("url") and entry.get("added") and "kind" not in entry:
                    dates[entry["url"]] = entry["added"]
    ordered = {k: dates[k] for k in sorted(dates, key=str.lower)}
    return json.dumps(ordered, ensure_ascii=False, indent=2) + "\n"


def expected_outputs() -> list[tuple[Path, str]]:
    sections = rm.load_data()
    outputs = []
    for lang, path in rm.README_PATHS.items():
        current = path.read_text(encoding="utf-8") if path.exists() else ""
        outputs.append((path, rm.render_readme(sections, lang, current)))
    outputs.append((ADDED_DATES_JSON, render_added_dates(sections)))
    return outputs


def run_build_catalog(check: bool) -> int:
    cmd = [sys.executable, str(BUILD_CATALOG)] + (["--check"] if check else [])
    return subprocess.call(cmd, cwd=rm.ROOT_DIR)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="validate and verify outputs without writing")
    group.add_argument("--fix", action="store_true", help="rewrite data files in canonical form before building")
    group.add_argument("--validate", action="store_true", help="only validate data/, write nothing")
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

    if args.check:
        for path, content in expected_outputs():
            if not path.exists() or path.read_text(encoding="utf-8") != content:
                print(
                    f"❌ {rel(path)} is out of date with data/. Edit data/**/*.yaml (not the README) and run "
                    "`python3 scripts/build.py`.",
                    file=sys.stderr,
                )
                return 1
        print("✅ data/ is valid and README.md, README_ZH.md, added_dates.json match it.")
        return run_build_catalog(check=True)

    for path, content in expected_outputs():
        path.write_text(content, encoding="utf-8")
    print("✅ Rendered README.md, README_ZH.md and added_dates.json from data/.")
    return run_build_catalog(check=False)


if __name__ == "__main__":
    raise SystemExit(main())
