/**
 * Catalog search: field-weighted BM25 over the generated catalog, with query expansion from the
 * tag vocabulary (data/vocabulary.yaml) and the synonym lexicon (data/synonyms.yaml), so Turkish
 * and loosely worded English requests reach the English catalog.
 *
 * Shared by the MCP server and the eval runner (scripts/evals/run.ts). Pure functions, no I/O: callers
 * pass in web/src/data/catalog.json and web/src/data/search_lexicon.json.
 */

export type AgentCapability = "mcp" | "cli" | "python_api" | "headless";

interface Localized {
  en: string;
  zh?: string;
}

export interface SearchableEntry {
  id: string;
  kind?: string;
  sectionId: string;
  categoryId: string;
  title: Localized;
  url: string | null;
  description?: Localized | null;
  subgroup?: Localized | null;
  isPaid?: boolean;
  licenses?: string[];
  mediaType?: string | null;
  install?: string;
  blender?: { min?: string; max?: string };
  tags?: string[];
  engines?: string[];
  agent?: Partial<Record<AgentCapability, boolean>>;
}

export interface CatalogLike {
  sections: {
    id: string;
    title: Localized;
    categories: { id: string; title: Localized; entries?: SearchableEntry[] }[];
  }[];
}

export interface Lexicon {
  tags: Record<string, { facet: string; meaning: string; aliases: string[] }>;
  tr: Record<string, string[]>;
  en: Record<string, string[]>;
}

export interface SearchFilters {
  /** Only entries that are not paid. */
  free?: boolean;
  /** Any of these license codes (gpl, mit, zero, cc, by, nc). */
  license?: string[];
  /** Any of these engines. */
  engines?: string[];
  /** All of these agent capabilities. */
  agent?: AgentCapability[];
  /** Any of these install routes. */
  install?: string[];
  /** Works with this Blender version ("4.2"): min <= version <= max. Entries without data are kept. */
  blender?: string;
  /** Section id (add-ons, ai-mcp, resources, standalone, tutorials, social). */
  section?: string;
  /** Category id, e.g. "add-ons/modeling". */
  category?: string;
  /** All of these tags. */
  tags?: string[];
}

export interface SearchResult {
  entry: SearchableEntry;
  score: number;
  /** Share of the query's concepts this entry matched (0–1). */
  coverage: number;
  /** The query words this entry matched. */
  matched: string[];
}

export interface SearchResponse {
  results: SearchResult[];
  /**
   * False when nothing matches the request well enough to recommend. Agents should then say the
   * catalog has nothing for it instead of presenting the top results.
   */
  confident: boolean;
  /** How the query was understood: each concept and the terms it expanded to. */
  concepts: { text: string; terms: string[] }[];
}

// --------------------------------------------------------------------------- text processing

const FOLD: Record<string, string> = {
  ı: "i",
  ş: "s",
  ğ: "g",
  ç: "c",
  ö: "o",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
};

export function fold(text: string): string {
  return text
    .replace(/İ/g, "i")
    .toLowerCase()
    .replace(/[ışğçöüâîû]/g, (c) => FOLD[c] ?? c)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
}

function rawTokens(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 || /\d/.test(t));
}

/** A light English stemmer: plural, -ing, -ed and a trailing e, so "baking" ≈ "bake". */
export function stem(token: string): string {
  let t = token;
  if (/^\d/.test(t)) return t;
  if (t.length > 4 && t.endsWith("ies")) t = t.slice(0, -3) + "y";
  else if (t.length > 4 && /(s|x|z|ch|sh)es$/.test(t)) t = t.slice(0, -2);
  else if (t.length > 3 && t.endsWith("s") && !/(ss|us|is)$/.test(t))
    t = t.slice(0, -1);
  if (t.length > 5 && t.endsWith("ing")) t = t.slice(0, -3);
  else if (t.length > 5 && t.endsWith("ed")) t = t.slice(0, -2);
  if (t.length > 3 && /([b-df-hj-np-tv-z])\1$/.test(t)) t = t.slice(0, -1);
  if (t.length > 3 && t.endsWith("e")) t = t.slice(0, -1);
  return t;
}

