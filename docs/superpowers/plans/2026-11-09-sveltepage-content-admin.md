# SveltePage Content Admin Implementation Plan

> **Historical record.** Written for the original SvelteKit site and kept as it was. Since the move
> to Next.js: `static/` is `public/`, routes live under `src/app/`, shared components under
> `src/components/` and `src/features/`, and the editor is served by
> `src/app/admin/[[...path]]/route.ts` from `src/lib/server/cms/`. Current instructions are in
> `docs/superpowers/content-admin-usage.md` and `docs/content-authoring/`.

> **For agentic workers:** Implement tasks sequentially and inspect the existing diff before each change. Preserve unrelated user edits. Do not stage or commit unrelated files.

**Goal:** Add a simple site-wide SveltePage admin using Sveltia CMS, tailored editors for each current route, local editing, direct GitHub publishing to the live branch, and a repeatable path for CMS-ready future pages and interactions.

**Architecture:** Serve Sveltia CMS from a static `/admin/index.html` and configure its GitHub backend and page-specific JSON collections in `static/admin/config.yml`. The Asset Library indexes `static/` globally, while collection folders point to existing page media directories where possible and preserve their public URLs; project video fields use `static/videos/`. ARGO entries reuse Gallery-owned images, with separate upload folders for new ARGO-specific media. Move editable copy and supported repeated items into JSON data under `src/lib/content/`; keep the Svelte pages, renderers, and interactions in application code and adapt them to the data files. Local CMS mode edits the selected project folder; hosted mode saves to the configured GitHub branch and triggers a connected deployment.

**Tech Stack:** Existing SvelteKit 2, Svelte 5, Vite, JSON data, static files, Sveltia CMS, GitHub repository backend.

**Spec:** `docs/superpowers/specs/2026-11-09-sveltepage-content-admin-design.md`

## Global Constraints

- Keep the admin visually plain and fast; prioritize clear page navigation, obvious Add/Edit/Delete/Reorder actions, previews, and one save/publish action over analytics or dashboard decoration.
- Each editor must match its page's existing content; do not add an arbitrary page builder.
- A genuinely new page structure or interaction requires a developer-defined renderer, content fields, and matching editor; new page work is not complete until its CMS entry can be edited and previewed.
- Save locally against the local project folder; local edits remain unpublished until pushed.
- Save live content/media to the configured GitHub live/default branch; the normal deployment publishes the public site.
- Preserve existing copy, ordering, routes/slugs, media URLs, and behavior while migrating data.
- Keep GitHub credentials out of source/config files. Use only the repo owner's GitHub account and repository permissions for live editing.
- Warn for media uploads above 50 MiB; block files at 100 MiB or larger. Do not use Git LFS with the initial GitHub backend.
- Preserve unrelated in-progress repository changes. Do not stage, reset, clean, or commit broadly.

## Review Focus

- Missing or empty optional fields during migration should fall back to current site defaults without breaking a route. (Manual check: load each migrated route with optional values omitted.)
- Invalid media types should be rejected by the CMS; oversized repository uploads should fail clearly under GitHub's native limit. (Manual check: review configured media field constraints, use the CMS test backend for unsupported types, and verify the admin help explains GitHub's 50 MiB recommendation / 100 MiB hard limit.)
- Upload paths must resolve from the deployed site and remain stable after rename/delete. (Manual check: upload, preview on local site, save, and reload.)
- Anonymous visitors must not be able to write; no GitHub token may appear in source or published output. (Manual check: open `/admin/` signed out and inspect built static files for secrets.)
- Local CMS edits must affect only the chosen checkout and preview locally before push. (Manual check: edit JSON and media in local mode, reload the site, inspect `git status`, and confirm live site has not changed.)

---

### Task 1: Add the CMS shell and page-specific content models

**Files:**
- Create: `static/admin/index.html`
- Create: `static/admin/config.yml`
- Create: `src/lib/content/home.json`
- Create: `src/lib/content/about.json`
- Create: `src/lib/content/projects.json`
- Create: `src/lib/content/gallery.json`
- Create: `src/lib/content/contact.json`
- Create: `src/lib/content/experimental-projects.json`
- Create: `src/lib/content/noid.json`
- Create: `src/lib/content/argo.json`
- Create: `src/lib/content/argo-challenges.json`
- Create: `src/lib/content/argo-designs.json`
- Create: `src/lib/content/argo-log.json`
- Create: `src/lib/content/interface.json`
- Modify: `svelte.config.js` only if required for GitHub API access in the existing CSP.
- Modify: `.gitignore` only if required to exclude CMS-local state or build artifacts.

**Interfaces:**
- Sveltia's file collections map each page/area to its JSON singleton. `config.yml` is the shared source of field labels, validation, media destination, and supported page-specific lists.
- Include all current page routes in the CMS navigation. Use fields only for content already rendered by the existing Svelte UI.

