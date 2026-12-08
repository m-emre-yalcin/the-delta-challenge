# Delta Network

<!-- The hand-in. A reviewer should understand what, how, and how good in 3 minutes. -->

Four professionals pool their LinkedIn exports (plus Google contacts). Ask in plain language ("angel investors in Berlin who back B2B SaaS at pre-seed") and get a ranked list of people from the pooled network, a short reason each one fits, and the best route: which group member knows them and how well.

## Run it

```sh
cp .env.example .env        # add your API key
# put the challenge data in data/
npm install
npm run import -w api    # build api/delta.db from data/
npm run dev              # api :4000, web :3000 (proxies /api)
npm run examples -w api  # six brief requests -> results/example_queries.md
npm run eval -w api      # proxy metric -> results/eval.md
```

## Approach

- **Ingest** ([api/src/ingest.ts](api/src/ingest.ts)): each member folder becomes a `linkedin` connector (and `google` if contacts exist). People are deduped on a normalised LinkedIn URL (lower-case, no scheme/www, no trailing slash): 968 rows -> 528 people. Names cleaned (emoji, ", MBA", "Dr.", ALL-CAPS). "LinkedIn Member" rows (deleted accounts) skipped. Google contacts matched to people by cleaned name (60/75), the rest kept as URL-less people.
- **Enrichment overrides the Connections snapshot** for current role (112 of 833 rows had a different company, e.g. Zalando -> Tessera Health). `role_source`/`role_as_of` say where the role came from.
- **Tie strength** per edge = 1 + messages (capped) + warm messages (intro/dinner/coffee) + Google-contact note tier (close friend/trusted = 3) + recent contact. Best route = member with the highest summed strength.
- **Search** ([api/src/search.ts](api/src/search.ts)): Claude turns the request into keywords/company/location -> SQLite FTS5 + company filter give ~40 candidates -> Claude scores 0-10 with a one-line reason. Structured output (zod), responses cached in `results/llm_cache/`. If the LLM is unavailable, a plain-code fallback (stopwords, small synonym map, keyword-field scoring) runs instead and the UI says so.
- **Network changes**: `POST /api/members/:id/connectors` imports a folder, `DELETE /api/connectors/:id` disconnects; both recompute strengths and prune people nobody in the group knows any more. `DELETE /api/members/:id` erases a member and their exclusive contacts.
- API: `GET/POST /api/members`, `GET/PATCH/DELETE /api/members/:id`, `POST /api/members/:id/connectors`, `DELETE /api/connectors/:id`, `GET /api/people/:id`, `GET /api/search?q=&member_id=`.

## Results

- Six brief requests: [results/example_queries.md](results/example_queries.md). Metric: [results/eval.md](results/eval.md), precision@5 against a per-request proxy check on profile fields. **Mean P@5 = 0.67, all in rules mode** (the API key had no credits during the session, so the LLM path is written but untested end to end).
- Hand checks: angels in Berlin -> top 2 are investors in Berlin with B2B SaaS/pre-seed in their profile (good). Zalando logistics -> results are current Zalando staff but none in logistics; the obvious hit (Tom's contact, "Director Logistics Operations @ Zalando" in Connections.csv) has since moved to another company per enrichment, so the system correctly does not list her as at Zalando, but rules mode cannot say "nobody fits; X used to". Sales-team and fractional-CFO requests are weak (P@5 0.4): keyword matching can't read "scaled 0 -> 20".

## Decisions

- Express + Next (as in SPEC) over a Next-only app, though AI suggested Next-only would be faster to set up.
- Next.js rewrites `/api` to Express instead of adding CORS.
- Members are people with `is_member = 1`; no login/auth (out of scope for 2h).
- Connectors import from a folder under `data/` rather than file upload (avoids an upload dependency); folder name is validated (`^[\w-]+$`).
- Enrichment wins over Connections for current role (it is newer per README_DATA).
- No temperature 0: the current model (`claude-opus-5-5`) rejects sampling params; determinism comes from caching responses instead, with `effort: low`.
- Added a plain-code fallback when the API returned "credit balance too low", so the app works end to end without the LLM.

## Limitations

- LLM path not run (no API credits). Rules-mode ranking is keyword-based and weak for intent ("open to a new role", "raised seed in last two years").
- Google contact matching by name only: two different people with the same name would be merged.
- Tie strength weights are hand-picked, not validated.
- 23 enrichment records have `fetched_at` after today; used as-is.
- Proxy metric is automatic and rough; only a few cases were hand-checked.

## Next steps

- Run the LLM path, compare with rules mode on the same eval, and hand-label top-5 per request.
- 2-hop routes (member -> contact -> target) and intro requests between members.
- File upload for connectors; auth so each member only sees their own routes.

## Privacy

- `data/`, `api/delta.db`, `results/data_profile.txt` and `results/llm_cache/` are gitignored.
- Stored: names, professional profile fields, and per-edge aggregates (message count, last date, warm flag, note tier). **Not stored:** message text, emails, phone numbers, Google contact notes.
- Sent to the LLM: the request text and candidates' professional fields keyed by numeric id (headline, role, company, location, skills, experience, first 400 chars of about). No names, emails, messages.
- `DELETE /api/members/:id` and `DELETE /api/connectors/:id` remove the data and prune contacts no one else in the group knows.
- Server logs error messages only, no request bodies. API key read from `.env`, never printed.

## How I used AI

- Claude Code for scaffolding, profiling scripts, schema, ingest, API and UI; every step was run and the output checked (see commits).
- In the product: `claude-opus-5-5` for query parsing and reranking (structured output).

## Notes

- Before the slot I committed only this scaffold (empty templates, `.gitignore`, `CLAUDE.md` with my working rules for the AI assistant). All code was written during the 2 hours.
- <Anything that went wrong during the session.>
