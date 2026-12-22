# AGENTS.md: WKND Next

Instructions for coding agents (Claude Code, GitHub Copilot, Antigravity, Cursor, Codex). WKND Next is the
headless Next.js app used to test SC Studio and Universal Editor: WKND Adventures content, read from AEM
Content Fragments (`CONTENT_SOURCE=cf`) or from structured content records on an Edge Delivery site
(`CONTENT_SOURCE=sc`, the Vercel deploy at `https://wknd-next-sc.vercel.app/`).

- **Start with** [README.md](README.md) (what the demo shows, content model, env vars, setup) and
  [PLAYBOOK.md](PLAYBOOK.md) (standing up a headless app for a customer).
- **Where things stand:** [SC Studio's docs/pickup.md](https://github.com/AEMXSC/sc-studio/blob/main/docs/pickup.md).
  SC Studio is the editor this app is the test case for; its
  [AGENTS.md](https://github.com/AEMXSC/sc-studio/blob/main/AGENTS.md) says how an app is marked up for it.

## How the app is organised

- `src/lib/sc-delivery.ts` reads records (sc mode); `sc-map.ts` maps them to what the components render;
  `sc-image.ts` reads an image field (the shared Image `{ src, alt }`, a plain URL, or `./media_…` resolved
  against the site's origin on the tier); `studio-drafts.ts` and `StudioDrafts.tsx` show SC Studio's live drafts;
  `live-preview.ts` and `LivePreview.tsx` connect the structured content editor's Live Preview (da-nx preview kit).
- `cf-delivery.ts` and `aem-client.ts` are the Content Fragment path. `aem-config.ts` is the only place that
  reads environment configuration.
- Components mark what an author can edit with `data-content-path`, `data-aue-prop`, `data-aue-type`
  (`text`, `richtext`, `media`) and `data-aue-label`. `bridgeProps()` in `studio-drafts.ts` maps the
  CF-named markers to record fields.
- The landing page (`/landing/<slug>`, `LandingCanvas.tsx`) shows drafts and selects a section on click.
  It has no page-builder tools: sections are added, moved and removed in Studio's form.
- Models and seed records for the site are in `docs/sc-setup/`; `scripts/seed-sc.mjs` seeds them.

## Checks

`npm run lint && npm run typecheck && npm test` before every commit (`node --test`; Node strips the
TypeScript types). The structured content API is an experimental worker: keep it isolated in
`sc-delivery.ts`, and **never POST to `query.json`** outside the seed script (it rebuilds the index).

## Rules

- Never print, log or commit tokens or `.env*` files. Config lives in `.env.local`, read only by `aem-config.ts`.
- Demo safety: don't change records or models on `aemxsc/wknd-adventures` without the owner's say-so, and
  dry run first. The deployed app follows `main`.
- Surgical changes: touch only what the task needs and match the surrounding style. Branch off `main`,
  conventional commits, a PR per change. Commit and push only when the owner asks.