- [x] Create `static/admin/index.html` as the static Sveltia entry point with `noindex` metadata and the documented CMS script.
- [x] Create `static/admin/config.yml` with the GitHub backend for `PitresAli/SveltePage`, the current default branch (`main`), a global `static/` asset catalogue, page media folders mapped to existing Home/Projects/Gallery/NOID/Interface directories, project video fields mapped to `static/videos/`, and named collections/singletons for the files above. Keep ARGO-shared Gallery media canonical rather than duplicating files; use dedicated ARGO upload paths for new page-specific assets. Model existing gallery, projects, NOID cells, ARGO challenges/logs/design decisions, and Interface content as fields/repeatable lists with reorder actions.
- [x] Configure supported image/video fields and add concise help text explaining GitHub's 50 MiB recommendation / 100 MiB hard limit and the fact that repository history grows with uploads. Rely on Sveltia/GitHub native size validation; do not build a custom upload layer unless the native error is unclear. Do not add a credential to configuration.
- [x] Add a focused preview for image/video selection using Sveltia built-ins; do not add a new preview framework.
- [ ] Verify the CMS shell is served at `/admin/index.html` in `npm run dev`, that the CMS config parses, and that local repository mode can open this checkout in Chromium. Do not make a live repository write during this task.

### Task 2: Migrate shared pages, projects, and gallery to CMS data

**Files:**
- Modify: `src/lib/projects.js`
- Modify: `src/routes/+page.svelte`
- Modify: `src/routes/about/+page.svelte`
- Modify: `src/routes/projects/+page.svelte`
- Modify: `src/routes/pictures/+page.svelte`
- Create: `src/lib/content/index.js` for stable imports and fallback helpers.

**Interfaces:**
- `content/index.js` exports the imported JSON singleton records and the projects collection for the page components. Keep content imports typed/shape-checked through small normalization helpers that preserve present defaults.
- Existing project and gallery renderers keep their current component APIs; only their content inputs change.

- [x] Record the existing content values in the JSON files without changing copy, order, URLs, or asset references.
- [x] Add `src/lib/content/index.js` exports and fallback handling for optional fields and old/incomplete records.
- [x] Replace hard-coded page-copy and project/gallery metadata reads in the listed routes with the corresponding content exports; do not change layout or interactions.
- [ ] Run `npm run build` and manually open Home, About, Projects, and Pictures to confirm matching content and media still render.

### Task 3: Migrate NOID, ARGO, and Interface structures

**Files:**
- Modify: `src/routes/projects/noid/+page.svelte`
- Modify: `src/routes/projects/argo/+layout.svelte`
- Modify: `src/routes/projects/argo/+page.svelte`
- Modify: `src/routes/projects/argo/challenges/+page.svelte`
- Modify: `src/routes/projects/argo/log/+page.svelte`
- Modify: `src/routes/projects/argo/designs/+page.svelte`
- Modify: `src/routes/projects/interface/+page.svelte`
- Modify: `src/lib/argoContent.svelte.js`
- Modify: `src/lib/changelogEntries.svelte.js`
- Modify: `src/lib/components/NoidProcessNavigator.svelte`
- Modify: `src/lib/components/ArgoChallenges.svelte`
- Modify: `src/lib/components/ArgoVehicle.svelte`
- Modify: `src/lib/argo/argoSeaBedChallenges.js`
- Modify: `src/lib/argo/argoVoronoiLayout.js`
- Modify: `src/lib/components/ArgoWorldToolbox.svelte`
- Create: `src/lib/content/argo-challenges.json`, `src/lib/content/argo-designs.json`, and `src/lib/content/argo-log.json`.

**Interfaces:**
- All complex page JSON is exported from `src/lib/content/index.js`, with page-specific normalizers for the fields required by the existing renderers.
- Keep NOID cell and Interface interaction schemas limited to currently supported component properties; keep ARGO challenge/log/design records in their corresponding lists.

- [x] Copy the current NOID cells, ARGO challenge/log/design data, and Interface text/media into the respective JSON content files without changing current output. The JSON arrays are used for ARGO so the CMS can add, remove, and reorder entries.
- [x] Extend the existing ARGO underwater cell renderer from its current 6–8 layout range to support up to 16 challenge cells; keep the existing 6–8 arrangements and use a balanced grid for larger sets.
- [x] Update only the content lookup portions of the page components and related data modules to use CMS content exports.
- [x] Confirm add/edit/reorder/remove operations are represented by each collection's schema and that unset optional data leaves the existing renderer stable.
- [ ] Run `npm run build` and manually open NOID, ARGO landing/challenges/log/designs, and Interface; compare the page content and interactions with the pre-migration behavior.

### Task 4: Migrate Contact and remaining current route copy

**Files:**
- Modify: `src/routes/contact/+page.svelte`
- Modify: `src/routes/experimental-projects/+page.svelte`
- Modify: any current top-level route or `src/lib` data module discovered to hold editable page copy, limited to that content.

**Interfaces:**
- Contact content JSON supplies only copy/media fields; form submission stays on its current implementation.
- Experimental-project content JSON supplies records to the existing page renderer.

