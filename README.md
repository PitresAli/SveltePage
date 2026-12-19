# SveltePage

Ali Pitres's portfolio: an interactive site where every page is its own Three.js / WebGL world. The main
project areas are ARGO, Contacts and NOID. It runs on Next.js (App Router), React and TypeScript; the
name is kept from its SvelteKit days. Addresses, page layouts and content files are the same as they
were on SvelteKit.

## Local development

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Production build, the way it is served:

```bash
pnpm build        # checks the editor's media references, then builds
pnpm start
```

`pnpm lint` and `pnpm typecheck` should both pass before you push. For WebGL or interaction changes,
also load the affected page, watch the browser console, and try it with touch and at phone width. A
successful build alone is not enough.

Node 22.18 or newer is required.

## Project map

| Area | Route | Code |
| --- | --- | --- |
| Home | `/` | `src/features/home/`. The eclipse and four highlights. Drag toward a corner on touch, return to the centre to cancel, or tap a name. |
| About | `/about` | `src/features/about/`. Sky panorama shader (`sky-scene.ts`) with the essay paged over it. Sky presets are in `presets.json`. |
| Projects | `/projects`, `/projects/<slug>` | `src/features/projects/`. Radial carousel of disc covers; `<slug>` is the generic page for projects without a hand-built one. |
| NOID | `/projects/noid` | `src/features/noid/`. Film, hero renders and the process navigator, whose glass cells are drawn on one shared canvas (`glass-stack.ts`). |
| ARGO | `/projects/argo` and `/challenges`, `/designs`, `/log` | `src/features/argo/`. One underwater world (`world/`) mounted by the layout and kept alive across the four pages. |
| Interface | `/projects/interface` | `src/features/interface/`. Image grid on one atlas canvas (`mosaic.ts`). |
| Gallery | `/pictures` | `src/features/pictures/`. Voronoi layout of organic glass lenses, all on one canvas. |
| Contacts | `/contact` | `src/features/contact/`. Earth globe with the contact words extruded onto it. |
| Content editor | `/admin` | `src/app/admin/`, `src/lib/server/cms/`. |

Shared pieces

| What | Where |
| --- | --- |
| PageChrome, ProjectCover, Lightbox, useHorizontalSwipe, navigation cover, scene grade | `src/components/` |
| Toolbox schema, settings store, site-wide settings (Type, Render, Grade) | `src/lib/toolbox/` |
| Device tiers, the one frame ticker, canvas sizing, `useScene` | `src/lib/render/` |
| Glass shaders, multi-pass renderer, blur | `src/lib/webgl/` |
| Content JSON and its typed loader | `src/lib/content/` |
| Images, video, fonts, models | `public/` (was `static/`) |

`AGENTS.md` has the rules that keep the pages consistent. Read it before adding a page or a control.

Use `PageChrome` for a standard destination with a back star and settings. Home and NOID
place the same controls within their own compositions. `ProjectCover` waits for the image
and opens it or its project photos in `Lightbox`. For a row of touch targets inside a scrolling
page, pair `useHorizontalSwipe` with `touch-action: pan-y`. The viewer handles its own pinch,
pan, double tap, wheel and keyboard input.

## The toolbox

The sliders icon in the top-right corner of every page opens that page's toolbox. Each page declares its
parameters once, in `src/features/<page>/settings.ts`:

```ts
export const homeSettings = createSettings("home", {
  eclipse: section("Eclipse", {
    size: slider("Size (px)", 400, 160, 720, 5, 300), // last value: phones and tablets
    cycle: toggle("New eclipse on each return", true),
  }),
});
```

The panel, the types used by the scene code, the stored values and the reset all come from that schema.
Add a control there and it appears in the panel; read it with `useSettings(homeSettings)` in a component
or `homeSettings.get()` in a frame loop.

- Values are remembered in the browser (`localStorage`, key `toolbox:<id>`), separately for desktop and
  for phones/tablets. The Desktop / Mobile switch at the top of the panel edits and previews the other set.
