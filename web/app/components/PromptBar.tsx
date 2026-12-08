import type { Member } from "../types";

type Props = { q: string; setQ: (q: string) => void; onSubmit: () => void; loading: boolean; members: Member[]; scope: string; setScope: (s: string) => void };

const pill = (on: boolean) => `rounded-full border px-3 py-1 text-xs transition-colors ${on ? "border-fg bg-fg text-bg" : "border-line text-muted hover:text-fg"}`;

export function PromptBar({ q, setQ, onSubmit, loading, members, scope, setScope }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="flex items-center gap-2 rounded-2xl border border-line bg-bg p-2 focus-within:border-fg/50">
        <input aria-label="Search" autoFocus className="flex-1 bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted"
          placeholder="Who should I talk to? e.g. a seed investor in climate tech in Berlin" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="rounded-xl bg-fg px-4 py-2 text-sm text-bg disabled:opacity-40" disabled={!q.trim() || loading}>{loading ? "Searching…" : "Search"}</button>
      </form>
      <div role="radiogroup" aria-label="Search as" className="flex flex-wrap gap-1.5">
        <button type="button" role="radio" aria-checked={!scope} className={pill(!scope)} onClick={() => setScope("")}>Whole group</button>
        {members.map((m) => (
          <button type="button" role="radio" aria-checked={scope === String(m.id)} key={m.id} className={pill(scope === String(m.id))} onClick={() => setScope(String(m.id))}>
            As {m.name} · {m.network_size}
          </button>
        ))}
      </div>
    </div>
  );
}
