#!/usr/bin/env python3
"""Snapshot GitHub and Vercel traffic into web/src/data/traffic.json.

GitHub keeps only 14 days of traffic, so each run merges the new daily rows
into the history already in the file: the stats page grows a longer record
over time. Run it daily (see .github/workflows/traffic.yml) or by hand:

    python3 scripts/traffic.py                   # GitHub only, through `gh`
    VERCEL_TOKEN=... python3 scripts/traffic.py  # GitHub + Vercel Web Analytics

GitHub data comes from `gh api`, so it uses whatever token `gh` has (GH_TOKEN
in CI). The traffic endpoints need push access to the repository, which the
default Actions GITHUB_TOKEN does not have, so CI passes a personal token.
Vercel is skipped when VERCEL_TOKEN is not set; the previous Vercel data in
the file is then kept as it was.
"""

from __future__ import annotations

import collections
import datetime as dt
import json
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "src" / "data" / "traffic.json"
CATALOG = ROOT / "web" / "src" / "data" / "directory_lite.json"

REPO = os.environ.get("TRAFFIC_REPO", "agmmnn/awesome-blender")
VERCEL_PROJECT = os.environ.get("VERCEL_PROJECT", "awesome-blender")
VERCEL_TEAM = os.environ.get("VERCEL_TEAM", "agmmnns-projects")
VERCEL_WINDOW_DAYS = 30
TOP_N = 10