- **Copy** puts the current values on the clipboard as JSON and **Paste** applies them, which is how a
  look moves between browsers. To make a look the new default, copy it and put the numbers into the
  page's `settings.ts`. (This replaces the old "Save to repo" buttons and their API routes.)
- Every page also gets **Grade** (exposure, tone, channel balance, split tone, vignette, grain),
  **Type** (heading family, scale, tracking, weight) and **Render** (quality, pixel ratio, frame-rate
  cap, ambient motion, frame-rate readout).
- Search covers all sections. Choosing a section clears the search. Reset and Shuffle apply to the selected section.
- While a slider is being dragged the whole panel fades so the scene stays visible.

## Content admin

Open `http://localhost:3000/admin/` in Chromium to edit page content locally (it needs `CMS_PASSWORD`
in `.env.local`; without it the editor answers "unavailable"). To publish through GitHub, open `/admin/`
on the deployed site and use the GitHub backend configured for the `main` branch. The local and live
workflows, media limits and new-project steps are documented in
[`docs/superpowers/content-admin-usage.md`](docs/superpowers/content-admin-usage.md) and
[`docs/content-authoring/new-project-and-page-integration.md`](docs/content-authoring/new-project-and-page-integration.md).

The editor writes `src/lib/content/*.json` and uploads media under `public/`. Do not rename or reshape
those JSON files without updating `src/lib/server/cms/config.yml` to match.

## Deploying

On Vercel, set the project's Framework Preset to **Next.js**. Environment variables are listed in
`.env.example`; all are optional. Two were renamed in the move from SvelteKit, because Next.js only
exposes variables to the browser when they start with `NEXT_PUBLIC_`:

| SvelteKit | Next.js |
| --- | --- |
| `PUBLIC_R2_MEDIA_ORIGIN` | `NEXT_PUBLIC_R2_MEDIA_ORIGIN` |
| `PUBLIC_R2_BASELINE_ORIGIN` | `NEXT_PUBLIC_R2_BASELINE_ORIGIN` |

They are read at build time, so redeploy after changing one. `render.yaml` deploys the same app on Render.

## Useful conventions

- `<Lightbox>` (`src/components/lightbox.tsx`) is the shared image viewer used by Interface, NOID,
  Gallery and ARGO Challenges. Pass the images, the current index and a close callback; the wheel zooms,
  while arrows, thumbnails and swipes change image.
- Navigation between pages goes through one cover: fade to black, swap, hold until the new page reports
  its first frame, reveal. Use `<SiteLink>` and `usePageReady()`; moves inside ARGO skip the cover.
- For reactive SVG or data-URL WebGL textures, validate image dimensions, ignore stale loads, and
  rasterise to an RGBA canvas before upload.
- New ARGO hull export: `pnpm convert-model path/to/hull.stl public/models/argo-hull.glb`.
- New or replaced display font: `pnpm bake-fonts` regenerates the outlines the contact page extrudes.
- Prefer focused commits: stage the intended files explicitly and run `git diff --cached --check`
  before committing.

## Git workflow

Use **GitHub Flow** instead of long-lived per-page branches:

- **`main` is the single source of truth** and should stay deployable. Tiny solo copy or style tweaks can go straight to `main`; the CMS `/admin/` GitHub backend also commits to `main`. Always run `git pull` before starting local work.
- **Branch by task, not by page.** Use short-lived branches (hours to a few days) named after the change, such as `feat/lightbox-music`, `fix/mobile-header`, or `chore/a11y-audit`.
- **Delete branches immediately on merge** (GitHub auto-deletes merged head branches). To keep a historical snapshot or fallback point, create an annotated **tag** (for example, `archive/sveltekit-main`) instead of keeping old branches alive.
- **Use `git worktree` only temporarily** for PR reviews or parallel agent tasks, and remove the worktree once the branch is merged or archived.
- **Use branches + PRs** for multi-file features, risky refactors, collaborator reviews, or parallel AI agent work so diffs stay easy to review before landing on `main`.