const STOPWORDS = new Set(
  [
    // English
    "a an the and or for of to in on at with without by from into onto is are be can could how what which who",
    "i we you want wants need needs my our me it its that this these those using use used like best good some any",
    "make do get way quickly easily easy really very more most just also inside within there here than then",
    "tool tools blender",
    // Turkish (folded)
    "ve ile icin bir bu su da de ki mi mu ne nasil neden hangi nedir istiyorum istiyoruz isterim olan olarak gibi",
    "cok daha en kolay kolaylastiran etmek etmeyi etme yapmak yapmayi yapilir yapabilecegim bulmak lazim gerek var",
    "icinde uzerinde uzerinden kullanarak kullanan ise veya ya bana benim",
  ]
    .join(" ")
    .split(" "),
);

// --------------------------------------------------------------------------- index

const FIELD_WEIGHTS = {
  title: 3,
  tag: 2,
  tagWords: 1.2,
  description: 1,
  category: 0.7,
  facts: 0.8,
};
const K1 = 1.2;
const B = 0.6;

interface IndexedDoc {
  entry: SearchableEntry;
  tf: Map<string, number>;
  length: number;
}

export interface SearchIndex {
  docs: IndexedDoc[];
  df: Map<string, number>;
  avgLength: number;
  lexicon: PreparedLexicon;
}

interface PreparedLexicon {
  /** folded key -> English terms */
  tr: Map<string, string[]>;
  /** tr keys usable as stems (4+ letters), longest first */
  trStems: string[];
  en: Map<string, string[]>;
  /** folded tag name or alias (words joined by a space) -> tag */
  tagByPhrase: Map<string, string>;
  /** multi-word phrases from every source, as folded word sequences */
  maxPhraseWords: number;
  tags: Lexicon["tags"];
}

function phraseKey(text: string): string {
  return rawTokens(text).join(" ");
}

function prepareLexicon(lexicon: Lexicon): PreparedLexicon {
  const tr = new Map<string, string[]>();
  const en = new Map<string, string[]>();
  const tagByPhrase = new Map<string, string>();
  let maxPhraseWords = 1;
  const note = (key: string) =>
    (maxPhraseWords = Math.max(maxPhraseWords, key.split(" ").length));
  for (const [k, v] of Object.entries(lexicon.tr)) {
    const key = phraseKey(k);
    if (key) (tr.set(key, v), note(key));
  }
  for (const [k, v] of Object.entries(lexicon.en)) {
    const key = phraseKey(k);
    if (key) (en.set(key, v), note(key));
  }
  for (const [tag, info] of Object.entries(lexicon.tags)) {
    for (const name of [tag, ...info.aliases]) {
      const key = phraseKey(name);
      if (key && !tagByPhrase.has(key)) (tagByPhrase.set(key, tag), note(key));
    }
  }
  const trStems = [...tr.keys()]
    .filter((k) => !k.includes(" ") && k.length >= 4)
    .sort((a, b) => b.length - a.length);
  return { tr, trStems, en, tagByPhrase, maxPhraseWords, tags: lexicon.tags };
}

function addTerms(
  tf: Map<string, number>,
  text: string | null | undefined,
  weight: number,
): number {
  if (!text) return 0;
  let n = 0;
  let prev: string | null = null;
  for (const tok of rawTokens(text)) {
    const s = stem(tok);
    tf.set(s, (tf.get(s) ?? 0) + weight);
    n += weight;
    if (prev) {
      const bg = `${prev}_${s}`;
      tf.set(bg, (tf.get(bg) ?? 0) + weight);
    }
    prev = s;
  }
  return n;
}

function stripMarkdown(text: string): string {
  return text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*_]/g, "");
}

export function iterEntries(catalog: CatalogLike): SearchableEntry[] {
  const out: SearchableEntry[] = [];
  for (const sec of catalog.sections)
    for (const cat of sec.categories)
      for (const e of cat.entries ?? []) if (e.url) out.push(e);
  return out;
}

