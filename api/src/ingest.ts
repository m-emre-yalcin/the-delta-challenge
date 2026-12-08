// Loads member folders + enrichment into SQLite. Idempotent: re-importing a connector replaces its edges.
import { parse } from "csv-parse/sync";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "./db.js";

export const DATA_DIR = process.env.DATA_DIR ?? new URL("../../data", import.meta.url).pathname;

export const normUrl = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");

export function cleanName(s: string) {
  return s
    .replace(/\p{Extended_Pictographic}|️/gu, "")
    .replace(/,\s*(MBA|PhD|CFA|MSc)\b/gi, "")
    .replace(/^(Dr\.|Prof\.)\s+/i, "")
    .split(/\s+/).filter(Boolean)
    .map((w) => (w.length > 1 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w))
    .join(" ");
}
const nameKey = (s: string) => cleanName(s).normalize("NFKD").replace(/[^\p{L} ]/gu, "").toLowerCase();

function readCsv(file: string): Record<string, string>[] {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const start = lines.findIndex((l) => l.split(",").length >= 3); // LinkedIn preamble notes
  return parse(lines.slice(start).join("\n"), { columns: true, skip_empty_lines: true, relax_column_count: true, bom: true });
}

const upsertByKey = db.prepare(`
  INSERT INTO people (profile_key, name, company, position, role_source, role_as_of)
  VALUES (@key, @name, @company, @position, @source, @asOf)
  ON CONFLICT(profile_key) DO UPDATE SET
    company = CASE WHEN role_source = 'enrichment' THEN company ELSE excluded.company END,
    position = CASE WHEN role_source = 'enrichment' THEN position ELSE excluded.position END
  RETURNING id`);

function person(key: string | null, name: string, company = "", position = "", source = "connections", asOf: string | null = null): number {
  const p = { key, name: cleanName(name), company: company || null, position: position || null, source, asOf };
  if (key) return (upsertByKey.get(p) as { id: number }).id;
  return Number(db.prepare(`INSERT INTO people (name, company, position, role_source) VALUES (@name, @company, @position, @source)`).run(p).lastInsertRowid);
}

const WARM = /intro|dinner|christmas|coffee|deck|seeing you|birthday/i;
const tieFromNote = (n: string) =>
  !n ? 1 : /trusted|close friend|godfather|family|worked together/i.test(n) ? 3 : /neighbour|football|coffee/i.test(n) ? 2 : 1;

