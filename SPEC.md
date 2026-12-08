# Spec: Networking tool that connects profesisonals

Connect the right people, ranked, with a short explanation of why each one fits.
The best route to each person: who in the group knows them, and how well.

## Users and use

Users: People with profesisonal objectives
Use: Networking

## Inputs

1. User's profile, data form connectors
2. Search query

## Output

1. List of professionals closest to your search

## What "good" means

Best route to each person

## Approach

1. simple crud api for user profiles, connectors, ....
2. searching will be in plain language - so it will be non-deterministic. AI will take over the heavy lifting.
   1. tech stack: **database**: sqlite, **backend**: typescript, nodejs, express.js. **frond-end**: next.js. ai-requests -> antrophic. assume we have the api key.
   2. build network graph from the data we have
   3. the network should be expandable based on new connector data
   4. the network should be updated if users request to delete data or disconnect connectors
   5. it should bring the best route possible
3. a simple UI to interfere with the system
   1. mainpage - big search input box, results list, user profile page, ..

## Status (11:12)

- Done: ingest (dedupe, name cleaning, enrichment override, tie strength), CRUD for members/connectors/people, search (LLM path + rules fallback), UI search page with routes, six examples + proxy eval in `results/`.
- LLM via Claude Code CLI on subscription (API key had no credits); rules fallback if it fails. Tests: CRUD API, 85% line coverage.
- Cut: 2-hop routes, intro requests, file upload, auth, person page in UI.
