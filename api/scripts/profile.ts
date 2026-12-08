// Profiles every file in data/ (structure only) -> results/data_profile.txt. Masks emails/phones in samples.
import { parse } from "csv-parse/sync";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DATA = new URL("../../data", import.meta.url).pathname;
const OUT = new URL("../../results/data_profile.txt", import.meta.url).pathname;
const out: string[] = [];
const log = (s = "") => out.push(s);

const mask = (v: unknown) =>
  String(v ?? "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "<email>")
    .replace(/\+?\d[\d\s()-]{7,}\d/g, "<phone>")
    .slice(0, 70);

function readCsv(file: string): Record<string, string>[] {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  // LinkedIn Connections.csv has note lines before the header
  const start = lines.findIndex((l) => l.split(",").length >= 3);
  if (start > 0) log(`  skipped ${start} preamble lines`);
  return parse(lines.slice(start).join("\n"), { columns: true, skip_empty_lines: true, relax_column_count: true, bom: true });
}

function profileRows(rows: Record<string, unknown>[]) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const dupes = rows.length - new Set(rows.map((r) => JSON.stringify(r))).size;
  log(`  rows=${rows.length} cols=${cols.length} exact_dup_rows=${dupes}`);
  for (const c of cols) {
    const vals = rows.map((r) => r[c]);
    const empty = vals.filter((v) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)).length;
    const types = [...new Set(vals.filter((v) => v != null && v !== "").map((v) => (Array.isArray(v) ? "array" : typeof v)))];
    const distinct = new Set(vals.map((v) => JSON.stringify(v))).size;
    log(`  - ${c}: types=${types.join("|") || "-"} empty=${empty} distinct=${distinct}`);
  }
  log("  samples:");
  for (const r of rows.slice(0, 5)) log("    " + cols.map((c) => `${c}=${mask(typeof r[c] === "object" ? JSON.stringify(r[c]) : r[c])}`).join(" | "));
}

const normUrl = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
const urlsByOwner: Record<string, Set<string>> = {};

for (const dir of readdirSync(DATA).filter((d) => statSync(join(DATA, d)).isDirectory())) {
  for (const f of readdirSync(join(DATA, dir)).filter((f) => !f.startsWith("."))) {
    const file = join(DATA, dir, f);
    log(`\n== ${dir}/${f}`);
    if (f.endsWith(".jsonl")) {
      const rows = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      profileRows(rows);
      // nested shape of first record with arrays/objects
      const r = rows[0];
      for (const [k, v] of Object.entries(r))
        if (typeof v === "object" && v) log(`  shape ${k}: ${JSON.stringify(Array.isArray(v) ? v[0] : v, (_k, x) => (typeof x === "string" ? typeof x : x))}`);
      urlsByOwner["enrichment"] = new Set(rows.map((r) => normUrl(r.profile_url ?? "")));
      const raw = new Set(rows.map((r) => r.profile_url)).size;
      log(`  profile_url distinct raw=${raw} normalised=${urlsByOwner["enrichment"].size}`);
    } else {
      const rows = readCsv(file);
      profileRows(rows);
      if (f === "Connections.csv") {
        const urls = rows.map((r) => r.URL ?? "").filter(Boolean);
        urlsByOwner[dir] = new Set(urls.map(normUrl));
        log(`  URL distinct raw=${new Set(urls).size} normalised=${urlsByOwner[dir].size} missing=${rows.length - urls.length}`);
      }
    }
  }
}

log("\n== URL overlap (normalised)");
const keys = Object.keys(urlsByOwner);
for (const a of keys) log(`  ${a}: ` + keys.filter((b) => b !== a).map((b) => `${b.split("_")[0]}=${[...urlsByOwner[a]].filter((u) => urlsByOwner[b].has(u)).length}`).join(" "));
const all = new Set(keys.filter((k) => k !== "enrichment").flatMap((k) => [...urlsByOwner[k]]));
log(`  unique people across connections=${all.size}, with enrichment=${[...all].filter((u) => urlsByOwner.enrichment?.has(u)).length}`);

