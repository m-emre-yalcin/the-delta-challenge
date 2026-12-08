// Search: LLM parses the request -> FTS5 + SQL candidates -> LLM reranks with a one-line "why". Routes come from edges (plain SQL).
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { z } from "zod";
import { db } from "./db.js";

// LLM_PROVIDER (.env): "subscription" (default) = headless Claude Code CLI on the user's Claude login;
// "api" = Anthropic API with ANTHROPIC_API_KEY. Subscription auth is for personal/local use only.
const MODELS = { subscription: "opus", api: "claude-opus-5-5" } as const;
const provider = () => (process.env.LLM_PROVIDER === "api" ? "api" : "subscription");
let client: Anthropic | undefined; // lazy: constructing without a key throws
const CACHE = new URL("../../results/llm_cache/", import.meta.url).pathname;

function claude(args: string[], input: string): Promise<string> {
  const { ANTHROPIC_API_KEY: _drop, ...env } = process.env; // force subscription login, not the key
  return new Promise((resolve, reject) => {
    const p = spawn("claude", args, { env, cwd: tmpdir() }); // tmpdir: don't load this repo's CLAUDE.md
    let out = "", err = "";
    const timer = setTimeout(() => p.kill(), 180_000);
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => { clearTimeout(timer); code === 0 ? resolve(out) : reject(new Error(`claude exited ${code}: ${(err || out).slice(0, 200)}`)); });
    p.stdin.end(input);
  });
}

// Cache every LLM call by hash of its request so reruns are free and deterministic.
async function cachedParse<T extends z.ZodType>(schema: T, system: string, user: string): Promise<z.infer<T>> {
  const model = MODELS[provider()];
  const file = CACHE + createHash("sha256").update(model + system + user).digest("hex").slice(0, 24) + ".json";
  if (existsSync(file) && !process.env.NO_CACHE) return schema.parse(JSON.parse(readFileSync(file, "utf8")));
  const parsed = provider() === "api" ? await viaApi(schema, model, system, user) : await viaCli(schema, model, system, user);
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(parsed));
  return parsed;
}

