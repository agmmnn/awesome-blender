/**
 * Run the retrieval eval set against the catalog search.
 *
 *   bun scripts/evals/run.ts                 # dev split (use while tuning)
 *   bun scripts/evals/run.ts --split holdout # report only; do not tune against it
 *   bun scripts/evals/run.ts --split all --verbose
 *   bun scripts/evals/run.ts --min-hit5 0.8  # exit 1 below this hit@5 (CI)
 *
 * Metrics, over positive scenarios:
 *   hit@1 / hit@5  a relevant entry is ranked first / in the top 5
 *   MRR            mean reciprocal rank of the first relevant entry (top 10)
 *   recall@10      share of each scenario's relevant entries found in the top 10
 *   confident      the search judged its top result a good match
 * and over negative scenarios:
 *   rejected       the search did not claim a confident match
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
    buildIndex,
    search,
    type CatalogLike,
    type Lexicon,
    type SearchFilters,
} from "../../web/src/lib/search/index.ts";

interface Scenario {
    id: string;
    split: "dev" | "holdout";
    lang: string;
    query: string;
    relevant?: string[];
    filters?: SearchFilters;
    negative?: boolean;
}

const root = join(import.meta.dir, "..", "..");
const args = process.argv.slice(2);
const opt = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
};
const split = opt("--split") ?? "dev";
const verbose = args.includes("--verbose");
const minHit5 = opt("--min-hit5") ? Number(opt("--min-hit5")) : undefined;

const catalog = JSON.parse(
    readFileSync(join(root, "web/src/data/catalog.json"), "utf8")
) as CatalogLike;
const lexicon = JSON.parse(
    readFileSync(join(root, "web/src/data/search_lexicon.json"), "utf8")
) as Lexicon;
const scenarios = (
    Bun.YAML.parse(
        readFileSync(join(root, "scripts/evals/scenarios.yaml"), "utf8")
    ) as { scenarios: Scenario[] }
).scenarios.filter((s) => split === "all" || s.split === split);

const index = buildIndex(catalog, lexicon);

let hit1 = 0,
    hit5 = 0,
    mrr = 0,
    recall = 0,
    confident = 0,
    positives = 0,
    negatives = 0,
    rejected = 0;
const rows: string[] = [];

for (const s of scenarios) {
    const res = search(index, s.query, { filters: s.filters, limit: 10 });
    const ids = res.results.map((r) => r.entry.id);
    if (s.negative) {
        negatives++;
        const ok = !res.confident;
        if (ok) rejected++;
        rows.push(
            `${ok ? "✓" : "✗"} ${s.id.padEnd(28)} negative  top=${ids[0] ?? "-"} cov=${(res.results[0]?.coverage ?? 0).toFixed(2)}`
        );
        continue;
    }
    positives++;
    const relevant = new Set(s.relevant ?? []);
    const rank = ids.findIndex((id) => relevant.has(id));
    if (rank === 0) hit1++;
    if (rank >= 0 && rank < 5) hit5++;
    if (rank >= 0) mrr += 1 / (rank + 1);
    recall +=
        ids.filter((id) => relevant.has(id)).length /
        Math.max(relevant.size, 1);
    if (res.confident) confident++;
    const ok = rank >= 0 && rank < 5;
    rows.push(
        `${ok ? "✓" : "✗"} ${s.id.padEnd(28)} rank=${rank < 0 ? "-" : rank + 1}  top=${ids.slice(0, 3).join(", ")}${res.confident ? "" : "  (not confident)"}`
    );
    if (verbose && !ok) {
        rows.push(`    query: ${s.query}`);
        rows.push(
            `    concepts: ${res.concepts.map((c) => `${c.text}→[${c.terms.join(" ")}]`).join("  ")}`
        );
    }
}

const pct = (n: number, d: number) =>
    d ? `${((100 * n) / d).toFixed(0)}%` : "n/a";
console.log(rows.join("\n"));
console.log(
    `\nsplit=${split}  scenarios=${scenarios.length} (positive ${positives}, negative ${negatives})`
);
console.log(
    `hit@1 ${pct(hit1, positives)}  hit@5 ${pct(hit5, positives)}  MRR ${(positives ? mrr / positives : 0).toFixed(3)}  ` +
        `recall@10 ${pct(recall, positives)}  confident ${pct(confident, positives)}  negatives rejected ${pct(rejected, negatives)}`
);

if (minHit5 !== undefined && positives && hit5 / positives < minHit5) {
    console.error(`hit@5 below ${minHit5}`);
    process.exit(1);
}
