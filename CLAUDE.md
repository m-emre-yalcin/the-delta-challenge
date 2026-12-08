# Working agreement

Time-boxed build: 2 hours. Brief arrived at: **10:00 CET**, deadline **12:00 CET**. I make the
decisions; you help me build fast and spot problems. Keep replies short.

## How we work

- **Plan before code.** For each new step, give a 3–5 bullet plan and wait for my OK.
  Exception: if I say "go", or the step is small and obvious (a fix, a rename, a
  follow-up to an approved plan), skip the wait: state the plan in one line and do it.
- **Small steps.** One concern per change, small diffs I can read. No drive-by
  refactors, no extra features I didn't ask for.
- **Run it, then show it.** Never say something works without running it. Show the
  real output (trimmed), and point out anything that looks wrong or surprising.
- **When I'm stuck:** give me a hint or at most two options with the trade-off.
  Don't take over and rewrite things unless I say "just do it".
- **Disagree when it matters.** If my approach has a problem, say so in one line.
- **Commits:** suggest a commit after every working step, with a short message.

## Data

- Never read raw data files whole. Write a small script that profiles them
  (row count, columns, types, nulls, duplicates, 5 sample rows) and read that.
- Raw data lives in `data/` and is gitignored. Derived outputs go in `results/`.

## Privacy (GDPR)

- Treat the data as personal data, even if it looks synthetic.
- Send an LLM only the fields it needs. Drop or mask names, emails, phones; use ids.
- No personal data in logs, prompts saved to disk, or committed results beyond
  what the result needs. Keys only in `.env`, never printed.
- Note what we did about privacy in the README.

## LLM features

- Plain code first (rules, scoring, SQL). Use an LLM only where it clearly adds value.
- Structured output validated against a schema, temperature 0, try on a small
  sample before the full set, cache responses to a file so reruns are free.

## Evidence

- Anything that ranks, matches, classifies or extracts needs a check: a few cases
  inspected by hand plus one simple metric. Write it to `results/` and the README.

## Time

- Run `date` at the start of each step and tell me how much time is left.
- No working end-to-end version 60 minutes in: say so, and help me cut scope.
- 20 minutes left: stop features. Finish README, results, push.

## Docs

- `SPEC.md` is the plan; `README.md` is the hand-in. Keep both current.
- Log real decisions and any AI suggestion I rejected (and why) in README > Decisions.