// ---- README_DATA "things you will run into" checks
log("\n== README_DATA checks");
const owners = readdirSync(DATA).filter((d) => d.endsWith("_export"));
const conns = owners.flatMap((o) => readCsv(join(DATA, o, "Connections.csv")).map((r) => ({ ...r, owner: o })));
const enr = readFileSync(join(DATA, "enrichment/public_profiles.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const enrBy = new Map(enr.map((e) => [normUrl(e.profile_url), e]));
const rawUrls = conns.map((r) => r.URL).filter(Boolean);
log(`  urls raw distinct=${new Set(rawUrls).size} normalised=${new Set(rawUrls.map(normUrl)).size} trailing_slash=${rawUrls.filter((u) => u.endsWith("/")).length} http/www/case variants=${rawUrls.filter((u) => !/^https:\/\/www\.linkedin\.com\/in\/[a-z0-9-]+\/?$/.test(u)).length}`);
log(`  sample odd urls: ${rawUrls.filter((u) => !/^https:\/\/www\.linkedin\.com\/in\/[a-z0-9-]+\/?$/.test(u)).slice(0, 5).join(" , ")}`);
const name = (r: Record<string, string>) => `${r["First Name"]} ${r["Last Name"]}`;
const odd = conns.map(name).filter((n) => /[^\p{L}\s.'-]/u.test(n) || n === n.toUpperCase() || n === n.toLowerCase());
log(`  odd names (emoji/symbols/all-caps/all-lower)=${odd.length}: ${odd.slice(0, 8).join(" | ")}`);
const noUrl = conns.filter((r) => !r.URL);
log(`  rows without URL=${noUrl.length}: ${noUrl.map((r) => `${name(r)} @${r.Company}`).join(" | ")}`);
const deletedLike = conns.filter((r) => /linkedin member|deleted|unknown/i.test(name(r) + r.URL));
log(`  deleted-account-like rows=${deletedLike.length}: ${deletedLike.slice(0, 5).map((r) => `${name(r)} ${r.URL}`).join(" | ")}`);
const perOwnerDup = owners.map((o) => { const u = conns.filter((r) => r.owner === o && r.URL).map((r) => normUrl(r.URL)); return `${o.split("_")[0]}=${u.length - new Set(u).size}`; });
log(`  dup by normalised url within owner: ${perOwnerDup.join(" ")}`);
const nameVariants = new Map<string, Set<string>>();
for (const r of conns.filter((r) => r.URL)) (nameVariants.get(normUrl(r.URL)) ?? nameVariants.set(normUrl(r.URL), new Set()).get(normUrl(r.URL))!).add(name(r));
const multi = [...nameVariants.values()].filter((s) => s.size > 1);
log(`  same url, different name spelling=${multi.length}: ${multi.slice(0, 5).map((s) => [...s].join(" ~ ")).join(" | ")}`);
const inEnr = conns.filter((r) => r.URL && enrBy.has(normUrl(r.URL)));
const stale = inEnr.filter((r) => { const e = enrBy.get(normUrl(r.URL)); return e.experience?.[0]?.company && e.experience[0].company !== r.Company; });
log(`  connections with enrichment=${inEnr.length}, company differs from enrichment exp[0]=${stale.length}`);
log(`  examples: ${stale.slice(0, 4).map((r) => { const e = enrBy.get(normUrl(r.URL)); return `${r.Company}/${r.Position} -> ${e.experience[0].company}/${e.experience[0].title}`; }).join(" | ")}`);
const expKeys = new Set(enr.flatMap((e) => (e.experience ?? []).flatMap((x: object) => Object.keys(x))));
log(`  experience keys=${[...expKeys].join(",")}; exp per person max=${Math.max(...enr.map((e) => e.experience.length))}; exp[0] is current? ${enr.filter((e) => e.experience[0] && !e.experience[0].end).length}/${enr.length} have no end`);
log(`  fetched_at range=${enr.map((e) => e.fetched_at).sort()[0]} .. ${enr.map((e) => e.fetched_at).sort().at(-1)}`);
log(`  locations: ${[...new Set(enr.map((e) => e.location))].join(" | ")}`);
log(`  connected_on formats: ${[...new Set(conns.map((r) => r["Connected On"].replace(/\d/g, "9").replace(/[A-Za-z]+/g, "M")))].join(" , ")}`);
const msgs = owners.flatMap((o) => readCsv(join(DATA, o, "messages.csv")).map((m) => ({ ...m, owner: o })));
log(`  message texts: ${[...new Set(msgs.map((m) => m.CONTENT))].join(" | ")}`);
log(`  messages with >1 recipient=${msgs.filter((m) => /[,;]/.test(m["RECIPIENT PROFILE URLS"])).length}; date format sample=${msgs[0].DATE.replace(/\d/g, "9")}`);
const connUrls = new Set(rawUrls.map(normUrl));
const counterparts = new Set(msgs.flatMap((m) => [m["SENDER PROFILE URL"], m["RECIPIENT PROFILE URLS"]]).map(normUrl));
log(`  message counterparts=${counterparts.size}, not in any connections=${[...counterparts].filter((u) => !connUrls.has(u)).length}`);
const gc = readCsv(join(DATA, "tom_okafor_linkedin_export/google_contacts.csv"));
const nn = (s: string) => s.normalize("NFKD").replace(/[^\p{L} ]/gu, "").trim().toLowerCase();
const connNames = new Set(conns.map((r) => nn(name(r))));
const connEmails = new Set(conns.map((r) => r["Email Address"]?.toLowerCase()).filter(Boolean));
log(`  google contacts=${gc.length}, name matches connections=${gc.filter((g) => connNames.has(nn(name(g)))).length}, email matches=${gc.filter((g) => connEmails.has(g["E-mail 1 - Value"].toLowerCase())).length}`);
log(`  google notes: ${[...new Set(gc.map((g) => g.Notes).filter(Boolean))].join(" | ")}`);

writeFileSync(OUT, out.join("\n") + "\n");
console.log(`wrote ${OUT} (${out.length} lines)`);
