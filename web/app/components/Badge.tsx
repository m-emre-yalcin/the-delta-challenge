// Semantic colours: green = fit/direct, amber = partial/warm, blue = criteria match, violet = place/company, gray = neutral.
const TONES = {
  green: "border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  amber: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  blue: "border-sky-600/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  violet: "border-violet-600/30 bg-violet-500/10 text-violet-700 dark:text-violet-400",
  gray: "border-line text-muted",
};
export type Tone = keyof typeof TONES;

export function Badge({ tone = "gray", title, children }: { tone?: Tone; title?: string; children: React.ReactNode }) {
  return <span title={title} className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs leading-5 ${TONES[tone]}`}>{children}</span>;
}
