// Entry point: load .env before anything reads env (db path, API key), then listen.
try { process.loadEnvFile(new URL("../../.env", import.meta.url).pathname); } catch { /* no .env: rely on real env */ }
const { app } = await import("./server.js");
const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => console.log(`api on http://localhost:${port}`));
