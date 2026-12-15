# Crossed Wires

Find out where your team disagrees before the work starts.

Someone describes a piece of work. The AI writes questions specific to it. Everyone answers
**privately**. When the host reveals the answers, the AI compares them, shows every real
disagreement, and proposes ways to settle each one. The team votes. Once everyone agrees on
every point, the AI writes one **agreed work brief**.

> Status: **Step 2 of 8 - the complete room experience.** Polish, hardening and extra edge cases
> come in later steps (see the roadmap).

## How Netlify powers the product

| Netlify product | What it does here |
| --- | --- |
| **Netlify AI Gateway** | Writes the questions for a request, compares everyone's answers and finds the disagreements, proposes resolution options, plays the *simulated* teammates' votes in demo rooms, and writes the final brief. Called server-side with Google's official `@google/genai` SDK using Gateway credentials injected at runtime. No provider API key is required. |
| **Netlify Database** | Stores rooms, participants, questions, answers, disagreements, options, votes, briefs and an AI-usage log. The blind-until-reveal rule, the voting rule and the "agreed" rule all depend on it. |
| **Netlify Functions** | One function (`netlify/functions/api.ts`) serves the JSON API. |
| **Netlify hosting** | Builds from GitHub, serves the React app, applies database migrations on deploy. |

## The flow

1. **Create** a room: the host describes the work. Gemini writes exactly 3 questions for it.
2. **Invite** teammates with a link (no accounts). Each person gets a private token.
3. **Answer** privately. Drafts autosave. Submitting locks a person's answers.
4. **Reveal** (host): needs at least two submitted people. Gemini groups the answers into
   *alignments* and *disagreements* (who stands where, why it matters, 2 to 3 options each).
5. **Resolve**: everyone votes on an option per disagreement, or proposes their own. A disagreement
   is **agreed only when every participant votes for the same option**.
6. **Brief** (host): Gemini writes the brief. The decisions in it come from the database, never
   from the model. Copy it as Markdown or download it.

### Privacy: blind until reveal

The server only ever sends a participant their **own** answers until the room is revealed. This is
enforced in two places: the database query only loads other people's answers after reveal, and
`server/state.ts` filters again when building the response. `tests/state.test.ts` proves no other
answer text appears in the response while answering.

### Solo demo

"Try the demo" creates a real room from a prepared scenario (`shared/demo.ts`). You are the host. Three
**simulated teammates** have already answered. They are scripted, clearly labelled *Simulated* in the
UI and flagged `is_simulated` in the database. After you answer, everything else is live: the AI
compares all four people's answers, finds the disagreements, proposes options, votes in character as
each simulated teammate (and reacts to any proposal you add), and writes the brief. You can also open
the invite link in a private window to join the demo room as a real second person.

## Tech stack

Vite, React, TypeScript, Tailwind CSS v4, Netlify Functions, Netlify Database (Postgres),
Netlify AI Gateway via Google's `@google/genai` SDK. No accounts system and no websockets
(the page polls every few seconds).

## Project structure

```
src/                      React app
  components/room/        The room screens (join, answer, wait, compare, resolve, brief)
  lib/                    API client, routing, session storage, polling hook
shared/                   Types, limits, demo scenario, brief -> Markdown (used by both sides)
server/                   Server code used by the function
  rooms.ts                All API handlers
  prompts.ts              AI prompts and strict parsers for the model's JSON
  ai.ts                   AI Gateway client (validates replies, retries once, logs usage)
  state.ts                Builds what each viewer may see (blind rule lives here)
  db.ts, auth.ts, http.ts, router.ts
netlify/functions/        api.ts (the API) and health.ts
netlify/database/migrations/   SQL migrations, applied on deploy
tests/                    Unit tests
```

## API

All under `/api`. Requests carry `x-participant-token` once you have joined.

| Method and path | Purpose |
| --- | --- |
| `POST /rooms` | Create a room (AI writes questions) |
| `POST /demo` | Create the demo room |
| `GET /rooms/:code` | Room state for the viewer |
| `POST /rooms/:code/join` | Join with a name |
| `PUT /rooms/:code/answers` | Save drafts or submit |
| `POST /rooms/:code/reveal` | Host: compare answers |
| `POST /rooms/:code/disagreements/:id/vote` | Vote for an option |
| `POST /rooms/:code/disagreements/:id/options` | Propose another option (and vote for it) |
| `POST /rooms/:code/sim-votes` | Demo only: ask simulated teammates to vote |
| `POST /rooms/:code/finalize` | Host: write the brief |

## Run it locally

```bash
npm install
npx netlify login
npx netlify link                      # pick your Crossed Wires site
npx netlify database migrations apply # local migrations are not automatic
npm run netlify:dev                   # http://localhost:8888
```

No provider API key or database connection string is required. Netlify injects AI Gateway
credentials into Functions at runtime after the site has had at least one successful production
deploy. For local development, link this checkout to the site and use Netlify Dev; Gateway access
is available locally only after that first production deploy. `@netlify/database` supplies the
managed database connection in Netlify environments; apply migrations to the local development
database with the command above. `CROSSED_WIRES_MODEL` is optional if you want to select another
model available through Netlify AI Gateway. `npm run dev` alone runs only the front end (no API).

## Checks

```bash
npm test            # unit tests (parsers, blind-answer rule, routing, demo data)
npm run typecheck   # client and server
npm run build       # typecheck + production build
```

## Limits (to protect free-tier credits)

Per visitor: 12 room creations per hour. Per room: 8 people, 14 AI calls. Answers up to 2,000
characters, requests up to 1,500. Rooms expire after 7 days and are deleted on the next room creation.

## Deploy

Push to GitHub. Netlify builds, applies pending migrations, and deploys. The first successful
production deployment activates AI Gateway for the site. No Gemini or Anthropic API key and no
manually configured database connection are required; Netlify provides Gateway credentials and
the managed database connection to Functions at runtime. `CROSSED_WIRES_MODEL` may be set as an
optional runtime environment variable.

## Roadmap

1. Skeleton and first deploy (done)
2. Complete room experience (this step)
3. Edge cases found in testing
4. Mobile and accessibility polish
5. Loading, empty and error states
6. Usage limits review
7. Demo walkthrough polish
8. Final checks
