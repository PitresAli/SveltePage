# Working in this repo

A small, static Next.js portfolio. Keep it small.

- Portfolio content (project text, the essay, image lists, contact) lives in `src/content/*.ts`; pages
  read from it. Only short interface labels belong in components.
- Images go in `src/assets/` and are imported, never referenced by string path. Always write real `alt` text.
- Use the theme tokens (`bg-surface`, `text-ink`, `text-mute`, `border-line`, `text-accent`) instead of
  hard-coded colours, so a component works on all three surfaces (`site`, `noid`, `argo`).
- The display face (`.display`, Neue Metana) is very wide: lowercase, short words only.
- No placeholder or stock imagery. A project without real material is a `kind: "study"` entry in
  `src/content/projects.ts`, listed without a page.
- The home page is a scroll-driven 3D descent (`src/lib/journey/`, one file per layer; see the README).
  Text stays in real HTML in `src/app/page.tsx`; the canvas only draws the scene behind it.
- All WebGL here stops drawing in a hidden tab, eases scroll and pointer by time (not per frame), honours
  `prefers-reduced-motion`, caps the pixel ratio, and falls back to a still when WebGL is missing or the
  context is lost. `hull-scene.ts` (the ARGO inspector) also rests completely when nothing moves. Keep
  those guards when adding effects.
- Before finishing: `pnpm lint`, `pnpm typecheck`, `pnpm build`, and look at the page in a browser at
  desktop and phone width.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
