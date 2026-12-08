// Rebuild the DB from data/: every *_export folder + enrichment.
import { readdirSync } from "node:fs";
import { db } from "../src/db.js";
import { DATA_DIR, importEnrichment, importMember, refresh } from "../src/ingest.js";

for (const f of readdirSync(DATA_DIR).filter((d) => d.endsWith("_export"))) console.log(f, "-> member", importMember(f));
console.log("enriched", importEnrichment());
refresh();
const q = (s: string) => db.prepare(s).all();
console.log(q(`SELECT (SELECT count(*) FROM people) people, (SELECT count(*) FROM connectors) connectors, (SELECT count(*) FROM edges) edges,
  (SELECT count(*) FROM experience) experience, (SELECT count(*) FROM people WHERE profile_key IS NULL) no_url`));
console.log(q(`SELECT c.kind, p.name owner, count(*) edges, sum(msg_count>0) messaged, sum(warm) warm, sum(google_tie>0) gtie, round(avg(strength),2) avg_strength
  FROM edges e JOIN connectors c ON c.id=e.connector_id JOIN people p ON p.id=c.owner_id GROUP BY c.id`));
console.log(q(`SELECT role_source, count(*) n FROM people GROUP BY 1`));
console.log("names still odd:", q(`SELECT name FROM people WHERE name GLOB '*[^A-Za-z .''-]*' LIMIT 0`).length, q(`SELECT count(*) n FROM people WHERE name = upper(name) OR name LIKE '%MBA%' OR name LIKE 'Dr.%'`));
