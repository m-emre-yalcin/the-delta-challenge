"use client";
import { useEffect, useState } from "react";
import type { Person } from "../types";
import { Badge } from "./Badge";
import { Drawer, H3 } from "./Drawer";
import { routeBadges } from "./ResultCard";

const fmt = (e: unknown) => (typeof e === "string" ? e : Object.values(e as object).filter(Boolean).join(" · "));

export function PersonDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const [p, setP] = useState<Person | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (id == null) return;
    setP(null);
    setError("");
    fetch(`/api/people/${id}`).then(async (r) => (r.ok ? setP(await r.json()) : setError((await r.json()).error ?? r.statusText))).catch((e) => setError(String(e)));
  }, [id]);


  const open = id != null;
  const max = Math.max(1, ...(p?.routes.map((r) => r.strength) ?? []));
  return (
    <Drawer open={open} label="Person details" onClose={onClose}>
        {error && <p className="text-red-600">{error}</p>}
        {!p && !error && open && <p className="text-muted">Loading…</p>}
        {p && (
          <div className="flex flex-col gap-6">
            <header>
              <h2 className="text-xl font-semibold">{p.name}</h2>
              <p className="text-sm text-muted">{[p.headline, p.location].filter(Boolean).join(" · ")}</p>
              {p.role_as_of && <p className="mt-1 text-xs text-muted">Role as of {p.role_as_of} ({p.role_source})</p>}
            </header>

            <section>
              <H3>Connection paths</H3>
              {!p.routes.length && <p className="text-sm text-muted">Nobody in the group knows them.</p>}
              <ol className="flex flex-col gap-2">
                {p.routes.map((r) => (
                  <li key={r.member_id} className="rounded-lg border border-line p-3">
                    <p className="text-sm"><span className="font-medium">{r.member}</span> <span className="text-muted">→</span> {p.name}</p>
                    <div className="mt-2 h-1 rounded-full bg-line" title={`Tie strength ${r.strength}`}>
                      <div className="h-1 rounded-full bg-fg" style={{ width: `${(r.strength / max) * 100}%` }} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge>tie {r.strength}</Badge>
                      {routeBadges(r).map((b) => <Badge key={b.label} tone={b.tone} title={b.title}>{b.label}</Badge>)}
                      {r.connected_on && <Badge title="Connected on">since {r.connected_on}</Badge>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {p.about && <section><H3>About</H3><p className="text-sm whitespace-pre-line">{p.about}</p></section>}

            {p.skills.length > 0 && (
              <section>
                <H3>Skills</H3>
                <div className="flex flex-wrap gap-1.5">{p.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div>
              </section>
            )}

            {p.experience.length > 0 && (
              <section>
                <H3>Experience</H3>
                <ul className="flex flex-col divide-y divide-line border-y border-line">
                  {p.experience.map((e, i) => (
                    <li key={i} className="py-2 text-sm">
                      <p>{e.title} <span className="text-muted">@ {e.company}</span></p>
                      <p className="text-xs text-muted">{[e.start && `${e.start} – ${e.end ?? "now"}`, e.location].filter(Boolean).join(" · ")}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {p.education.length > 0 && (
              <section>
                <H3>Education</H3>
                <ul className="text-sm">{p.education.map((e, i) => <li key={i}>{fmt(e)}</li>)}</ul>
              </section>
            )}
          </div>
        )}
    </Drawer>
  );
}
