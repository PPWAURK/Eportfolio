# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

> The line above is not decoration: **Next.js 16 in this repo has breaking changes vs. training data.** Read the relevant guide in `node_modules/next/dist/docs/` before writing App Router / API-route / config code.

## Commands

Package manager is **pnpm** (see `pnpm-workspace.yaml` / `Dockerfile`); the `npm run` aliases also work.

```bash
pnpm dev      # dev server at http://localhost:3000
pnpm build    # production build (output: "standalone")
pnpm start    # serve the built app
pnpm lint     # eslint (flat config in eslint.config.mjs, extends next core-web-vitals + TS)
```

There is **no test suite** and no test runner configured.

`better-sqlite3` and `sharp` are native modules — `pnpm-workspace.yaml` allowlists their build scripts, and the Dockerfile installs `python3 make g++` to compile them.

## Architecture

A trilingual (中文 / English / Français) personal portfolio for a full-stack developer & landscape photographer. Next.js 16 App Router, React 19, TypeScript. Self-hosted via Docker + nginx, **not** Vercel.

### Content lives in data files, not in pages
The site is content-driven. Editing the portfolio means editing these, not the JSX:
- `src/data/projects.ts` — the `projects: Project[]` array. Drives `/projects` and each `/projects/[slug]` detail page. Slugs here **must** be kept in sync with the hardcoded URL list in `src/app/sitemap.ts`.
- `src/data/photos.ts` — the `photos: Photo[]` array (~68 entries). Drives `/photos`, grouped by the `loc` location key. `src` paths point into `public/photos/<location>/`.
- `src/data/types.ts` — the `Project` and `Photo` shapes. Note `Project.desc` is a `[中文, English, Français]` tuple and several booleans (`link`, `repo`, `isPlaceholder`) toggle UI affordances.

`src/components/ProjectCard.tsx` is currently a stub (`return null`) — ignore it; project rendering happens inside the route pages.

### Routes
App Router pages under `src/app/`: `/` (home), `/projects` + `/projects/[slug]`, `/photos`, `/about`, `/cv`, `/contact`. Most sections pair a `page.tsx` with a `layout.tsx` (for per-section metadata) and a co-located `page.module.css`. `robots.ts` and `sitemap.ts` generate SEO files.

### Client-side motion layer
The visual identity is animation-heavy. These are all `'use client'` components mounted globally in `src/app/layout.tsx`:
- `Preloader` — one-time boot counter, gated by `sessionStorage['pf.booted']`.
- `WipeTransition` — route-change wipe overlay with bilingual labels (its own `LABELS` map, kept parallel to `Nav`'s links).
- `Nav`, `Footer`, plus effect components `ScrambleText`/`useScramble` (glyph-shuffle text), `MagneticWrapper`/`useMagnetic` (cursor magnetism), `Marquee`, `Lightbox`, `PhotoGrid`.

Global CSS and font variables (`--font-bricolage`, `--font-noto-sans-sc`, `--font-space-grotesk`, `--font-space-mono`) are set in `src/styles/globals.css` + layout; everything else is CSS Modules.

### Contact form (the only backend)
`ContactForm.tsx` → `POST /api/contact` (`src/app/api/contact/route.ts`). The route:
1. In-memory per-IP rate limiting (3 req / 60s, keyed off `x-forwarded-for`) — resets on process restart; nginx also rate-limits `/api/contact`.
2. Validates name/email/message.
3. Persists to SQLite via `src/lib/db.ts` (`better-sqlite3`, file at `data/contacts.db`, table auto-created on first write).
4. Sends notification email via `src/lib/email.ts` using the **Brevo HTTP API** (`nodemailer` is a dependency but the active path is Brevo). Email failures are logged, not fatal. Missing `BREVO_API_KEY`/`CONTACT_TO` → the send is skipped with a warning, request still succeeds.

Env vars (`.env.local` locally, passed through `docker-compose.yml`): `BREVO_API_KEY`, `CONTACT_TO`.

### Images
`next.config.ts` sets `images.unoptimized: true` — the Next image optimizer is off, so use plain paths/`<img>`-style loading; don't rely on on-the-fly optimization. Photos are served as static files from `public/photos/`. `public/videos/` is gitignored and pushed to the server directly.

## Deployment

Self-hosted behind nginx with Let's Encrypt TLS. `Dockerfile` produces a standalone Node image (`node server.js`); `docker-compose.yml` runs three services: `app`, `nginx`, `certbot` (auto-renew loop).

`./deploy.sh` orchestrates first-time SSL setup: brings up the HTTP stack, runs certbot webroot challenge, copies certs into `data/ssl/`, then swaps `nginx/portfolio.conf` from the HTTP config to `nginx/portfolio.ssl.conf`. The domain/email are hardcoded in `deploy.sh` and the nginx confs (`shihongwang.fr.eu.org`). nginx confs use a runtime `resolver 127.0.0.11` + `set $backend` indirection so the container starts even when the `app` service DNS isn't up yet.
