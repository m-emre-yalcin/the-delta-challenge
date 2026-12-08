import express from "express";

try { process.loadEnvFile(new URL("../../.env", import.meta.url).pathname); } catch { /* no .env: rely on real env */ }
const { db } = await import("./db.js");

const app = express();
app.use(express.json());

app.get("/api/health", (_req, res) => {
  const count = (t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;
  res.json({ ok: true, people: count("people"), connectors: count("connectors"), edges: count("edges"), llmKey: !!process.env.ANTHROPIC_API_KEY });
});

app.get("/api/search", (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (!q) return res.status(400).json({ error: "q is required" });
  res.json({ q, results: [] }); // TODO: LLM query parse + graph ranking
});

const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => console.log(`api on http://localhost:${port}`));
