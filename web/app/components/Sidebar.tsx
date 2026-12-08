"use client";
import { useEffect, useState } from "react";
import type { Health, Member } from "../types";
import { ThemeToggle } from "./ThemeToggle";

type Props = { recent: string[]; onPick: (q: string) => void; members: Member[]; onOpenMember: (id: number) => void; onAddMember: (name: string) => Promise<void>; version: number };

const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">{children}</h2>;

export function Sidebar({ recent, onPick, members, onOpenMember, onAddMember, version }: Props) {
  const [open, setOpen] = useState(true);
  const [h, setH] = useState<Health | null>(null);
  const [name, setName] = useState("");
  useEffect(() => { fetch("/api/health").then((r) => r.json()).then(setH).catch(() => {}); }, [version]);

  return (
    <nav className={`flex shrink-0 flex-col border-r border-line bg-bg transition-[width] duration-300 ${open ? "w-60" : "w-14"}`}>
      <div className="flex h-14 items-center justify-between border-b border-line px-3">
        {open && <span className="flex-1 font-semibold tracking-tight">Delta</span>}
        {open && <span className="mr-1"><ThemeToggle /></span>}
        <button onClick={() => setOpen(!open)} aria-label={open ? "Collapse sidebar" : "Expand sidebar"} aria-expanded={open}
          className="rounded-md border border-line px-2 py-0.5 text-muted hover:text-fg">{open ? "‹" : "›"}</button>
      </div>
      {open && (
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-3 text-sm">
          <section>
            <H2>Members</H2>
            <ul className="flex flex-col">
              {members.map((m) => (
                <li key={m.id}>
                  <button onClick={() => onOpenMember(m.id)} className="flex w-full justify-between gap-2 rounded-md px-2 py-1 text-left hover:bg-line">
                    <span className="truncate">{m.name}</span><span className="text-xs text-muted">{m.network_size}</span>
                  </button>
                </li>
              ))}
            </ul>
            <form className="mt-2 flex gap-1" onSubmit={(e) => { e.preventDefault(); onAddMember(name.trim()).then(() => setName("")); }}>
              <input aria-label="New member name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Add member…"
                className="min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 outline-none focus:border-fg/50" />
              <button aria-label="Add member" disabled={!name.trim()} className="rounded-md border border-line px-2 text-muted hover:text-fg disabled:opacity-40">+</button>
            </form>
          </section>
          <section>
            <H2>Recent</H2>
            {!recent.length && <p className="text-muted">No searches yet.</p>}
            <ul className="flex flex-col">
              {recent.map((q) => <li key={q}><button onClick={() => onPick(q)} className="w-full truncate rounded-md px-2 py-1 text-left hover:bg-line">{q}</button></li>)}
            </ul>
          </section>
          {h && (
            <section className="mt-auto border-t border-line pt-3 text-xs text-muted">
              {h.people} people · {h.edges} ties · {h.connectors} connectors
            </section>
          )}
        </div>
      )}
    </nav>
  );
}
