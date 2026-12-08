# Spec: Networking tool that connects professionals

Connect the right people, ranked, with a short explanation of why each one fits.
Show the best route to each person: who in the group knows them, and how well.

## Users and use

Users: People with professional goals
Use: Networking

## Inputs

1. User's profile and data from connectors
2. Search query

## Output

1. List of professionals who best match the search

## What "good" means

The best route to each person.

## Approach

1. Simple CRUD API for user profiles, connectors, etc.
2. Search is in plain language, so it is non-deterministic. AI does the heavy lifting.
   1. Tech stack: **database**: SQLite; **backend**: TypeScript, Node.js, Express.js; **front-end**: Next.js; AI requests: Anthropic. Assume we have the API key.
   2. Build a network graph from the data we have.
   3. The network expands with new connector data.
   4. The network updates when users delete data or disconnect connectors.
   5. It returns the best possible route.
3. A simple UI to interact with the system.
   1. Main page: large search box, results list, user profile page, etc.

## Status (11:50)

- Done: ingest (dedupe, name cleaning, enrichment override, tie strength), CRUD for members/connectors/people, search (LLM path + rules fallback); UI with sidebar, @member scope, result cards with match badges, person drawer (connection paths), member drawer (connectors add/remove, GDPR delete), light/dark toggle, example requests; six examples + proxy eval in `results/`.
- LLM via Claude Code CLI on subscription (API key had no credits); rules fallback if it fails. Tests: CRUD API, 85% line coverage.
- Cut: 2-hop routes, intro requests, file upload, auth, UI tests.
