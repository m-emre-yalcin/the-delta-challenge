// Search eval: hand-labelled gold ids per request -> retrieval recall, P@5, recall, reach@5, stage timings; + the old regex proxy.
// Usage: NO_CACHE=1 npm run eval -w api  (without NO_CACHE, LLM stages are cache hits and timings are near 0). Optional arg: output file name.
import { writeFileSync } from "node:fs";
try { process.loadEnvFile(new URL("../../.env", import.meta.url).pathname); } catch {}
const { search } = await import("../src/search.js");
const { db } = await import("../src/db.js");

type P = { headline: string; about: string; company: string; position: string; location: string; skills: string; hist: string };
type Case = { q: string; gold: number[]; proxy?: [string, (p: P) => boolean] };
// Gold = people I'd want in the top 5, picked by hand from a broad SQL pass over headline/about/experience (ids from a deterministic `npm run import`).
const ANGELS = [248, 156, 303]; // explicit pre-seed B2B SaaS angels in Berlin
const CASES: Case[] = [
  { q: "Angel investors in Berlin who have backed B2B SaaS at pre-seed", gold: ANGELS, proxy: ["angel/investor AND Berlin", (p) => /angel|invest/i.test(p.headline + p.about) && /berlin/i.test(p.location)] },
  { q: "Someone who has scaled a sales team in DACH from zero to 20+ people and could advise us", gold: [527, 135], proxy: ["sales leadership", (p) => /(head|vp|director|chief).*(sales|revenue)|cro\b|sales team/i.test(`${p.position} ${p.hist} ${p.headline} ${p.about}`)] },
  { q: "Senior backend engineers with Python and Postgres who might be open to a new role", gold: [196, 444, 363, 427], proxy: ["engineer AND Python AND Postgres", (p) => /engineer|developer/i.test(p.position) && /python/i.test(p.skills) && /postgres/i.test(p.skills)] },
  // 494/485: headline says Zalando logistics/supply chain, enrichment says they moved on -> still the best-placed introducers.
  { q: "Who could introduce me to someone at Zalando working on logistics or supply chain?", gold: [15, 526, 494, 485], proxy: ["currently at Zalando", (p) => /zalando/i.test(p.company)] },
  { q: "Climate tech founders who raised a seed round in the last two years", gold: [373, 44], proxy: ["founder AND climate terms", (p) => /founder/i.test(p.position + p.headline) && /climate|energy|solar|carbon|cleantech/i.test(p.headline + p.about + p.company)] },
  { q: "A fractional CFO with experience of fundraising for German GmbHs", gold: [122, 518], proxy: ["CFO/finance in title", (p) => /cfo|finance/i.test(p.position + p.headline)] },
  { q: "Business Angels in Berlin, die B2B-SaaS in der Pre-Seed-Phase finanziert haben", gold: ANGELS }, // German paraphrase
  { q: "Astronauts who have walked on the moon", gold: [] }, // no-match: correct answer is 0 results
];

const profile = db.prepare(`SELECT coalesce(headline,'') headline, coalesce(about,'') about, coalesce(company,'') company, coalesce(position,'') position, coalesce(location,'') location, coalesce(skills,'') skills,
  coalesce((SELECT group_concat(title || ' ' || company, ' ; ') FROM experience WHERE person_id = p.id), '') hist FROM people p WHERE id=?`);
const frac = (xs: number[], inSet: number[]) => (xs.length ? xs.filter((x) => inSet.includes(x)).length / xs.length : NaN); // share of xs found in inSet
const f = (x: number) => (Number.isNaN(x) ? "-" : x.toFixed(2));
const mean = (xs: number[]) => { const v = xs.filter((x) => !Number.isNaN(x)); return v.reduce((a, b) => a + b, 0) / v.length; };

const rows: { retR: number; p5: number; rec: number; reach: number; total: number; proxy: number }[] = [];
const md = [
  "# Evaluation\n",
  `Run: ${new Date().toISOString().slice(0, 16)}, cache ${process.env.NO_CACHE ? "bypassed (real latency)" : "used (LLM timings ~0)"}. Gold = hand-picked relevant ids per request (see \`api/scripts/evaluate.ts\`).`,
  "ret.R = share of gold in the retrieved candidates (FTS/SQL), P@5 = share of top 5 in gold (no-match row: 1 if 0 results), R = share of gold in results, reach@5 = mean best-route tie strength of top 5. Proxy = old regex check, P@5.\n",
  "| Request | Mode | Gold | Cands | ret.R | Results | P@5 | R | reach@5 | Proxy | parse ms | retrieve ms | rerank ms | total ms |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
];
for (const { q, gold, proxy } of CASES) {
  const r = await search(q);
  const ids = (r.results as any[]).map((x) => x.id), top = (r.results as any[]).slice(0, 5);
  const p5 = gold.length ? (top.length ? frac(top.map((x) => x.id), gold) : 0) : Number(!ids.length);
  const reach = top.length ? mean(top.map((x) => x.best_route?.strength ?? 0)) : NaN;
  const px = proxy && top.length ? top.filter((x) => proxy[1](profile.get(x.id) as P)).length / top.length : NaN;
  const row = { retR: frac(gold, r.candidate_ids ?? []), p5, rec: frac(gold, ids), reach, total: r.timings?.total ?? 0, proxy: px };
  rows.push(row);
  const t = r.timings ?? { parse: 0, retrieve: 0, rerank: 0, total: 0 };
  md.push(`| ${q} | ${r.mode} | ${gold.length} | ${r.candidates ?? 0} | ${f(row.retR)} | ${ids.length} | ${f(p5)} | ${f(row.rec)} | ${f(reach)} | ${f(px)} | ${t.parse} | ${t.retrieve} | ${t.rerank} | ${t.total} |`);
  console.log(`${q.slice(0, 50)}… ret.R=${f(row.retR)} P@5=${f(p5)} R=${f(row.rec)} ${t.total}ms  top=[${ids.slice(0, 5)}]`);
}
const totals = rows.map((r) => r.total).sort((a, b) => a - b);
md.push(`\n**Mean ret.R ${f(mean(rows.map((r) => r.retR)))} · P@5 ${f(mean(rows.map((r) => r.p5)))} · R ${f(mean(rows.map((r) => r.rec)))} · reach@5 ${f(mean(rows.map((r) => r.reach)))} · proxy P@5 ${f(mean(rows.map((r) => r.proxy)))}**`);
md.push(`\n**Latency per search: p50 ${totals[Math.floor(totals.length / 2)]} ms, max ${totals.at(-1)} ms**\n`);
const out = process.argv[2] ?? "eval.md";
writeFileSync(new URL(`../../results/${out}`, import.meta.url), md.join("\n"));
console.log(md.slice(-2).join("\n"));
