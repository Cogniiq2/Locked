# Locked

A discipline record. You set daily standards, lock each with evidence (your word, a photograph, a timed
session, a training log), and one witness countersigns. The app keeps one count: days unbroken.

Design system: [DESIGN.md](DESIGN.md).

## Run

```bash
npm install
npm run dev
```

Without configuration the record is kept on the device (localStorage, images in IndexedDB). Sign-in and
witnesses then say plainly that they need a server.

## Connect a server

1. Create a Supabase project and apply `supabase/migrations/0001_init.sql`.
2. Enable email one-time codes in Auth.
3. Copy `.env.example` to `.env.local` and fill in both values.

The Supabase adapter (`src/data/supabaseRepo.ts`) has not yet been run against a live project.

## Development fixtures

In `npm run dev` only: `/?seed=rich`, `held`, `broken`, `fresh`, `long`, `solo`, `none`.

## Visual QA

```bash
npm run dev -- --port 5199 --strictPort
node design/qa/shoot.cjs
node design/qa/flow.cjs
```
