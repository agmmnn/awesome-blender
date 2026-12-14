# Contributing to Awesome Blender

Contributions are always welcome! Before opening a pull request, please review the guidelines below to keep **Awesome Blender** high-signal, well-organized, and easy to maintain.

---

## 🎯 Scope & Quality Standards

The purpose of this list is to curate the best add-ons, extensions, standalone tools, tutorials, and resources for **Blender** artists, hobbyists, developers, and researchers—with a strong focus on **open-source and free** tools.

### ✅ What We Accept

- **Open-source and free resources** that are actively maintained and compatible with modern Blender releases (**Blender 3.6 LTS / 4.x+**).
- **Official or community-verified extensions** listed on the [Blender Extensions Platform](https://extensions.blender.org/) or well-documented repositories with real releases and community adoption.
- **Paid add-ons or tools (`💰`)** _only_ if they are widely recognized across the Blender/3D community or solve a major workflow problem with no comparable open-source alternative in the list.

### 🚫 What We Do Not Accept

1. **Day-0 or untested repositories:** Brand-new projects without releases, documentation, real-world testing, community adoption, or an approved [Blender Extensions](https://extensions.blender.org/) listing.
2. **Promotional / SaaS / SEO spam:** Generic web services, AI wrappers without a dedicated Blender integration, affiliate/referral links, or paid services submitted primarily for backlinks.
3. **Obsolete or abandoned tools:** Legacy Blender 2.79 / early 2.80 scripts that no longer work on modern Blender versions.
4. **Trivial single-operator scripts:** Minor one-off scripts or paid micro-assets that do not offer broad utility.

---

## 📐 Where Entries Live

`README.md` and the localized READMEs under `docs/README.*.md` (`zh`, `ru`, `ja`, `es`, `fr`, `tr`) are **generated**. Every entry lives in a YAML file under [`data/sections/`](../data/sections), one file per category, in the same order as the README:

```
data/sections/<section>/_section.yaml     section heading, intro and category order
data/sections/<section>/<category>.yaml   category heading and its entries (English)
data/i18n/<lang>.yaml                     optional localized overlays (zh, ru, ja, es, fr, tr)
data/schema.json                          what each field may contain
```

For example, **Add-ons → GameDev** is `data/sections/add-ons/gamedev.yaml`. Add your entry where it belongs in that file (inside a `group` if the category has sub-groups). You only need to write English — translations in `data/i18n/<lang>.yaml` are optional and fall back to English automatically.

### 1. Entry Template

```yaml
- id: tool-name # unique, lowercase, hyphenated
  title: Tool Name
  url: https://example.com
  description: Concise, neutral description starting with a capital letter.
  repo: https://github.com/user/repo # optional: source repository badge
  license: gpl # optional: gpl | mit | zero | cc | by | nc
```

Optional fields:

- `paid: true` — paid add-on or tool (rendered as `💰`).
- `market: https://superhivemarket.com/products/example` — Superhive (Blender Market) badge.
- `license_url: https://example.com/license` — links the license badge.
- `media: video | playlist | channel | doc | course` — tutorials (rendered as `▷`, `☰`, `☷`, `🧾`, `📦`). For tutorials, write the title without a trailing period, e.g. `title: Blender Donut Tutorial by Blender Guru`.

Leave out `added`: the date is filled in automatically when your entry is merged. `fmt` is rarely needed: `fmt: {no_period: true}` keeps a tutorial title such as a channel name without the trailing period.

### 2. Description Style

- Start with a capital letter. **Do not** start with filler like `is a...`, `is an...` or `this add-on...`.
- Avoid marketing buzzwords (`"revolutionary"`, `"ultimate"`, `"best"`).
- Descriptions are Markdown: inline links such as `[[docs]](https://example.com/docs)` are allowed at the end.
- Tutorials: avoid hardcoding Blender version numbers unless the tutorial is version-specific.

### 3. Check Your Change (optional)

CI validates every PR. To check locally:

```bash
pip install -r scripts/requirements.txt
python3 scripts/build.py --validate   # schema, unique ids, YAML formatting
python3 scripts/build.py              # regenerate README.md, docs/README.*.md and the web catalog
```

Indentation and key order do not need to be perfect: the build rewrites `data/` into its canonical YAML layout.

Already have a README-style line? `scripts/add_entry.py` converts it into a YAML entry in the right file:

```bash
python3 scripts/add_entry.py add-ons/gamedev "- [Tool Name](https://example.com) : Concise description. ![][mit]"
```

### 4. Agent Metadata (optional)

Entries can carry extra fields that the README does not show but that the web directory and AI agents use to recommend tools:

```yaml
install: extensions # builtin | extensions | github-release | zip | pip | marketplace | standalone | web | other
blender: { min: "4.2" } # add `max` only if it is known to break on newer versions
engines: [godot] # game engines it targets
agent: { mcp: true, headless: true } # what an AI agent can drive: mcp, cli, python_api, headless
tags: [retopology, game-assets] # task tags from data/vocabulary.yaml
```

`tags` must come from [`data/vocabulary.yaml`](../data/vocabulary.yaml). Every other field (and a `license` added this way) needs evidence in `data/evidence/<section>/<category>.yaml`: the source URL, a short verbatim quote and a confidence of `high` or `medium`. The build rejects values without matching evidence. [`scripts/enrich.py`](../scripts/enrich.py) lists the entries to research (`todo`) and applies researched proposals together with their evidence (`apply`).

---

## 🔄 Pull Request Checklist

- **One resource per PR:** Submit a separate pull request for each resource so it can be reviewed independently.
- **Edit `data/` only:** Add your entry to the right file under [`data/sections/`](../data/sections). Do **not** edit [`README.md`](../README.md), `docs/README.*.md`, [`docs/RECENT.md`](../docs/RECENT.md) or files under `web/` by hand — they are generated from `data/` and rebuilt automatically after merge.
- **Verify links:** Every PR is automatically checked by `scripts/build.py --validate` (schema and unique ids; YAML layout is normalized automatically after merge) and **Lychee** (broken-link checker). Ensure all URLs return `200 OK` without unnecessary tracking parameters.

---

## 📄 License

By contributing to **Awesome Blender**, you agree that your contributions will be licensed under [**CC0 1.0 Universal**](../LICENSE).