- [x] Move existing Contact and Experimental Projects copy/records into their page-specific CMS files.
- [x] Keep form handling and experimental UI behavior unchanged.
- [ ] Run `npm run build` and manually inspect both routes.

### Task 5: Align media publishing, CSP, and production access

**Files:**
- Modify: `svelte.config.js` for CMS-only CSP allowances if required.
- Modify: `static/admin/config.yml` for production backend configuration.
- Create/modify: deployment configuration only after identifying the active host and its current auto-deploy target.
- Create: `docs/superpowers/content-admin-usage.md` with local and live editing steps.

**Interfaces:**
- Hosted CMS uses the documented Sveltia GitHub simple workflow and owner-only personal-token sign-in; token is entered at runtime and stays in browser storage, never in project files.
- Local mode uses Sveltia's local repository workflow in Chromium. No online draft database or writable production filesystem is introduced.

- [ ] Confirm the active production host and its GitHub connection before claiming that a CMS commit deploys live. The repo default branch is `main`; keep the hosted editor on that branch, and document that the current deployment target still needs verification.
- [ ] Allow only the required CMS/GitHub endpoints in the relevant Content Security Policy directives without weakening unrelated protections.
- [ ] Upload image/video assets to a stable repository path and confirm content records and media commit together; remove/retire the existing one-off Interface image upload flow only after the new path handles its full use case.
- [x] Document the local edit/preview flow and the live sign-in/publish/deploy flow, including token sign-out and large-media limits.
- [ ] Run `npm run build`; manually verify local save/preview, signed-out access, and the GitHub publishing flow on a non-live test branch or deployment before enabling saves to the live branch.

### Task 6: Add the future page and content-feature integration playbook

**Files:**
- Create: `docs/content-authoring/new-project-and-page-integration.md`
- Create: `docs/content-authoring/new-content-interaction-checklist.md`
- Create: `src/lib/content/project-template.json`
- Modify: `static/admin/config.yml` only if the CMS's Projects collection needs a `pageKind` / `template` selector and shared project fields.

**Interfaces:**
- Project records share listing/detail fields (`title`, `slug`, `description`, `year`, `cover`, `visible`, `order`) and select an existing page kind where applicable. The current generic `/projects/[projectpage]` route handles standard detail pages; NOID, ARGO, and Interface have dedicated renderers/routes.
- Project-specific content lives at `src/lib/content/projects/<slug>.json`; its Svelte route or existing renderer reads a typed object with safe defaults.
- CMS schemas enumerate supported content fields and modes; user content cannot provide executable code or arbitrary component names.

- [x] Define the starter JSON shape and matching CMS fields for a standard new project, including slug, shared project-list/detail metadata, generic page kind, page media, and ordering/visibility.
- [x] Document the steps to add a standard project: create a CMS project record with the generic page kind, provide metadata/media, and verify `/projects/<slug>` using the existing `[projectpage]` renderer; no new route should be needed.
- [x] Document the steps to reuse a custom page kind such as NOID, ARGO, or Interface: create/edit the project record, add slug-keyed page content and media, connect the existing dedicated renderer, and verify local preview and live publish.
- [x] Document the steps for a new page kind or new content interaction: specify content identity/fields/allowed values/defaults; implement or extend the Svelte renderer; add matching CMS fields and labels; add starter/migration data; check missing optional values; manually verify local preview and repository publish.
- [x] Add a required feature-PR checklist that pairs frontend content interactions with their CMS editor and acceptance checks. Include one example of a bounded interaction setting (e.g. text/image/enabled/allowed mode in CMS while click/animation logic remains in code).
- [x] Review the playbook against the current Projects, NOID, ARGO, Interface, and Gallery entries. Confirm it distinguishes adding an item to an existing supported collection (no code change) from introducing a new renderer/schema (developer work required).

## Plan self-review

- **Spec coverage:** Tasks 1–5 cover CMS, page schemas, current route migration, local and live workflows, media handling, authentication, and documentation; Task 6 covers the future page/interaction integration contract.
- **Implementation boundaries:** Sveltia owns the admin interaction; Svelte route components keep ownership of layout and behavior; JSON data is the bridge.
- **Review focus:** Each of the five specified conditions has a manual verification step in its owning task.
- **User data safety:** Source files are read before edits; current copy/assets are preserved; no destructive cleanup or broad staging is allowed.
- **Open integration check:** The checkout has adapter-auto and deployment artifacts/configuration for more than one host. Task 5 requires confirming the current live host before enabling publishing.

## Implementation status

Implemented the page-specific collections and content adapters, migrated the current page copy and repeatable content, connected the future project/page integration playbook, and added the `/admin/` route. `npm run build`, YAML/JSON parsing, and HTTP route smoke checks passed. No automated tests were added or run per the developer instruction.

Pending environment verification: the embedded Chromium session loaded Sveltia but stalled when granting local repository access, so the local folder-write flow is documented but not confirmed end to end. The production host and its GitHub deployment connection remain unidentified; no live GitHub write or deployment was made. The manual visual content review is also outstanding.
