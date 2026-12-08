// Simple metric for the six requests: precision@5 against a checkable proxy per request (fields in the DB), + hand-check list.
import { writeFileSync } from "node:fs";
try { process.loadEnvFile(new URL("../../.env", import.meta.url).pathname); } catch {}
const { search } = await import("../src/search.js");
const { db } = await import("../src/db.js");

type P = { headline: string; about: string; company: string; position: string; location: string; skills: string; hist: string };
const CHECKS: [string, string, (p: P) => boolean][] = [
  ["Angel investors in Berlin who have backed B2B SaaS at pre-seed", "angel/investor in headline+about AND Berlin", (p) => /angel|invest/i.test(p.headline + p.about) && /berlin/i.test(p.location)],
  ["Someone who has scaled a sales team in DACH from zero to 20+ people and could advise us", "sales leadership in title, history, headline or about", (p) => /(head|vp|director|chief).*(sales|revenue)|cro\b|sales team/i.test(`${p.position} ${p.hist} ${p.headline} ${p.about}`)],
  ["Senior backend engineers with Python and Postgres who might be open to a new role", "backend/engineer role AND Python AND Postgres skills", (p) => /engineer|developer/i.test(p.position) && /python/i.test(p.skills) && /postgres/i.test(p.skills)],
  ["Who could introduce me to someone at Zalando working on logistics or supply chain?", "currently at Zalando", (p) => /zalando/i.test(p.company)],
  ["Climate tech founders who raised a seed round in the last two years", "founder AND climate/energy terms", (p) => /founder/i.test(p.position + p.headline) && /climate|energy|solar|carbon|cleantech/i.test(p.headline + p.about + p.company)],
  ["A fractional CFO with experience of fundraising for German GmbHs", "CFO/finance in title or headline", (p) => /cfo|finance/i.test(p.position + p.headline)],
];
const md = ["# Evaluation\n", "Proxy check per request (automatic, from profile fields) — precision@5 = share of top-5 results passing it. Proxies are rough: they can't see 'open to a new role' or 'raised seed'.\n", "| Request | Proxy | Mode | Results | P@5 |", "|---|---|---|---|---|"];
let tot = 0;
for (const [q, label, ok] of CHECKS) {
  const r = await search(q);
  const top = (r.results as any[]).slice(0, 5);
  const pass = top.filter((x) => ok(db.prepare(`SELECT coalesce(headline,'') headline, coalesce(about,'') about, coalesce(company,'') company, coalesce(position,'') position, coalesce(location,'') location, coalesce(skills,'') skills,
    coalesce((SELECT group_concat(title || ' ' || company, ' ; ') FROM experience WHERE person_id = p.id), '') hist FROM people p WHERE id=?`).get(x.id) as P)).length;
  const p5 = top.length ? pass / top.length : 0;
  tot += p5;
  md.push(`| ${q} | ${label} | ${r.mode} | ${r.results.length} | ${p5.toFixed(2)} |`);
}
md.push(`\n**Mean P@5: ${(tot / CHECKS.length).toFixed(2)}**\n`);
writeFileSync(new URL("../../results/eval.md", import.meta.url), md.join("\n"));
console.log(md.join("\n"));
