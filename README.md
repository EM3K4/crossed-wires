# Crossed Wires

Find out where your team disagrees before the work starts.

A team member describes a goal. The app writes scoping questions. Everyone answers
privately, then Crossed Wires compares the answers, shows every disagreement, and helps
the team agree on one work brief.

> Status: **Step 1 of 8 - project skeleton.** The app shell, build, and first Netlify
> Function are in place. Rooms, questions, and the brief arrive in later steps.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Vite + React + TypeScript | Fast, simple single-page app |
| Styling | Tailwind CSS v4 | Utility classes, no config file needed |
| API | Netlify Functions (TypeScript) | Serverless, free-tier friendly |
| Database | Netlify Database (Postgres) | Rooms, answers, disagreements, briefs |
| AI | Netlify AI Gateway | Question generation, disagreement analysis, brief writing |
| Hosting | Netlify | Builds and deploys from GitHub |

No paid services, no accounts system, no websockets (the app polls).

## How the pieces fit

```
Browser (React)  --->  /api/*  --->  Netlify Functions  --->  Netlify Database
                                            |
                                            +--->  Netlify AI Gateway  --->  model
```

- The browser never talks to the database or the AI directly.
- Functions enforce the rules, including that nobody can see other people's answers
  until the room is revealed.
- `netlify.toml` maps `/api/health` to `netlify/functions/health.ts`.

## Project structure

```
src/                     React app
  components/            Small UI pieces
netlify/functions/       API endpoints (one file per endpoint)
netlify.toml             Netlify build + routing settings
```

## Run it locally

You need Node 20 or newer (this repo pins 22 in `.nvmrc`).

```bash
npm install
npm run dev            # front end only, at http://localhost:5173
npm run netlify:dev    # front end + Netlify Functions, at http://localhost:8888
```

`npm run netlify:dev` needs you to be logged in and linked to your Netlify site:

```bash
npx netlify login
npx netlify link
```

In GitHub Codespaces, open the forwarded port 8888 from the Ports tab.

## Check the build

```bash
npm run build
```

This type-checks the code and creates the production files in `dist/`.

## Deploy

1. Push this repo to GitHub.
2. In Netlify: Add new project, Import an existing project, choose GitHub, pick this repo.
3. Netlify reads `netlify.toml`, so the defaults are right. Click Deploy.

Every push to `main` redeploys automatically.

**Netlify AI Gateway only works after the site has had at least one production deploy.**
Deploy the skeleton first, before building features that call AI.

## Roadmap

1. Skeleton, first production deploy (this step)
2. Database migrations and room creation with AI-written questions
3. Joining a room and answering privately
4. Reveal and AI disagreement detection
5. Voting and the final work brief
6. Solo demo mode with clearly labelled simulated teammates
7. Polish: responsive, accessible, loading and error states
8. Hardening: usage limits and final checks
