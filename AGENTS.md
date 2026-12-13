# Working in this repo

Ali Pitres's portfolio. Next.js (App Router), React, TypeScript, Tailwind v4, raw WebGL2 and a little
three.js. It is a port of the original SvelteKit site: same addresses, same page layouts, same content
files. Every page is its own world with its own toolbox of visual parameters.

## Art direction

Ground every element in a physical surface or a source of light. Decide what
carries the image, what reflects or obscures it, and how it settles when moved.
Keep the material visible through the effect. For example, let a disc turn beneath
a projection, let water distort a beam, and let distant lettering dissolve into fog.
Use the same scene lighting and motion wherever two elements share a space.
Treat each route as a place. Let artwork, light and movement convey hierarchy.
Start with no visible controls. Add only what helps someone find or perform an action.
Prefer direct taps, generous invisible hit areas, short text, soft falloff and real materials.
Avoid panels, badges, hard rectangles and decorative icons. Test touch without hover.
Keep visual parameters in the toolbox, including new effects and reduced motion fallbacks.
Track the current pass in PORTFOLIO-TASKS.md.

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

## Destination template

Start each destination with PageChrome and pass its short lowercase title alongside
the back destination. This includes nested pages. Reserve room below the shared
star and title. Keep feature styles scoped to their own controls so dialogs retain
their own geometry. Use natural, concise spoken language. For example, label a
journal entry "third log". Let a glass edge catch light on hover without enlarging
the photograph. Animate the trajectory and inertia of a real object.

## Adding a project or a page

1. Start in src/lib/content/projects.json. Set a unique slug, visibility and pageKind.
   The first image is the disc projection. Generic projects use the dynamic slug route.
2. For a custom page register PAGE_KINDS and dedicatedRoutes in src/lib/content/index.ts.
   Add a thin route in src/app/projects and put UI, settings and styles in one feature.
3. Pair new editable content with typed defaults and assetPath in the content loader.
   Update src/lib/server/cms/config.yml with the page kind, fields, preview path and media
   folder. Test missing images and empty lists. Keep animation controls in settings.ts.
4. Use PageChrome, SceneGrade, Lightbox and useHorizontalSwipe from src/components.
   For organic boundaries use lensDistance in src/lib/render/voronoi.ts. The gallery
   samples it for hit testing and the ARGO log samples it for a CSS clipping path.
   Keep route-specific rendering private. The shared ticker owns frame updates.
5. Check direct URLs, back navigation, touch, keyboard, reduced motion and zoom.
   Run pnpm lint, pnpm typecheck and pnpm build before delivery.

## Rules that keep the pages consistent

**Chrome.** Use `<PageHeader title href>` for the back star and title, `<Toolbox>` for the dot and
panel, `<Lightbox>` for full-screen images, `<SiteLink>` or `useNavigation().navigate()` for links
between pages, and `usePageReady(ready)` to hold the navigation cover until the first frame is
drawable. Do not rebuild any of these inside a page. Position things from the CSS variables
`--common-navigation-top/width/height`; the dot occupies the top-right corner on every page.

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
