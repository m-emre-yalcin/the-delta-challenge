"use client";
import { useState } from "react";

type Result = { id: number; name: string; why?: string; route?: string };

export default function Home() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setResults(data.results);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-8 flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">Who should I talk to?</h1>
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
      <ul className="flex flex-col gap-3">
        {results?.map((r) => (
          <li key={r.id} className="border rounded-lg p-4">
            <p className="font-medium">{r.name}</p>
            {r.why && <p className="text-sm">{r.why}</p>}
            {r.route && <p className="text-sm opacity-70">Route: {r.route}</p>}
          </li>
        ))}
      </ul>
    </main>
  );
}
