import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";

try { process.loadEnvFile(new URL("../../.env", import.meta.url).pathname); } catch { /* no .env: rely on real env */ }
const { db } = await import("./db.js");
const { importMember, importEnrichment, refresh } = await import("./ingest.js");
const { search, routes } = await import("./search.js");

const app = express();
app.use(express.json());

const id = (req: Request) => z.coerce.number().int().positive().parse(req.params.id);
const Member = z.object({ name: z.string().min(1), headline: z.string().optional(), location: z.string().optional(), about: z.string().optional(), company: z.string().optional(), position: z.string().optional() });
const getMember = (mid: number) => db.prepare(`SELECT id, name, headline, location, about, company, position FROM people WHERE id=? AND is_member=1`).get(mid);
const count = (t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, people: count("people"), connectors: count("connectors"), edges: count("edges"), llmKey: !!process.env.ANTHROPIC_API_KEY });
});

app.get("/api/search", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (!q) return res.status(400).json({ error: "q is required" });
  const memberId = req.query.member_id ? Number(req.query.member_id) : undefined;
  res.json(await search(q, memberId));
});

// --- members (our users)
app.get("/api/members", (_req, res) => {
  res.json(db.prepare(`SELECT p.id, p.name, p.headline, p.location, (SELECT count(DISTINCT person_id) FROM edges WHERE owner_id=p.id) network_size
    FROM people p WHERE is_member=1 ORDER BY name`).all());
});
app.post("/api/members", (req, res) => {
  const m = Member.parse(req.body);
  const r = db.prepare(`INSERT INTO people (name, headline, location, about, company, position, role_source, is_member)
    VALUES (@name, @headline, @location, @about, @company, @position, 'profile', 1)`).run({ headline: null, location: null, about: null, company: null, position: null, ...m });
  res.status(201).json(getMember(Number(r.lastInsertRowid)));
});
app.get("/api/members/:id", (req, res) => {
  const m = getMember(id(req));
  if (!m) return res.status(404).json({ error: "member not found" });
  const connectors = db.prepare(`SELECT c.id, c.kind, c.source, c.created_at, count(e.person_id) edges FROM connectors c LEFT JOIN edges e ON e.connector_id=c.id WHERE c.owner_id=? GROUP BY c.id`).all(id(req));
  res.json({ ...m, connectors });
});
app.patch("/api/members/:id", (req, res) => {
  const m = Member.partial().parse(req.body);
  const sets = Object.keys(m).map((k) => `${k}=@${k}`).join(", ");
  if (!sets) return res.status(400).json({ error: "nothing to update" });
  const r = db.prepare(`UPDATE people SET ${sets} WHERE id=@id AND is_member=1`).run({ ...m, id: id(req) });
  if (!r.changes) return res.status(404).json({ error: "member not found" });
  res.json(getMember(id(req)));
});
app.delete("/api/members/:id", (req, res) => {
  // GDPR erase: member row cascades to connectors + edges; refresh() prunes contacts nobody else knows.
  const r = db.prepare(`DELETE FROM people WHERE id=? AND is_member=1`).run(id(req));
  if (!r.changes) return res.status(404).json({ error: "member not found" });
  refresh();
  res.status(204).end();
});

// --- connectors (grow / shrink the network)
app.post("/api/members/:id/connectors", (req, res) => {
  if (!getMember(id(req))) return res.status(404).json({ error: "member not found" });
  const { folder } = z.object({ folder: z.string().regex(/^[\w-]+$/) }).parse(req.body);
  importMember(folder, id(req));
  importEnrichment();
  refresh();
  res.status(201).json(db.prepare(`SELECT id, kind, source, created_at FROM connectors WHERE owner_id=?`).all(id(req)));
});
app.delete("/api/connectors/:id", (req, res) => {
  const r = db.prepare(`DELETE FROM connectors WHERE id=?`).run(id(req));
  if (!r.changes) return res.status(404).json({ error: "connector not found" });
  refresh();
  res.status(204).end();
});

// --- people
app.get("/api/people/:id", (req, res) => {
  const p = db.prepare(`SELECT id, name, headline, location, about, company, position, role_source, role_as_of, skills, education FROM people WHERE id=?`).get(id(req)) as Record<string, string> | undefined;
  if (!p) return res.status(404).json({ error: "person not found" });
  const experience = db.prepare(`SELECT company, title, start, end, location FROM experience WHERE person_id=?`).all(id(req));
  res.json({ ...p, skills: JSON.parse(p.skills ?? "[]"), education: JSON.parse(p.education ?? "[]"), experience, routes: routes(id(req)) });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) return res.status(400).json({ error: "invalid input", issues: err.issues });
  console.error(err.message); // message only: no request bodies / personal data in logs
  res.status(500).json({ error: err.message });
});

const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => console.log(`api on http://localhost:${port}`));
