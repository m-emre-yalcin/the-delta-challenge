# Evaluation

Run: 2026-12-08T10:52, cache bypassed (real latency). Gold = hand-picked relevant ids per request (see `api/scripts/evaluate.ts`).
ret.R = share of gold in the retrieved candidates (FTS/SQL), P@5 = share of top 5 in gold (no-match row: 1 if 0 results), R = share of gold in results, reach@5 = mean best-route tie strength of top 5. Proxy = old regex check, P@5.

| Request | Mode | Gold | Cands | ret.R | Results | P@5 | R | reach@5 | Proxy | parse ms | retrieve ms | rerank ms | total ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Angel investors in Berlin who have backed B2B SaaS at pre-seed | llm | 3 | 37 | 1.00 | 3 | 1.00 | 1.00 | 4.83 | 1.00 | 5206 | 22 | 17795 | 23024 |
| Someone who has scaled a sales team in DACH from zero to 20+ people and could advise us | llm | 2 | 40 | 1.00 | 2 | 1.00 | 1.00 | 6.15 | 1.00 | 4676 | 7 | 15706 | 20389 |
| Senior backend engineers with Python and Postgres who might be open to a new role | llm | 4 | 40 | 1.00 | 6 | 0.80 | 1.00 | 3.30 | 0.80 | 4478 | 3 | 19637 | 24119 |
| Who could introduce me to someone at Zalando working on logistics or supply chain? | llm | 4 | 40 | 0.75 | 5 | 0.20 | 0.25 | 3.50 | 0.20 | 8133 | 4 | 16227 | 24365 |
| Climate tech founders who raised a seed round in the last two years | llm | 2 | 39 | 1.00 | 2 | 1.00 | 1.00 | 5.65 | 1.00 | 4265 | 3 | 13864 | 18132 |
| A fractional CFO with experience of fundraising for German GmbHs | llm | 2 | 40 | 1.00 | 2 | 1.00 | 1.00 | 7.65 | 1.00 | 4612 | 2 | 12553 | 17167 |
| Business Angels in Berlin, die B2B-SaaS in der Pre-Seed-Phase finanziert haben | llm | 3 | 37 | 1.00 | 3 | 1.00 | 1.00 | 4.83 | - | 4679 | 2 | 16683 | 21364 |
| Astronauts who have walked on the moon | llm | 0 | 0 | - | 0 | 1.00 | - | - | - | 4131 | 1 | 0 | 4132 |

**Mean ret.R 0.96 · P@5 0.88 · R 0.89 · reach@5 5.13 · proxy P@5 0.83**

**Latency per search: p50 21364 ms, max 24365 ms**
