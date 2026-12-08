# Delta Network

<!-- The hand-in. A reviewer should understand what, how, and how good in 3 minutes. -->

Four professionals pool their LinkedIn exports (plus Google contacts). Ask in plain language ("angel investors in Berlin who back B2B SaaS at pre-seed") and get a ranked list of people from the pooled network, a short reason each one fits, and the best route: which group member knows them and how well.

## Run it

```sh
cp .env.example .env        # LLM_PROVIDER=subscription (default: headless `claude` CLI, must be logged in) or api (+ ANTHROPIC_API_KEY)
# put the challenge data in data/
npm install
npm run import -w api    # build api/delta.db from data/
npm run dev              # api :4000, web :3000 (proxies /api)
npm run examples -w api  # six brief requests -> results/example_queries.md
npm run eval -w api      # proxy metric -> results/eval.md
npm test -w api          # CRUD API tests (in-memory DB, synthetic fixtures); npm run coverage -w api
```

## Approach

- **Ingest** ([api/src/ingest.ts](api/src/ingest.ts)): each member folder becomes a `linkedin` connector (and `google` if contacts exist). People are deduped on a normalised LinkedIn URL (lower-case, no scheme/www, no trailing slash): 968 rows -> 528 people. Names cleaned (emoji, ", MBA", "Dr.", ALL-CAPS). "LinkedIn Member" rows (deleted accounts) skipped. Google contacts matched to people by cleaned name (60/75), the rest kept as URL-less people.
- **Enrichment overrides the Connections snapshot** for current role (112 of 833 rows had a different company, e.g. Zalando -> Tessera Health). `role_source`/`role_as_of` say where the role came from.
- **Tie strength** per edge = 1 + messages (capped) + warm messages (intro/dinner/coffee) + Google-contact note tier (close friend/trusted = 3) + recent contact. Best route = member with the highest summed strength.
- **Search** ([api/src/search.ts](api/src/search.ts)): Claude turns the request into keywords/company/location -> SQLite FTS5 + company filter give ~40 candidates -> Claude scores 0-10 with a one-line reason. Claude is called via the local Claude Code CLI (`claude -p --json-schema`, no tools, no session saved) on the user's subscription; output validated with zod, cached in `results/llm_cache/`. If the LLM is unavailable, a plain-code fallback (stopwords, small synonym map, keyword-field scoring) runs instead and the UI says so.
- **Network changes**: `POST /api/members/:id/connectors` imports a folder, `DELETE /api/connectors/:id` disconnects; both recompute strengths and prune people nobody in the group knows any more. `DELETE /api/members/:id` erases a member and their exclusive contacts.
- API: `GET/POST /api/members`, `GET/PATCH/DELETE /api/members/:id`, `POST /api/members/:id/connectors`, `DELETE /api/connectors/:id`, `GET /api/people/:id`, `GET /api/search?q=&member_id=`.

## UI

Next.js app in [web/app](web/app): a collapsible sidebar (members, recent searches, network size, light/dark toggle) and a main area with one search bar.

- Type a request, or click one of the six example requests shown under the bar (their answers are cached, so they come back instantly). ✕ in the bar clears the input and results.
- Type `@` to search as a member (`@Jonas…`): it fills `member_id`, so that member's own contacts become the best route. The hint under the bar says who you are searching as.
- Each result card shows the LLM's reason plus colour-coded badges explaining the match: fit score (green 7+, amber 5-6), search keywords found in the role (blue), requested company/location (violet), and the route (direct contact / via member, warm, message count, offline tie).
- Click a card: a slide-over shows every connection path (member -> person, with a tie-strength bar), about, skills and experience.
- Click a member in the sidebar: their connectors with edge counts, connect another export folder, disconnect, or delete the member (destructive actions need a second click).

## Results

- Six brief requests: [results/example_queries.md](results/example_queries.md). Metric: [results/eval.md](results/eval.md), precision@5 against a per-request proxy check on profile fields.
- **LLM mode: mean P@5 = 0.87. Rules fallback: 0.67** (measured earlier in the session with the old sales proxy, which only read titles; the fixed proxy also reads headline/about).
- Hand checks (LLM mode):
  - Angels in Berlin: Katrin Vogelsang ("40+ pre-seed/seed B2B SaaS investments"), Adaeze Okonkwo, Florian Achterberg. All correct, with routes via Jonas / Lerato.
  - Zalando logistics: #1 is Dominik Krause, now at HelloFresh, but "6 years in Zalando's fulfilment network team, still close to the team" — a good *connector* the proxy (currently at Zalando) counts as a miss. Tom's former "Director Logistics Operations @ Zalando" contact has moved on per enrichment, so she is correctly not listed as at Zalando.
  - Fractional CFO: Anja Riedel ("ran 12 financing rounds for German GmbHs") at 10, Daniel Marquardt (interim CFO, no GmbH evidence) at 6-8. Sensible.
  - The LLM returns few results (2-7) because it only keeps score >= 5; recall is not measured.

