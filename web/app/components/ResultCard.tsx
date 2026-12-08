import type { Parsed, Result, Route } from "../types";
import { Badge, type Tone } from "./Badge";

type B = { tone: Tone; label: string; title: string };

export function routeBadges(r: Route): B[] {
  const out: B[] = [];
  if (r.warm) out.push({ tone: "amber", label: "Warm", title: "Recent two-way contact" });
  if (r.messages) out.push({ tone: "gray", label: `${r.messages} msgs`, title: "Messages exchanged" });
  if (r.offline_tie) out.push({ tone: "gray", label: "Offline tie", title: "Also in phone/Google contacts" });
  return out;
}

// Explain the match from fields we already have: fit score, which parsed criteria the card's fields hit, and the route.
function matchBadges(r: Result, p?: Parsed): B[] {
  const out: B[] = [{ tone: r.score >= 7 ? "green" : "amber", label: `Fit ${r.score}/10`, title: r.why }];
  const text = `${r.headline} ${r.position} ${r.company}`.toLowerCase();
  const hits = p?.keywords.map((k) => k.toLowerCase()).filter((k) => text.includes(k)) ?? [];
  hits.filter((k) => !hits.some((o) => o !== k && o.includes(k))).forEach((k) => out.push({ tone: "blue", label: k, title: "Search keyword found in role/headline" }));
  if (p?.company && r.company?.toLowerCase().includes(p.company.toLowerCase())) out.push({ tone: "violet", label: `@ ${r.company}`, title: "Works at the requested company" });
  if (p?.location && r.location?.includes(p.location)) out.push({ tone: "violet", label: p.location, title: "In the requested location" });
  const br = r.best_route;
  if (br) out.push(br.direct ? { tone: "green", label: "Direct contact", title: "You know them yourself" } : { tone: "gray", label: `Via ${br.member}`, title: `Best route, tie strength ${br.strength}` }, ...routeBadges(br));
  return out;
}

export function ResultCard({ r, parsed, onOpen }: { r: Result; parsed?: Parsed; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="w-full text-left rounded-xl border border-line bg-bg p-4 transition-colors hover:border-fg/40 focus-visible:outline-2 focus-visible:outline-fg">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium">{r.name}</p>
        {r.routes.length > 1 && <span className="text-xs text-muted shrink-0">{r.routes.length} routes</span>}
      </div>
      <p className="text-sm text-muted">{[r.headline || (r.position && `${r.position} @ ${r.company}`), r.location].filter(Boolean).join(" · ")}</p>
      <p className="mt-2 text-sm">{r.why}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {matchBadges(r, parsed).map((b, i) => <Badge key={i} tone={b.tone} title={b.title}>{b.label}</Badge>)}
      </div>
    </button>
  );
}