/** Import a member folder (data/<folder>) as a linkedin connector (+ google connector if google_contacts.csv exists). Returns owner id. */
export const importMember = db.transaction((folder: string, memberId?: number) => {
  if (!/^[\w-]+$/.test(folder)) throw new Error("invalid folder name");
  const dir = join(DATA_DIR, folder);
  if (!existsSync(join(dir, "Connections.csv"))) throw new Error(`no Connections.csv in data/${folder}`);
  const prof = readCsv(join(dir, "Profile.csv"))[0];
  const msgs = readCsv(join(dir, "messages.csv"));
  // Owner URL = the URL present in most messages
  const freq = new Map<string, number>();
  for (const m of msgs) for (const u of [m["SENDER PROFILE URL"], m["RECIPIENT PROFILE URLS"]]) freq.set(normUrl(u), (freq.get(normUrl(u)) ?? 0) + 1);
  const ownerKey = [...freq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const pos = readCsv(join(dir, "Positions.csv")).find((p) => !p["Finished On"]);
  const ownerId = memberId ?? person(ownerKey, `${prof["First Name"]} ${prof["Last Name"]}`, pos?.["Company Name"], pos?.Title, "profile");
  if (!memberId) db.prepare(`UPDATE people SET headline=?, about=?, location=?, is_member=1 WHERE id=?`).run(prof.Headline, prof.Summary, prof["Geo Location"], ownerId);

  // LinkedIn connector: replace previous import
  db.prepare(`DELETE FROM connectors WHERE owner_id=? AND kind='linkedin'`).run(ownerId);
  const li = Number(db.prepare(`INSERT INTO connectors (owner_id, kind, source) VALUES (?, 'linkedin', ?)`).run(ownerId, folder).lastInsertRowid);
  const addEdge = db.prepare(`INSERT OR IGNORE INTO edges (connector_id, owner_id, person_id, connected_on, google_tie) VALUES (?, ?, ?, ?, ?)`);
  for (const r of readCsv(join(dir, "Connections.csv"))) {
    if (!r.URL || /^linkedin member$/i.test(`${r["First Name"]} ${r["Last Name"]}`.trim())) continue; // deleted accounts
    const pid = person(normUrl(r.URL), `${r["First Name"]} ${r["Last Name"]}`, r.Company, r.Position, "connections", r["Connected On"]);
    if (pid !== ownerId) addEdge.run(li, ownerId, pid, r["Connected On"], 0);
  }
  // Messages -> aggregates on the linkedin edge (content is not stored)
  const upd = db.prepare(`UPDATE edges SET msg_count = msg_count + 1, last_msg_at = max(coalesce(last_msg_at, ''), @at), warm = max(warm, @warm)
    WHERE connector_id = @li AND person_id = (SELECT id FROM people WHERE profile_key = @key)`);
  for (const m of msgs) {
    const other = [m["SENDER PROFILE URL"], ...m["RECIPIENT PROFILE URLS"].split(/[,;]/)].map(normUrl).find((u) => u && u !== ownerKey);
    if (other) upd.run({ at: m.DATE.slice(0, 10), warm: WARM.test(m.CONTENT) ? 1 : 0, li, key: other });
  }

  // Google contacts: match by cleaned name to known people, else create a URL-less person. Email/phone/notes not stored.
  const gfile = join(dir, "google_contacts.csv");
  if (existsSync(gfile)) {
    db.prepare(`DELETE FROM connectors WHERE owner_id=? AND kind='google'`).run(ownerId);
    const g = Number(db.prepare(`INSERT INTO connectors (owner_id, kind, source) VALUES (?, 'google', ?)`).run(ownerId, folder).lastInsertRowid);
    const byName = new Map((db.prepare(`SELECT id, name FROM people`).all() as { id: number; name: string }[]).map((p) => [nameKey(p.name), p.id]));
    for (const c of readCsv(gfile)) {
      const full = `${c["First Name"]} ${c["Last Name"]}`;
      const pid = byName.get(nameKey(full)) ?? person(null, full, c["Organization Name"], c["Organization Title"], "google");
      if (pid !== ownerId) addEdge.run(g, ownerId, pid, null, tieFromNote(c.Notes));
    }
  }
  return ownerId;
});

/** Overlay enrichment on people we already have (newer than Connections snapshot). */
export const importEnrichment = db.transaction(() => {
  const file = join(DATA_DIR, "enrichment/public_profiles.jsonl");
  const upd = db.prepare(`UPDATE people SET name=@name, headline=@headline, location=@location, about=@about, company=@company, position=@position,
    role_source='enrichment', role_as_of=@fetched_at, skills=@skills, education=@education, fetched_at=@fetched_at WHERE profile_key=@key RETURNING id`);
  const delExp = db.prepare(`DELETE FROM experience WHERE person_id=?`);
  const addExp = db.prepare(`INSERT INTO experience VALUES (?, ?, ?, ?, ?, ?, ?)`);
  let n = 0;
  for (const line of readFileSync(file, "utf8").split("\n").filter(Boolean)) {
    const e = JSON.parse(line);
    const cur = e.experience?.[0] ?? {};
    const row = upd.get({ key: normUrl(e.profile_url), name: cleanName(e.full_name), headline: e.headline, location: e.location, about: e.about ?? null,
      company: cur.company ?? null, position: cur.title ?? null, skills: JSON.stringify(e.skills ?? []), education: JSON.stringify(e.education ?? []), fetched_at: e.fetched_at }) as { id: number } | undefined;
    if (!row) continue;
    delExp.run(row.id);
    for (const x of e.experience ?? []) addExp.run(row.id, x.company, x.title, x.start ?? null, x.end ?? null, x.location ?? null, x.description ?? null);
    n++;
  }
  return n;
});

/** Recompute edge strength, drop people nobody knows, rebuild search index. Call after any import/delete. */
export const refresh = db.transaction(() => {
  // strength: base 1, + messages (capped), + warm signal, + offline tie, + recent contact (< 18 months)
  db.exec(`UPDATE edges SET strength = 1 + min(msg_count, 10) * 0.2 + warm * 1.5 + google_tie * 1.5
    + CASE WHEN last_msg_at >= date('now', '-18 months') THEN 1 ELSE 0 END`);
  db.exec(`DELETE FROM people WHERE is_member = 0 AND id NOT IN (SELECT person_id FROM edges)`);
  db.exec(`DELETE FROM people_fts`);
  db.exec(`INSERT INTO people_fts (rowid, name, headline, about, role, skills, history, location)
    SELECT p.id, p.name, coalesce(p.headline,''), coalesce(p.about,''), coalesce(p.position,'') || ' ' || coalesce(p.company,''), coalesce(p.skills,''),
      coalesce((SELECT group_concat(coalesce(title,'') || ' ' || coalesce(company,'') || ' ' || coalesce(description,''), ' ; ') FROM experience e WHERE e.person_id = p.id), ''),
      coalesce(p.location,'')
    FROM people p`);
});
