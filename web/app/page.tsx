"use client";
import { useEffect, useState } from "react";

type Route = { member_id: number; member: string; strength: number; messages: number; warm: number; offline_tie: number; direct?: boolean };
type Result = { id: number; name: string; headline?: string; position?: string; company?: string; location?: string; score: number; why: string; best_route?: Route; routes: Route[] };
type Member = { id: number; name: string; network_size: number };

export default function Home() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [me, setMe] = useState("");
  const [mode, setMode] = useState("");

  useEffect(() => { fetch("/api/members").then((r) => r.json()).then(setMembers).catch(() => {}); }, []);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}${me ? `&member_id=${me}` : ""}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setResults(data.results);
      setMode(data.mode);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-8 flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">Who should I talk to?</h1>
      <label className="text-sm flex gap-2 items-center">
        Searching as
        <select aria-label="Searching as" className="border rounded px-2 py-1" value={me} onChange={(e) => setMe(e.target.value)}>
          <option value="">the whole group</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.network_size})</option>)}
        </select>
      </label>
      <form onSubmit={search} className="flex gap-2">
        <input
          aria-label="Search"
          className="flex-1 border rounded-lg px-4 py-3 text-lg"
          placeholder="e.g. a seed investor in climate tech in Berlin"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="border rounded-lg px-4" disabled={!q.trim() || loading}>
          {loading ? "…" : "Search"}
        </button>
      </form>
      {error && <p className="text-red-600">{error}</p>}
      {results && results.length === 0 && <p>No results.</p>}
      {mode === "rules" && <p className="text-sm text-amber-700">LLM unavailable: keyword ranking used.</p>}
      <ul className="flex flex-col gap-3">
        {results?.map((r) => (
          <li key={r.id} className="border rounded-lg p-4">
            <div className="flex justify-between gap-2">
              <p className="font-medium">{r.name}</p>
              <span className="text-sm opacity-70">fit {r.score}/10</span>
            </div>
            <p className="text-sm opacity-80">{r.position} @ {r.company} · {r.location}</p>
            <p className="text-sm mt-1">{r.why}</p>
            {r.best_route && (
              <p className="text-sm mt-1">
                Route: {r.best_route.direct ? "you know them directly" : `ask ${r.best_route.member}`} (tie {r.best_route.strength}
                {r.best_route.messages ? `, ${r.best_route.messages} msgs` : ""}{r.best_route.warm ? ", warm" : ""}{r.best_route.offline_tie ? ", offline contact" : ""})
                {r.routes.length > 1 && <span className="opacity-70"> · also: {r.routes.slice(1).map((x) => x.member).join(", ")}</span>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
