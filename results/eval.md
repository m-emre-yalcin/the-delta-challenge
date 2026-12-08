# Evaluation

Proxy check per request (automatic, from profile fields) — precision@5 = share of top-5 results passing it. Proxies are rough: they can't see 'open to a new role' or 'raised seed'.

| Request | Proxy | Mode | Results | P@5 |
|---|---|---|---|---|
| Angel investors in Berlin who have backed B2B SaaS at pre-seed | angel/investor in headline+about AND Berlin | llm | 3 | 1.00 |
| Someone who has scaled a sales team in DACH from zero to 20+ people and could advise us | sales leadership in title, history, headline or about | llm | 2 | 1.00 |
| Senior backend engineers with Python and Postgres who might be open to a new role | backend/engineer role AND Python AND Postgres skills | llm | 6 | 0.80 |
| Who could introduce me to someone at Zalando working on logistics or supply chain? | currently at Zalando | llm | 7 | 0.40 |
| Climate tech founders who raised a seed round in the last two years | founder AND climate/energy terms | llm | 2 | 1.00 |
| A fractional CFO with experience of fundraising for German GmbHs | CFO/finance in title or headline | llm | 2 | 1.00 |

**Mean P@5: 0.87**