async function viaApi<T extends z.ZodType>(schema: T, model: string, system: string, user: string): Promise<z.infer<T>> {
  const res = await (client ??= new Anthropic()).messages.parse({
    model, max_tokens: 16000, output_config: { effort: "low", format: zodOutputFormat(schema) },
    system, messages: [{ role: "user", content: user }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error(`LLM gave no parsed output (${res.stop_reason})`);
  return res.parsed_output;
}

async function viaCli<T extends z.ZodType>(schema: T, model: string, system: string, user: string): Promise<z.infer<T>> {
  const raw = await claude([
    "-p", "--output-format", "json", "--model", model, "--system-prompt", system,
    "--json-schema", JSON.stringify(z.toJSONSchema(schema), (k, v) => (["$schema", "minimum", "maximum"].includes(k) ? undefined : v)), // CLI ignores schemas with these
    "--tools", "", "--no-session-persistence", "--strict-mcp-config", "--disable-slash-commands", // no tools, nothing saved to disk
  ], user);
  const res = JSON.parse(raw);
  if (res.is_error) throw new Error(`claude error: ${String(res.result).slice(0, 200)}`);
  if (!res.structured_output) throw new Error(`no structured output: ${String(res.result).slice(0, 120)}`);
  return schema.parse(res.structured_output);
}

const Query = z.object({
  keywords: z.array(z.string()).describe("2-12 single words or short phrases likely to appear in a matching profile, incl. synonyms (e.g. angel, investor, business angel)"),
  company: z.string().nullable().describe("A specific company the person must work at, if the request names one"),
  location: z.string().nullable().describe("City or region if the request requires one"),
  criteria: z.string().describe("One sentence: what makes a candidate a good fit"),
});

const Ranked = z.object({
  results: z.array(z.object({ id: z.number().int(), score: z.number().int().describe("0-10 fit"), why: z.string().describe("<= 25 words, cite profile evidence") })),
});

type Candidate = { id: number; headline: string | null; company: string | null; position: string | null; location: string | null; about: string | null; skills: string | null; role_as_of: string | null };

const ftsQuery = (words: string[]) => words.map((w) => `"${w.replace(/"/g, "")}"`).join(" OR ");

export function routes(personId: number) {
  return db.prepare(`SELECT o.id member_id, o.name member, round(sum(e.strength),1) strength, sum(e.msg_count) messages, max(e.warm) warm, max(e.google_tie) offline_tie, min(e.connected_on) connected_on
    FROM edges e JOIN people o ON o.id = e.owner_id WHERE e.person_id = ? GROUP BY o.id ORDER BY strength DESC`).all(personId) as { member_id: number; member: string; strength: number }[];
}

// Plain-code fallback when the LLM is unavailable (no credits / network): stopwords out, small synonym map, known companies/cities.
const STOP = new Set("a an and are as at be by could for from has have i in is me my of on or our someone the to us who with working might would open new role people person".split(" "));
const SYN: Record<string, string[]> = { angel: ["angel", "investor"], cfo: ["cfo", "finance"], postgres: ["postgres", "postgresql"], climate: ["climate", "cleantech", "energy"], sales: ["sales", "revenue"], logistics: ["logistics", "supply chain"] };
function ruleParse(q: string): z.infer<typeof Query> {
  const words = q.toLowerCase().replace(/[^\p{L}\p{N}+ -]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
  const stem = (w: string) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w);
  const all = [...new Set(words.flatMap((w) => SYN[w] ?? SYN[stem(w)] ?? [stem(w)]))];
  const keywords = all.filter((k) => !all.some((o) => o !== k && o.includes(" ") && o.split(" ").includes(k))); // drop "supply" when "supply chain" present
  const companies = (db.prepare(`SELECT DISTINCT company c FROM people WHERE length(company) > 2`).all() as { c: string }[]).map((r) => r.c);
  const company = companies.find((c) => new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(q)) ?? null;
  const location = ["Berlin", "Munich", "Hamburg", "Cologne", "Frankfurt", "Vienna", "Zurich", "London", "Paris", "Amsterdam"].find((c) => q.includes(c)) ?? null;
  return { keywords, company, location, criteria: q };
}

export async function search(q: string, memberId?: number) {
  let mode = "llm" as "llm" | "rules";
  const t0 = performance.now(), ms = () => Math.round(performance.now() - t0), timings = { parse: 0, retrieve: 0, rerank: 0, total: 0 };
  const parsed = await cachedParse(Query, "You turn a networking request into search terms over LinkedIn-style profiles (headline, about, job titles, companies, skills, location). Today is " + new Date().toISOString().slice(0, 10) + ".", q)
    .catch((e) => { console.warn("LLM parse failed, using rules:", e.message); mode = "rules"; return ruleParse(q); });
  timings.parse = ms();

  const ids = new Set<number>();
  const fts = db.prepare(`SELECT rowid id FROM people_fts WHERE people_fts MATCH ? ORDER BY bm25(people_fts, 0, 3, 1, 3, 2, 2, 1) LIMIT 40`).all(ftsQuery(parsed.keywords)) as { id: number }[];
  fts.forEach((r) => ids.add(r.id));
  if (parsed.company) // current company OR past experience
    (db.prepare(`SELECT id FROM people WHERE company LIKE @c UNION SELECT person_id FROM experience WHERE company LIKE @c LIMIT 40`).all({ c: `%${parsed.company}%` }) as { id: number }[]).forEach((r) => ids.add(r.id));
  const members = new Set((db.prepare(`SELECT id FROM people WHERE is_member = 1`).all() as { id: number }[]).map((r) => r.id));
  const cands = [...ids].filter((id) => !members.has(id)).map((id) => db.prepare(`SELECT id, headline, company, position, location, about, skills, role_as_of FROM people WHERE id=?`).get(id) as Candidate);
  timings.retrieve = ms() - timings.parse;
  if (!cands.length) return { q, mode, parsed, candidates: 0, candidate_ids: [], timings: { ...timings, total: ms() }, results: [] };

  // Only ids + professional fields go to the LLM (no names, emails, messages).
  const profiles = cands.map((c) => ({
    ...c, about: c.about?.slice(0, 400),
    experience: db.prepare(`SELECT company, title, start, end, location FROM experience WHERE person_id=?`).all(c.id),
  }));
  const ranked = mode === "rules" ? ruleRank(cands, parsed) : await cachedParse(Ranked,
    "Rank candidate profiles for a networking request. Score 0-10 for fit using only the evidence given; be strict (7+ = clearly fits). Return only candidates scoring >= 5, best first, max 10. Today is " + new Date().toISOString().slice(0, 10) + ".",
    `Request: ${q}\nFit criteria: ${parsed.criteria}\nCandidates (JSON):\n${JSON.stringify(profiles)}`);
  timings.rerank = ms() - timings.parse - timings.retrieve;

  const results = ranked.results.filter((r) => ids.has(r.id)).map((r) => {
    const p = db.prepare(`SELECT id, name, headline, company, position, location, role_source FROM people WHERE id=?`).get(r.id);
    const rs = routes(r.id);
    const direct = memberId ? rs.find((x) => x.member_id === memberId) : undefined;
    return { ...(p as object), score: r.score, why: r.why, best_route: direct ? { ...direct, direct: true } : rs[0], routes: rs };
  });
  return { q, mode, parsed, candidates: cands.length, candidate_ids: cands.map((c) => c.id), timings: { ...timings, total: ms() }, results };
}

// Fallback rank: count matched keywords per field (headline/role weigh more), location filter, explain by listing matches.
function ruleRank(cands: Candidate[], p: z.infer<typeof Query>): z.infer<typeof Ranked> {
  const scored = cands.map((c) => {
    const strong = `${c.headline} ${c.position} ${c.company}`.toLowerCase(), weak = `${c.about} ${c.skills}`.toLowerCase();
    const hits = p.keywords.filter((k) => strong.includes(k) || weak.includes(k));
    let score = p.keywords.filter((k) => strong.includes(k)).length * 2 + p.keywords.filter((k) => weak.includes(k)).length;
    if (p.location && !c.location?.includes(p.location)) score = Math.floor(score / 2);
    if (p.company) score = c.company?.toLowerCase().includes(p.company.toLowerCase()) ? score + 5 : Math.floor(score / 2); // current employer only; past = weak
    return { id: c.id, score: Math.min(10, score), why: `Keyword match: ${hits.join(", ") || "-"}${p.location ? `; location ${c.location ?? "?"}` : ""} (rules mode, no LLM)` };
  });
  return { results: scored.filter((r) => r.score >= 3).sort((a, b) => b.score - a.score).slice(0, 10) };
}
