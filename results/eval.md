# Evaluation

Proxy check per request (automatic, from profile fields) — precision@5 = share of top-5 results passing it. Proxies are rough: they can't see 'open to a new role' or 'raised seed'.

| Request | Proxy | Mode | Results | P@5 |
|---|---|---|---|---|
| Angel investors in Berlin who have backed B2B SaaS at pre-seed | angel/investor in headline+about AND Berlin | rules | 4 | 1.00 |
| Someone who has scaled a sales team in DACH from zero to 20+ people and could advise us | sales/revenue leadership title now or before | rules | 10 | 0.40 |
| Senior backend engineers with Python and Postgres who might be open to a new role | backend/engineer role AND Python AND Postgres skills | rules | 10 | 0.80 |
| Who could introduce me to someone at Zalando working on logistics or supply chain? | currently at Zalando | rules | 5 | 0.80 |
| Climate tech founders who raised a seed round in the last two years | founder AND climate/energy terms | rules | 10 | 0.60 |
| A fractional CFO with experience of fundraising for German GmbHs | CFO/finance in title or headline | rules | 10 | 0.40 |

**Mean P@5: 0.67**
