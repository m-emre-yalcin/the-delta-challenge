"use client";
import { useEffect, useState } from "react";
import { MemberDrawer } from "./components/MemberDrawer";
import { PersonDrawer } from "./components/PersonDrawer";
import { PromptBar } from "./components/PromptBar";
import { ResultCard } from "./components/ResultCard";
import { Sidebar } from "./components/Sidebar";
import type { Member, SearchResponse } from "./types";

// Same requests as api/scripts/examples.ts (results/example_queries.md), so their LLM answers are cached.
const EXAMPLES = [
  "Angel investors in Berlin who have backed B2B SaaS at pre-seed",
  "Someone who has scaled a sales team in DACH from zero to 20+ people and could advise us",
  "Senior backend engineers with Python and Postgres who might be open to a new role",
  "Who could introduce me to someone at Zalando working on logistics or supply chain?",
  "Climate tech founders who raised a seed round in the last two years",
  "A fractional CFO with experience of fundraising for German GmbHs",
];

export default function Home() {
  const [q, setQ] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [scope, setScope] = useState("");
  const [recent, setRecent] = useState<string[]>([]); // in memory only: queries can contain personal data
  const [openId, setOpenId] = useState<number | null>(null);

  const [memberId, setMemberId] = useState<number | null>(null);
  const [version, setVersion] = useState(0); // bump after member/connector changes to refetch members + health

  useEffect(() => { fetch("/api/members").then((r) => r.json()).then(setMembers).catch(() => {}); }, [version]);

  async function addMember(name: string) {
    const r = await fetch("/api/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    if (!r.ok) return setError((await r.json()).error ?? r.statusText);
    setVersion((v) => v + 1);
    setMemberId((await r.json()).id);
  }
  const changed = () => { setVersion((v) => v + 1); setData(null); setScope(""); }; // network changed: old results/routes are stale

  async function search(query = q) {
    if (!query.trim()) return;
    setQ(query);
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}${scope ? `&member_id=${scope}` : ""}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? res.statusText);
      setData(body);
      setRecent((r) => [query, ...r.filter((x) => x !== query)].slice(0, 10));
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  const started = data || loading || error;
  return (
    <div className="flex h-dvh">
      <Sidebar recent={recent} onPick={search} members={members} onOpenMember={setMemberId} onAddMember={addMember} version={version} />
      <main className="flex-1 overflow-y-auto">
        <div className={`mx-auto flex max-w-3xl flex-col gap-6 px-4 pb-16 transition-[padding] duration-500 ${started ? "pt-8" : "pt-[28vh]"}`}>
          {!started && <h1 className="text-center text-3xl font-semibold tracking-tight">Who should I talk to?</h1>}
          <PromptBar onClear={!loading && (q || started) ? () => { setQ(""); setData(null); setError(""); } : undefined} examples={started ? undefined : EXAMPLES} onExample={search} q={q} setQ={setQ} onSubmit={() => search()} loading={loading} members={members} scope={scope} setScope={setScope} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          {data && (
            <p className="text-xs text-muted">
              {data.results.length} results from {data.candidates ?? 0} candidates{data.mode === "rules" && " · LLM unavailable, keyword ranking used"}
            </p>
          )}
          {data?.results.length === 0 && <p className="text-muted">No one matches yet. Try broader words.</p>}
          <ul className={`flex flex-col gap-3 transition-opacity duration-300 ${loading ? "opacity-50" : "opacity-100"}`}>
            {data?.results.map((r) => <li key={r.id}><ResultCard r={r} parsed={data.parsed} onOpen={() => setOpenId(r.id)} /></li>)}
          </ul>
        </div>
      </main>
      <PersonDrawer id={openId} onClose={() => setOpenId(null)} />
      <MemberDrawer id={memberId} onClose={() => setMemberId(null)} onChanged={changed} />
    </div>
  );
}
