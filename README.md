# SveltePage

An interactive SvelteKit portfolio/site with custom Three.js and WebGL experiences. The main project areas are ARGO, Contacts, and NOID.

## For Codex agents

- This is the Git checkout: `C:\Users\alipi\Desktop\SveltePage\sveltepage`. `Pitres` is only a parent workspace, not this repository.
- Start every task with `git status --short` and preserve unrelated changes. Do not reset, clean, or stage all files blindly.
- Read the relevant route and its settings/state files before changing visual behavior. Many features are coupled across a route, toolbox, settings store, and shader/renderer.
- Validate visual/WebGL changes in a browser as well as with `npm run build`. A successful build alone is not sufficient.
- There is no `npm run check` script. Use `npm run build`, then test the affected route and browser console.

## Project map

| Area | Main route | Key implementation notes |
| --- | --- | --- |
| ARGO | `src/routes/projects/argo/+page.svelte` | Uses the established `LiquidGlass.svelte` WebGL renderer. World settings live in `src/lib/argo/world.default.json` and `src/lib/argo/worldSettings.svelte.js`; the toolbox exposes live controls. Preserve the real shader/texture pipeline rather than replacing it with CSS approximations. |
| Contacts | `src/routes/contact/+page.svelte` | Animated globe and settings panel. The page-wide LiquidGlass overlay was intentionally removed; retain texture-only distortion on the Earth. Shared settings use `src/routes/api/contact-settings/+server.ts` (`GET`/`PUT`) and `src/lib/contactSettings.svelte.js`. |
| NOID | project-page NOID route/components | `CylinderGlassStack.svelte` deliberately uses one shared canvas rather than one WebGL canvas per cell. Its persisted controls are in `src/lib/noidNavigatorSettings.svelte.js`. |
| Interface | `src/routes/projects/interface/+page.svelte` | `SoftImageGrid.svelte` uses one atlas canvas via `MosaicGlassRenderer.js` for neighboring-image seam blends and rounded hover bevels. Its surface controls and image list persist with the page toolbox. |
| Navigation | `src/routes/+layout.svelte` | Owns the shared navigation fade/black-hold/fade sequence. `PageNavigationLoader.svelte` is the loader; `PageHeader.svelte` owns shared child-page chrome. |

## Local development

```powershell
npm install
npm run dev
```

The normal local address is `http://127.0.0.1:5173`.

## Content admin

Open `http://127.0.0.1:5173/admin/` in Chromium to edit page-specific content
locally. To publish through GitHub, open `/admin/` on the deployed site and use
the GitHub backend configured for the `main` branch. The local and live
workflows, media limits, and new-project integration steps are documented in
[`docs/superpowers/content-admin-usage.md`](docs/superpowers/content-admin-usage.md)
and [`docs/content-authoring/new-project-and-page-integration.md`](docs/content-authoring/new-project-and-page-integration.md).

Build before handing off work:

```powershell
npm run build
```

For WebGL or interaction changes, also directly load the affected page, inspect the browser console, and exercise pointer/touch behavior where relevant.

## Useful conventions

- Keep direct-manipulation controls tactile: when a settings slider is active, the complete toolbox fades and restores on release or cancellation, including touch.
- Treat `Save settings` (shared saved record) and `Save to repo` (source defaults) as distinct Contacts actions.
- For reactive SVG/data-URL WebGL textures, validate image dimensions, ignore stale loads, and rasterize to an RGBA canvas before upload.
- `CommonLightbox.svelte` is the shared image viewer used by Interface, NOID, Pictures, and ARGO Challenges. Pass image metadata, a bound index, and a close callback; wheel input zooms, while arrows, thumbnails, and touch swipes change images.
- Prefer focused commits: stage the intended files explicitly and run `git diff --cached --check` before committing.

## Git workflow

Use **GitHub Flow** instead of long-lived per-page branches:

- **`main` is the single source of truth** and should stay deployable. Tiny solo copy or style tweaks can go straight to `main`; the CMS `/admin/` GitHub backend also commits to `main`. Always run `git pull` before starting local work.
- **Branch by task, not by page.** Use short-lived branches (hours to a few days) named after the change, such as `feat/lightbox-music`, `fix/mobile-header`, or `chore/a11y-audit`.
- **Delete branches immediately on merge** (GitHub auto-deletes merged head branches). To keep a historical snapshot or fallback point, create an annotated **tag** (for example, `archive/sveltekit-main`) instead of keeping old branches alive.
- **Use `git worktree` only temporarily** for PR reviews or parallel agent tasks, and remove the worktree once the branch is merged or archived.
- **Use branches + PRs** for multi-file features, risky refactors, collaborator reviews, or parallel AI agent work so diffs stay easy to review before landing on `main`.
