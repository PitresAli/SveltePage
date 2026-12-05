# Working in this repo

Ali Pitres's portfolio. Next.js (App Router), React, TypeScript, Tailwind v4, raw WebGL2 and a little
three.js. It is a port of the original SvelteKit site: same addresses, same page layouts, same content
files. Every page is its own world with its own toolbox of visual parameters.

## Layout of the code

| What | Where |
| --- | --- |
| Routes (thin: metadata plus one feature component) | `src/app/` |
| One folder per page: components, scene code, `settings.ts`, CSS | `src/features/<page>/` |
| Chrome shared by every page | `src/components/` |
| Content the editor writes (JSON) and its typed loader | `src/lib/content/` |
| Toolbox schema, settings store, site-wide settings | `src/lib/toolbox/` |
| Device tiers, the frame ticker, canvas sizing, `useScene` | `src/lib/render/` |
| Shared WebGL2 code (glass shaders, multi-pass renderer, blur) | `src/lib/webgl/` |
| Images, video, fonts, models (served from `/`) | `public/` |

## Rules that keep the pages consistent

**Chrome.** Use `<PageHeader title href>` for the back star and title, `<Toolbox>` for the gear and
panel, `<Lightbox>` for full-screen images, `<SiteLink>` or `useNavigation().navigate()` for links
between pages, and `usePageReady(ready)` to hold the navigation cover until the first frame is
drawable. Do not rebuild any of these inside a page. Position things from the CSS variables
`--common-navigation-top/width/height`; the gear occupies the top-right corner on every page.

**Visual parameters.** Each page declares its parameters once in `src/features/<page>/settings.ts`
with `createSettings(id, schema)` (see `src/lib/toolbox/schema.ts`) plus `createGrade(id)`, and passes
both to `<Toolbox>`. Wrap the scene in `<SceneGrade>`. Components read values with `useSettings()`;
frame loops call `settings.get()` each frame. No page-specific panels, no parameter that only lives in
code if it is something you would want to tune by eye. A control's last argument is its value on
phones and tablets.

**Rendering.** Subscribe to `ticker` (never call `requestAnimationFrame` for a loop). Size canvases
with `fitCanvas` or `useScene`, which apply the device's pixel-ratio budget. Pick shader paths from
`getDevice().quality`. Draw only while visible. Ambient motion uses `tick.elapsed` (which stops under
reduced motion or when the toolbox's "Ambient motion" is off); interaction easing uses `tick.delta`.
Handle `webglcontextlost`, and always have a still to show when WebGL is unavailable. Dispose every GL
resource on unmount.

**Responsive.** Every page must be usable from 320 px wide phones to wide desktops, in portrait and
landscape, with touch as well as a mouse. Hover-only interactions need a tap equivalent. Use `svh`
units for full-height layouts and `env(safe-area-inset-*)` at the edges.

**Content.** Text and image lists live in `src/lib/content/*.json` (the `/admin` editor writes those
files, so do not rename or reshape them). Pages import from `@/lib/content`.

**TypeScript.** Strict, no `any`, no casts to silence the compiler. Let types flow from the schema and
the JSON. Keep comments short, current and about why.

Before finishing: `pnpm lint`, `pnpm typecheck`, `pnpm build`, and look at the page in a browser at
phone, tablet and desktop width.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