## Decisions

- Express + Next (as in SPEC) over a Next-only app, though AI suggested Next-only would be faster to set up.
- Next.js rewrites `/api` to Express instead of adding CORS.
- Members are people with `is_member = 1`; no login/auth (out of scope for 2h).
- Connectors import from a folder under `data/` rather than file upload (avoids an upload dependency); folder name is validated (`^[\w-]+$`).
- Enrichment wins over Connections for current role (it is newer per README_DATA).
- `LLM_PROVIDER` in `.env` picks the LLM backend: `subscription` (default; headless Claude Code CLI on my Claude login, used at work) or `api` (Anthropic SDK, `claude-opus-5-5`, needs a funded key). The API key had no credits during the session, so the results were produced with `subscription`; `api` mode was only checked to the point of the "credit balance too low" error, then falling back to rules. `ANTHROPIC_API_KEY` is stripped from the child env so the subscription login is used. This is fine for a local demo; a hosted product serving other users would need an API key.
- No temperature control in the CLI; determinism comes from caching responses.
- Plain-code fallback (rules mode) when the LLM call fails, so the app always works end to end; the UI says when it is used.
- Show the profile **headline** rather than enrichment experience[0]: in this data, experience entries sometimes contradict the headline (e.g. headline "VP Sales @ Pliant", experience[0] "Customer Success Manager @ Celonis").
- UI: picked search scope with `@member` in the search bar instead of a row of member pills under it (my call: pills cluttered the start screen). The API takes one `member_id`, so one mention at a time.
- UI: match badges are computed in the browser from fields the API already returns (score, parsed keywords/company/location, route) rather than asking the LLM for tags: free and consistent.
- Ranking issue seen while testing the UI: for "angel investor in climate tech in Berlin" the LLM scored Katrin Vogelsang 6/10 while its own reason says "stated focus is B2B SaaS, not climate". Left as-is (no time); the badge shows it as a partial (amber) fit.
- Eval proxy for the sales request originally read only job titles and scored 0.00 while hand-check showed both results correct; changed it to also read headline/about.

## Limitations

- LLM calls shell out to `claude` (one process per call, ~10-20 s per uncached search). Rules mode is keyword-based and weak for intent.
- `opus` alias in this CLI version resolves to Claude Opus 4.5, not the latest model.
- Search ranking itself has no unit tests (only the proxy eval); tests cover the CRUD API and ingest (85% line coverage).
- Google contact matching by name only: two different people with the same name would be merged.
- Tie strength weights are hand-picked, not validated.
- 23 enrichment records have `fetched_at` after today; used as-is.
- UI checked by hand in Chrome (search, @mention, person drawer, dark mode); theme toggle, example clicks and the member drawer checked only by API calls / rendered HTML. No UI tests; no keyboard navigation in the @ suggestion list.
- Proxy metric is automatic and rough; only a few cases were hand-checked.

## Next steps

- Run the LLM path, compare with rules mode on the same eval, and hand-label top-5 per request.
- 2-hop routes (member -> contact -> target) and intro requests between members.
- File upload for connectors; auth so each member only sees their own routes.

## Privacy

- `data/`, `api/delta.db`, `results/data_profile.txt` and `results/llm_cache/` are gitignored.
- Stored: names, professional profile fields, and per-edge aggregates (message count, last date, warm flag, note tier). **Not stored:** message text, emails, phone numbers, Google contact notes.
- The CLI runs with `--no-session-persistence` and no tools, from a temp dir, so prompts with profile data are not saved to disk by Claude Code.
- Sent to the LLM: the request text and candidates' professional fields keyed by numeric id (headline, role, company, location, skills, experience, first 400 chars of about). No names, emails, messages.
- `DELETE /api/members/:id` and `DELETE /api/connectors/:id` remove the data and prune contacts no one else in the group knows.
- The UI keeps recent searches in memory only (gone on reload); the only browser storage is the light/dark choice.
- Server logs error messages only, no request bodies. API key read from `.env`, never printed.

## How I used AI

- Claude Code for scaffolding, profiling scripts, schema, ingest, API and UI; every step was run and the output checked (see commits).
- In the product: Claude (Opus via Claude Code CLI, subscription) for query parsing and reranking, JSON-schema structured output.

## Notes

- Before the slot I committed only this scaffold (empty templates, `.gitignore`, `CLAUDE.md` with my working rules for the AI assistant). All code was written during the 2 hours.
- <Anything that went wrong during the session.>
