import type { Member } from "../types";

type Props = { onClear?: () => void; examples?: string[]; onExample?: (q: string) => void; q: string; setQ: (q: string) => void; onSubmit: () => void; loading: boolean; members: Member[]; scope: string; setScope: (s: string) => void };

// "@name" picks the member to search as (API takes one member_id); the mention is removed from the query text.
export function PromptBar({ onClear, examples, onExample, q, setQ, onSubmit, loading, members, scope, setScope }: Props) {
  const at = q.match(/@([\p{L} ]*)$/u);
  const sugg = at ? members.filter((m) => m.name.toLowerCase().startsWith(at[1].toLowerCase().trimStart())).slice(0, 5) : [];
  const me = members.find((m) => String(m.id) === scope);

  function pick(m: Member) {
    setScope(String(m.id));
    setQ(q.slice(0, at!.index).trimEnd());
  }

  return (
    <div className="relative flex flex-col gap-2">
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="flex items-center gap-2 rounded-2xl border border-line bg-bg p-2 focus-within:border-fg/50">
        {me && (
          <span className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs">
            @{me.name}
            <button type="button" aria-label={`Remove ${me.name}`} onClick={() => setScope("")} className="text-muted hover:text-fg">✕</button>
          </span>
        )}
        <input aria-label="Search" autoFocus className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted"
          placeholder="e.g. a seed investor in climate tech in Berlin" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (sugg.length && (e.key === "Enter" || e.key === "Tab")) { e.preventDefault(); pick(sugg[0]); } }} />
        {onClear && <button type="button" onClick={onClear} aria-label="Clear search and results" title="Clear" className="rounded-md px-2 text-muted hover:text-fg">✕</button>}
        <button className="rounded-xl bg-fg px-4 py-2 text-sm text-bg disabled:opacity-40" disabled={!q.trim() || loading}>{loading ? "Searching…" : "Search"}</button>
      </form>
      {sugg.length > 0 && (
        <ul role="listbox" aria-label="Members" className="absolute top-full z-10 mt-1 w-64 rounded-xl border border-line bg-bg p-1">
          {sugg.map((m) => (
            <li key={m.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => pick(m)} className="flex w-full justify-between rounded-lg px-3 py-1.5 text-left text-sm hover:bg-line">
                <span>{m.name}</span><span className="text-xs text-muted">{m.network_size}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="px-2 text-xs text-muted">
        {me ? `Searching as ${me.name}: their own contacts come first.` : "Searching the whole group. Type @ to search as a member and put their own contacts first."}
      </p>
      {examples && (
        <div className="mt-4 flex flex-col gap-2 px-2">
          <p className="text-xs uppercase tracking-wide text-muted">Try an example</p>
          <ul className="flex flex-col gap-1">
            {examples.map((x) => <li key={x}><button type="button" onClick={() => onExample?.(x)} className="w-full rounded-lg border border-line px-3 py-2 text-left text-sm text-muted hover:border-fg/40 hover:text-fg">{x}</button></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
