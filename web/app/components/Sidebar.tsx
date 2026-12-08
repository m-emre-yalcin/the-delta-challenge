"use client";
import { useEffect, useState } from "react";
import type { Health } from "../types";

export function Sidebar({ recent, onPick }: { recent: string[]; onPick: (q: string) => void }) {
  const [open, setOpen] = useState(true);
  const [h, setH] = useState<Health | null>(null);
  useEffect(() => { fetch("/api/health").then((r) => r.json()).then(setH).catch(() => {}); }, []);

  return (
    <nav className={`flex shrink-0 flex-col border-r border-line bg-bg transition-[width] duration-300 ${open ? "w-60" : "w-14"}`}>
      <div className="flex h-14 items-center justify-between border-b border-line px-3">
        {open && <span className="font-semibold tracking-tight">Delta</span>}
        <button onClick={() => setOpen(!open)} aria-label={open ? "Collapse sidebar" : "Expand sidebar"} aria-expanded={open}
          className="rounded-md border border-line px-2 py-0.5 text-muted hover:text-fg">{open ? "‹" : "›"}</button>
      </div>
      {open && (
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-3 text-sm">
          <section>
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Recent</h2>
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