export function buildIndex(
  catalog: CatalogLike,
  lexicon: Lexicon,
): SearchIndex {
  const prepared = prepareLexicon(lexicon);
  const categoryTitles = new Map<string, string>();
  for (const sec of catalog.sections)
    for (const cat of sec.categories)
      categoryTitles.set(cat.id, `${sec.title.en} ${cat.title.en}`);

  const docs: IndexedDoc[] = [];
  const df = new Map<string, number>();
  for (const entry of iterEntries(catalog)) {
    const tf = new Map<string, number>();
    let length = 0;
    length += addTerms(tf, entry.title.en, FIELD_WEIGHTS.title);
    length += addTerms(
      tf,
      entry.description ? stripMarkdown(entry.description.en) : "",
      FIELD_WEIGHTS.description,
    );
    length += addTerms(
      tf,
      `${categoryTitles.get(entry.categoryId) ?? ""} ${entry.subgroup?.en ?? ""}`,
      FIELD_WEIGHTS.category,
    );
    for (const tag of entry.tags ?? []) {
      tf.set(`#${tag}`, (tf.get(`#${tag}`) ?? 0) + FIELD_WEIGHTS.tag);
      length += FIELD_WEIGHTS.tag;
      for (const alias of [tag, ...(prepared.tags[tag]?.aliases ?? [])]) {
        length += addTerms(tf, alias, FIELD_WEIGHTS.tagWords);
      }
    }
    const factItems = [
      ...(entry.engines ?? []),
      ...Object.entries(entry.agent ?? {})
        .filter(([, v]) => v)
        .map(([k]) => (k === "python_api" ? "python api" : k)),
      entry.mediaType ?? "",
      entry.kind === "item" && entry.sectionId === "tutorials"
        ? "tutorial"
        : "",
      entry.isPaid ? "paid" : "free",
    ];
    for (const fact of factItems) {
      length += addTerms(tf, fact, FIELD_WEIGHTS.facts);
    }
    for (const term of tf.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    docs.push({ entry, tf, length });
  }
  const avgLength =
    docs.reduce((s, d) => s + d.length, 0) / Math.max(docs.length, 1);
  return { docs, df, avgLength, lexicon: prepared };
}

// --------------------------------------------------------------------------- query

interface Concept {
  text: string;
  terms: Map<string, number>;
}

function expandInto(
  terms: Map<string, number>,
  phrase: string,
  weight: number,
  lex: PreparedLexicon,
) {
  const key = phraseKey(phrase);
  const tag = lex.tagByPhrase.get(key);
  if (tag) {
    // The tag's own name is a strong signal; an alias ("hdri" for lighting) is a broader one.
    const tagWeight = weight * (key === phraseKey(tag) ? 1.3 : 0.7);
    terms.set(`#${tag}`, Math.max(terms.get(`#${tag}`) ?? 0, tagWeight));
  }
  const words = key.split(" ").filter((tok) => tok && !STOPWORDS.has(tok));
  if (words.length >= 2) {
    // Reward exact adjacent bigrams & joined compounds ("low_poly", "lowpoly");
    // demote isolated split unigrams so "low poly" doesn't over-match "Poly Haven".
    for (let j = 0; j < words.length - 1; j++) {
      const bg = `${stem(words[j])}_${stem(words[j + 1])}`;
      terms.set(bg, Math.max(terms.get(bg) ?? 0, weight * 1.6));
    }
    const joined = stem(words.join(""));
    if (joined.length >= 4) {
      terms.set(joined, Math.max(terms.get(joined) ?? 0, weight * 1.4));
    }
    for (const tok of words) {
      const s = stem(tok);
      terms.set(s, Math.max(terms.get(s) ?? 0, weight * 0.25));
    }
    return;
  }
  for (const tok of words) {
    const s = stem(tok);
    terms.set(s, Math.max(terms.get(s) ?? 0, weight));
  }
}

function trLookup(token: string, lex: PreparedLexicon): string[] | undefined {
  const exact = lex.tr.get(token);
  if (exact) return exact;
  for (const key of lex.trStems) {
    if (token.startsWith(key) && token.length - key.length <= 7)
      return lex.tr.get(key);
  }
  return undefined;
}

function parseQuery(query: string, lex: PreparedLexicon): Concept[] {
  const tokens = rawTokens(query);
  const concepts: Concept[] = [];
  let i = 0;
  while (i < tokens.length) {
    // Longest multi-word phrase first ("yapay zeka", "motion capture", "hard surface").
    let matched = false;
    for (let n = Math.min(lex.maxPhraseWords, tokens.length - i); n >= 2; n--) {
      const phrase = tokens.slice(i, i + n).join(" ");
      const tr = lex.tr.get(phrase);
      const en = lex.en.get(phrase);
      const tag = lex.tagByPhrase.get(phrase);
      if (tr || en || tag) {
        const terms = new Map<string, number>();
        expandInto(terms, phrase, 1, lex);
        for (const t of tr ?? []) expandInto(terms, t, 1, lex);
        for (const t of en ?? []) expandInto(terms, t, 0.8, lex);
        concepts.push({ text: phrase, terms });
        i += n;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    const tok = tokens[i++];
    if (STOPWORDS.has(tok)) continue;
    const terms = new Map<string, number>();
    expandInto(terms, tok, 1, lex);
    for (const t of trLookup(tok, lex) ?? []) expandInto(terms, t, 1, lex);
    for (const t of lex.en.get(tok) ?? lex.en.get(stem(tok)) ?? [])
      expandInto(terms, t, 0.8, lex);
    if (terms.size) concepts.push({ text: tok, terms });
  }
  return concepts;
}

// --------------------------------------------------------------------------- filters

function versionKey(v: string): number {
  const [major = 0, minor = 0] = v.split(".").map((x) => parseInt(x, 10) || 0);
  return major * 1000 + minor;
}

export function matchesFilters(
  entry: SearchableEntry,
  f: SearchFilters,
): boolean {
  if (f.free && entry.isPaid) return false;
  if (f.section && entry.sectionId !== f.section) return false;
  if (f.category && entry.categoryId !== f.category) return false;
  if (
    f.license?.length &&
    !(entry.licenses ?? []).some((l) => f.license!.includes(l))
  )
    return false;
  if (
    f.engines?.length &&
    !(entry.engines ?? []).some((e) => f.engines!.includes(e))
  )
    return false;
  if (
    f.install?.length &&
    !(entry.install && f.install.includes(entry.install))
  )
    return false;
  if (f.agent?.length && !f.agent.every((cap) => entry.agent?.[cap]))
    return false;
  if (f.tags?.length && !f.tags.every((t) => (entry.tags ?? []).includes(t)))
    return false;
  if (f.blender && entry.blender) {
    const v = versionKey(f.blender);
    if (entry.blender.min && versionKey(entry.blender.min) > v) return false;
    if (entry.blender.max && versionKey(entry.blender.max) < v) return false;
  }
  return true;
}

// --------------------------------------------------------------------------- search

/** Minimum coverage of the best match for the response to count as confident. */
export const CONFIDENT_COVERAGE = 0.5;

export function search(
  index: SearchIndex,
  query: string,
  options: { filters?: SearchFilters; limit?: number } = {},
): SearchResponse {
  const { filters = {}, limit = 10 } = options;
  const concepts = parseQuery(query, index.lexicon);
  const N = index.docs.length;
  const idf = (term: string) => {
    const df = index.df.get(term) ?? 0;
    return Math.log(1 + (N - df + 0.5) / (df + 0.5));
  };

  const results: SearchResult[] = [];
  for (const doc of index.docs) {
    if (!matchesFilters(doc.entry, filters)) continue;
    if (!concepts.length) {
      results.push({ entry: doc.entry, score: 0, coverage: 0, matched: [] });
      continue;
    }
    let score = 0;
    let covered = 0;
    const matched: string[] = [];
    const norm = K1 * (1 - B + (B * doc.length) / index.avgLength);
    // Each document term counts for one concept only, so "hdri lighting" cannot score the
    // lighting tag twice.
    const used = new Set<string>();
    for (const c of concepts) {
      let best = 0;
      let bestTerm = "";
      let bestWeight = 0;
      for (const [term, w] of c.terms) {
        const tf = doc.tf.get(term);
        if (!tf || used.has(term)) continue;
        const s = w * idf(term) * ((tf * (K1 + 1)) / (tf + norm));
        if (s > best) ((best = s), (bestTerm = term), (bestWeight = w));
      }
      if (best > 0) {
        used.add(bestTerm);
        score += best;
        if (bestWeight >= 0.5) {
          covered += 1;
          matched.push(c.text);
        } else {
          covered += 0.3;
        }
      }
    }
    if (covered === 0) continue;
    const coverage = covered / concepts.length;
    results.push({
      entry: doc.entry,
      score: score * (0.5 + 0.5 * coverage),
      coverage,
      matched,
    });
  }

  results.sort((a, b) => b.score - a.score);
  const top = results.slice(0, limit);
  const confident = concepts.length
    ? (top[0]?.coverage ?? 0) >= CONFIDENT_COVERAGE
    : query.trim().length === 0 && top.length > 0;
  return {
    results: top,
    confident,
    concepts: concepts.map((c) => ({
      text: c.text,
      terms: [...c.terms.keys()],
    })),
  };
}