def gh(path: str):
    result = subprocess.run(
        ["gh", "api", "-H", "Accept: application/vnd.github+json", path],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise SystemExit(f"gh api {path} failed: {result.stderr.strip()}")
    return json.loads(result.stdout)


def utc_today() -> dt.date:
    return dt.datetime.now(dt.timezone.utc).date()


def gh_lines(path: str, jq: str, accept: str = "application/vnd.github+json") -> list[str]:
    """Paginate a list endpoint and return one jq-extracted line per item."""
    result = subprocess.run(
        ["gh", "api", "--paginate", "-H", f"Accept: {accept}", path, "--jq", jq],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise SystemExit(f"gh api {path} failed: {result.stderr.strip()}")
    return [line for line in result.stdout.splitlines() if line]


def search_count(query: str) -> int:
    return gh(f"search/issues?q={urllib.parse.quote(query)}&per_page=1")["total_count"]


def month_range(first: str, last: str) -> list[str]:
    """Every YYYY-MM from first to last, inclusive."""
    year, month = map(int, first.split("-"))
    months = []
    while f"{year:04d}-{month:02d}" <= last:
        months.append(f"{year:04d}-{month:02d}")
        month += 1
        if month > 12:
            year, month = year + 1, 1
    return months


def cumulative_by_month(dates: list[str], until: str) -> list[dict]:
    per_month = collections.Counter(d[:7] for d in dates if d)
    if not per_month:
        return []
    total = 0
    rows = []
    for month in month_range(min(per_month), until):
        total += per_month.get(month, 0)
        rows.append({"date": f"{month}-01", "added": per_month.get(month, 0), "total": total})
    return rows


def star_history(previous: list[dict] | None, current: int) -> list[dict]:
    """Monthly cumulative stars. The full history is read from the stargazers
    list once (about one request per 100 stars); later runs only update the
    current month from the repository's star count."""
    this_month = utc_today().strftime("%Y-%m")
    if previous and os.environ.get("STARS_BACKFILL") != "1":
        rows = [r for r in previous if r["date"][:7] != this_month]
        last_total = rows[-1]["total"] if rows else 0
        rows.append({"date": f"{this_month}-01", "added": current - last_total, "total": current})
        return rows
    print("Backfilling star history from the stargazers list…", file=sys.stderr)
    dates = gh_lines(
        f"repos/{REPO}/stargazers?per_page=100",
        ".[].starred_at",
        accept="application/vnd.github.star+json",
    )
    rows = cumulative_by_month([d[:10] for d in dates], this_month)
    if rows:  # unstars are not in the list; let the current month match today's count
        rows[-1]["total"] = current
    return rows


def fetch_community() -> dict:
    contributors = json.loads(
        subprocess.run(
            ["gh", "api", f"repos/{REPO}/contributors?per_page=100"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout
    )
    people = [c for c in contributors if c.get("type") != "Bot" and not c["login"].endswith("[bot]")]
    repo_query = f"repo:{REPO}"
    return {
        "contributors": len(people),
        "top": [
            {"login": c["login"], "avatar": c["avatar_url"], "contributions": c["contributions"]}
            for c in people[:18]
        ],
        "mergedPrs": search_count(f"{repo_query} is:pr is:merged"),
        "openPrs": search_count(f"{repo_query} is:pr is:open"),
        "closedIssues": search_count(f"{repo_query} is:issue is:closed"),
        "openIssues": search_count(f"{repo_query} is:issue is:open"),
    }


def catalog_summary() -> dict | None:
    if not CATALOG.exists():
        return None
    data = json.loads(CATALOG.read_text())
    dates: list[str] = []
    sections = []
    for section in data["sections"]:
        count = 0
        for category in section["categories"]:
            for entry in category["entries"]:
                count += 1
                dates.append(str(entry.get("addedAt") or ""))
        sections.append({"id": section["id"], "title": section["title"], "emoji": section.get("emoji", ""), "count": count})
    today = utc_today()
    recent_cutoff = (today - dt.timedelta(days=30)).isoformat()
    return {
        "total": len(dates),
        "addedLast30": sum(1 for d in dates if d and d >= recent_cutoff),
        "monthly": cumulative_by_month(dates, today.strftime("%Y-%m")),
        "sections": sorted(sections, key=lambda s: -s["count"]),
    }


def day(timestamp: str) -> str:
    return timestamp[:10]


def merge_daily(old: list[dict], new: list[dict]) -> list[dict]:
    """Merge rows keyed by date; a newer snapshot wins for the same day."""
    by_date = {row["date"]: row for row in old}
    for row in new:
        by_date[row["date"]] = {**by_date.get(row["date"], {}), **row}
    return [by_date[d] for d in sorted(by_date)]


def fetch_github(previous: dict | None) -> dict:
    views = gh(f"repos/{REPO}/traffic/views")
    clones = gh(f"repos/{REPO}/traffic/clones")
    referrers = gh(f"repos/{REPO}/traffic/popular/referrers")
    paths = gh(f"repos/{REPO}/traffic/popular/paths")
    repo = gh(f"repos/{REPO}")

    rows: dict[str, dict] = {}
    for v in views.get("views", []):
        rows.setdefault(day(v["timestamp"]), {"date": day(v["timestamp"])}).update(
            views=v["count"], uniques=v["uniques"]
        )
    for c in clones.get("clones", []):
        rows.setdefault(day(c["timestamp"]), {"date": day(c["timestamp"])}).update(
            clones=c["count"], cloneUniques=c["uniques"]
        )

    prefix = f"/{REPO}"
    today = utc_today().isoformat()
    old = previous or {}
    stars = [s for s in old.get("stars", []) if s["date"] != today]
    stars.append(
        {
            "date": today,
            "stars": repo["stargazers_count"],
            "forks": repo["forks_count"],
        }
    )

    stars.sort(key=lambda s: s["date"])

    history = star_history(old.get("starHistory"), repo["stargazers_count"])
    try:
        community = fetch_community()
    except Exception as error:  # keep the last good numbers, but say so
        print(f"::warning::GitHub community fetch failed: {error}", file=sys.stderr)
        community = old.get("community")

    return {
        "daily": merge_daily(old.get("daily", []), list(rows.values())),
        "window": {
            "views": views.get("count", 0),
            "uniques": views.get("uniques", 0),
            "clones": clones.get("count", 0),
            "cloneUniques": clones.get("uniques", 0),
        },
        "referrers": [
            {"name": r["referrer"], "views": r["count"], "uniques": r["uniques"]}
            for r in referrers[:TOP_N]
        ],
        "paths": [
            {
                "path": p["path"].removeprefix(prefix) or "/",
                "views": p["count"],
                "uniques": p["uniques"],
            }
            for p in paths[:TOP_N]
        ],
        "stars": stars,
        "starHistory": history,
        "createdAt": repo["created_at"][:10],
        "community": community,
    }


def vercel(endpoint: str, token: str, **params) -> dict:
    query = urllib.parse.urlencode(
        {"projectId": VERCEL_PROJECT, "slug": VERCEL_TEAM, **params}
    )
    request = urllib.request.Request(
        f"https://api.vercel.com/v1/query/web-analytics/{endpoint}?{query}",
        headers={"Authorization": f"Bearer {token}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")[:300]
        raise RuntimeError(f"{endpoint} {params.get('by', '')}: HTTP {error.code} {detail}") from None


def fetch_vercel(token: str, previous: dict | None) -> dict:
    until = utc_today()
    since = until - dt.timedelta(days=VERCEL_WINDOW_DAYS - 1)
    window = {"since": since.isoformat(), "until": until.isoformat()}

    def breakdown(dimension: str, empty: str, limit: int = TOP_N) -> list[dict]:
        rows = vercel(
            "visits/aggregate", token, by=dimension, limit=limit, **window
        )["data"]
        result = [
            {
                "name": row.get(dimension) or empty,
                "visitors": row.get("visitors", 0),
                "pageviews": row.get("pageviews", 0),
            }
            for row in rows
        ]
        # The API folds the long tail into "Others"; keep it at the end.
        return sorted(result, key=lambda r: (r["name"] == "Others", -r["visitors"]))

    daily = [
        {
            "date": day(row["timestamp"]),
            "pageviews": row.get("pageviews", 0),
            "visitors": row.get("visitors", 0),
        }
        for row in vercel("visits/aggregate", token, by="day", **window)["data"]
    ]
    totals = vercel("visits/count", token, **window)["data"]

    # Page views by weekday (Monday first) and hour, in UTC. Hourly buckets
    # are asked for a week at a time to stay within the API's bucket limit;
    # if they still fail, the rest of the snapshot goes ahead without them.
    heatmap: list[list[int]] | None = [[0] * 24 for _ in range(7)]
    try:
        start = since
        while start <= until:
            end = min(start + dt.timedelta(days=6), until)
            rows = vercel(
                "visits/aggregate", token, by="hour",
                since=start.isoformat(), until=end.isoformat(),
            )["data"]
            for row in rows:
                moment = dt.datetime.fromisoformat(row["timestamp"].replace("Z", "+00:00"))
                heatmap[moment.weekday()][moment.hour] += row.get("pageviews", 0)
            start = end + dt.timedelta(days=1)
    except Exception as error:  # noqa: BLE001 - optional view
        print(f"::warning::Vercel hourly view skipped: {error}")
        heatmap = (previous or {}).get("heatmap")

    result = {
        "daily": merge_daily((previous or {}).get("daily", []), daily),
        "window": {
            "days": VERCEL_WINDOW_DAYS,
            "pageviews": totals.get("pageviews", 0),
            "visitors": totals.get("visitors", 0),
        },
        "referrers": breakdown("referrerHostname", "Direct"),
        "pages": breakdown("requestPath", "/"),
        "countries": breakdown("country", "Unknown", limit=100),
        "heatmap": heatmap,
        "devices": breakdown("deviceType", "Unknown"),
        "os": breakdown("osName", "Unknown"),
    }
    if result["heatmap"] is None:
        del result["heatmap"]
    return result


def main() -> int:
    previous = json.loads(OUT.read_text()) if OUT.exists() else {}

    data = {
        "updatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "repo": REPO,
        "github": fetch_github(previous.get("github")),
        "vercel": previous.get("vercel"),
        "catalog": catalog_summary(),
    }

    token = os.environ.get("VERCEL_TOKEN")
    if token:
        try:
            data["vercel"] = fetch_vercel(token, previous.get("vercel"))
        except Exception as error:  # keep the last good snapshot, but say so
            print(f"::warning::Vercel analytics fetch failed: {error}", file=sys.stderr)
    else:
        print("VERCEL_TOKEN not set; keeping previous Vercel data.", file=sys.stderr)

    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    gh_days = len(data["github"]["daily"])
    print(f"Wrote {OUT.relative_to(ROOT)}: {gh_days} GitHub days, vercel={'yes' if data['vercel'] else 'no'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
