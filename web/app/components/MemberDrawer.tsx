"use client";
import { useCallback, useEffect, useState } from "react";
import type { Member } from "../types";
import { Badge } from "./Badge";
import { Drawer, H3 } from "./Drawer";

type Connector = { id: number; kind: string; source: string; created_at: string; edges: number };
type Detail = Member & { about?: string; company?: string; position?: string; connectors: Connector[] };

async function call(url: string, init?: RequestInit) {
  const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? r.statusText);
  return r.status === 204 ? null : r.json();
}

// Member profile + their connectors: connect a data export, remove a connector, or erase the member (GDPR).
export function MemberDrawer({ id, onClose, onChanged }: { id: number | null; onClose: () => void; onChanged: () => void }) {
  const [m, setM] = useState<Detail | null>(null);
  const [folder, setFolder] = useState("");
  const [confirm, setConfirm] = useState(""); // key of the destructive action awaiting a second click
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => { if (id != null) call(`/api/members/${id}`).then(setM).catch((e) => setError(String(e))); }, [id]);
  useEffect(() => { setM(null); setError(""); setConfirm(""); load(); }, [load]);

  async function act(fn: () => Promise<unknown>, after?: () => void) {
    setBusy(true);
    setError("");
    try { await fn(); setConfirm(""); onChanged(); (after ?? load)(); }
    catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }
  const danger = (key: string, label: string, fn: () => void) => (
    <button disabled={busy} onClick={() => (confirm === key ? fn() : setConfirm(key))}
      className={`rounded-md border px-2 py-0.5 text-xs ${confirm === key ? "border-red-600 bg-red-600 text-white" : "border-line text-muted hover:text-red-600"}`}>
      {confirm === key ? "Click again to confirm" : label}
    </button>
  );

  return (
    <Drawer open={id != null} label="Member details" onClose={onClose}>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {!m && !error && id != null && <p className="text-muted">Loading…</p>}
      {m && (
        <div className="flex flex-col gap-6">
          <header>
            <h2 className="text-xl font-semibold">{m.name}</h2>
            <p className="text-sm text-muted">{[m.headline, m.location].filter(Boolean).join(" · ")}</p>
          </header>

          <section>
            <H3>Connectors</H3>
            {!m.connectors.length && <p className="text-sm text-muted">No data connected yet.</p>}
            <ul className="flex flex-col gap-2">
              {m.connectors.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-line p-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate">{c.source}</p>
                    <div className="mt-1 flex gap-1.5"><Badge tone="blue">{c.kind}</Badge><Badge>{c.edges} ties</Badge></div>
                  </div>
                  {danger(`c${c.id}`, "Disconnect", () => act(() => call(`/api/connectors/${c.id}`, { method: "DELETE" })))}
                </li>
              ))}
            </ul>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); act(() => call(`/api/members/${m.id}/connectors`, { method: "POST", body: JSON.stringify({ folder }) }), () => { setFolder(""); load(); }); }}>
              <input aria-label="Export folder" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="export folder in data/, e.g. jonas_weber_linkedin_export"
                className="min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 text-sm outline-none focus:border-fg/50" />
              <button disabled={busy || !folder.trim()} className="rounded-md bg-fg px-3 py-1 text-sm text-bg disabled:opacity-40">{busy ? "…" : "Connect"}</button>
            </form>
          </section>

          <section className="border-t border-line pt-4">
            <H3>Danger zone</H3>
            <p className="mb-2 text-xs text-muted">Erases this member, their connectors and ties, and contacts nobody else knows.</p>
            {danger("member", "Delete member", () => act(() => call(`/api/members/${m.id}`, { method: "DELETE" }), onClose))}
          </section>
        </div>
      )}
    </Drawer>
  );
}
