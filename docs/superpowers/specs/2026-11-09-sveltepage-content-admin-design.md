# SveltePage content admin design

> **Historical record.** Written for the original SvelteKit site and kept as it was. Since the move
> to Next.js: `static/` is `public/`, routes live under `src/app/`, shared components under
> `src/components/` and `src/features/`, and the editor is served by
> `src/app/admin/[[...path]]/route.ts` from `src/lib/server/cms/`. Current instructions are in
> `docs/superpowers/content-admin-usage.md` and `docs/content-authoring/`.

**Status:** Approved for implementation; Native implementation is underway.

## Intent

Give the site owner a simple, private admin at `/admin/` for editing SveltePage content and media without editing Svelte source files. Each page should have an editor shaped for its own content. The site is a distinctive SvelteKit portfolio with custom gallery, project, NOID, ARGO, Interface, and About experiences; this is not a generic page-building project.

## Goals

- Edit copy, titles, descriptions, links, captions, and media used by existing pages.
- Add, edit, remove, and reorder repeatable page items where the existing page supports them: gallery entries, projects, NOID cells, ARGO challenges/log entries/design decisions, and Interface items/interactions.
- Give each page or content type a clear, purpose-built editor with fields that match what the page renders. New page types can receive their own content model and editor as the site grows.
- Upload and select images and videos, with useful previews and a clear validation error for unsupported or oversized files.
- Save changes locally for development and preview, or publish them to the GitHub repository so the normal deployment publishes the live site.
- Preserve the site's existing Svelte components, visual behavior, and page-specific rendering while moving editable content into data files.
- Make saving state, validation failures, and publish/deployment errors visible and recoverable.

## Non-goals

- Arbitrary drag-and-drop page layout or user-authored Svelte/HTML/CSS/JavaScript.
- Replacing custom visual experiences or exposing every shader, animation, or engineering control as CMS content.
- Multiple editor roles, a public registration system, ecommerce, localization, or scheduled publishing in the first version.
- A custom-built CMS dashboard if a suitable existing CMS can provide the required editing experience.

## Constraints and current state

- The project is a SvelteKit/Svelte 5 application in `C:\Users\alipi\Desktop\SveltePage\sveltepage`, linked to the GitHub repository `PitresAli/SveltePage`.
- Editable content is currently mixed into Svelte routes and JavaScript/JSON modules; static media lives under `static/`. Existing APIs save selected settings to server files and the Interface image upload writes to `static/`, so those persistence paths are not a complete, site-wide publishing workflow.
- First-release coverage is site-wide across the current Home, About, Projects, Pictures/gallery, NOID, ARGO (including challenges, logs, and designs/decisions), Interface, Contact, and experimental project routes. Each editor covers page copy and the structured content the current renderer already understands; behavior that is currently implemented as code stays in code.
- The live publishing target should be the existing GitHub repository's default/live branch and its configured automatic deployment. The exact hosting/deployment connection must be confirmed during implementation before enabling publish.
- The repository contains unrelated in-progress changes. Any implementation must preserve them and avoid broad cleanup or overwrites.

## Approaches considered

1. **Adapt a Git-backed CMS (recommended):** Use Sveltia CMS for the admin UI, content forms, media library, and Git-backed publishing. Configure page-specific collections/singletons and field groups, and add small data adapters so Svelte pages read the CMS-managed files. This reuses a real editor and matches local files plus GitHub publishing; it still requires migrating existing content and carefully modeling custom data.
2. **Build a custom SvelteKit admin from scratch:** Maximum control over each editor, but duplicates authentication, forms, media handling, validation, and publishing that an existing CMS already provides. This conflicts with the request to reuse a suitable template.
3. **Use a general-purpose page builder:** It would treat page content as interchangeable blocks and make the custom site harder to represent faithfully. It does not match the requirement that each page recognize and edit its own structures.

The user selected the site-specific admin approach and asked to keep it simple and reuse a suitable template. Sveltia CMS is the proposed starting point, subject to confirming its beta status and integration constraints during implementation. Its documentation describes support for SvelteKit, structured content fields, local repository editing, GitHub-backed editing, and uploads. The project documentation currently labels it beta and says its v1.0 target is late 2026, so the integration should be isolated and replaceable if compatibility or stability proves insufficient.

## Proposed content model and editing areas

- **Home and About:** Single-page records for text, headings, links, profile/about sections, and supported media.
- **Projects:** Repeatable project records for listing metadata (title, slug, summary/description, year, cover media, visibility/order) and supported project-page content.
- **Pictures / Gallery:** Repeatable image entries with the fields the shared lightbox already renders: title, optional subtitle, primary description, optional secondary description, full-size image, and optional thumbnail. List order sets both gallery order and lightbox navigation order. The CMS Asset Library indexes the whole `static/` directory for visual browsing; uploads remain grouped by page.
- **NOID:** Page-specific records for its existing cells/items and their text/media/order. The editor exposes only fields the current NOID renderer supports.
- **ARGO:** Separate JSON list editors for challenges, log records, and design/decision records, with their existing text, media, dates/status where applicable, and ordering. JSON lists allow direct add, remove, and reorder; the underwater challenge renderer supports up to 16 cells.
- **Interface:** Gallery/media records and the content fields for supported mouse/interface demonstrations; the editor must not invent new interactive behavior unsupported by the existing route.
- **Contact:** Desktop and mobile contact methods are editable list items with label, display text, destination URL, and optional copy value. A copy value selects the existing copy-and-open dialog; without one, the destination opens directly. New click behavior still requires a code change.
- **Other existing pages:** Include page copy and structured data for all current routes, including experimental projects, where the current UI already renders it. Form processing remains application code.

For Projects, `generic` remains the default detail template. The custom template options are limited to routes and renderers that already exist. Adding a new custom page requires the route, content model, CMS collection, and Projects template option to be changed together.

Collections and singletons use simple JSON, YAML, or Markdown files in stable, page-oriented locations. The Svelte frontend continues to own layout and interactions and reads those data files through focused adapters. Adding a new item to a supported collection should not require source-code changes; introducing a genuinely new page structure or interaction requires a developer to define its renderer, data fields, and matching editor before it is manageable through the CMS.

## Future project and page integration contract

Every new project/page or content-driven interaction must be delivered as one CMS-ready slice. Today `src/routes/projects/[projectpage]/+page.svelte` already renders a generic project detail page from the `MyProjects` record; NOID, ARGO, and Interface use dedicated routes. A standard project should therefore be addable in the Projects collection with shared listing/detail metadata and the generic page kind, without a new route. A project that reuses an existing custom page kind needs the corresponding page content and media records. Its page data should live in a slug-keyed file such as `src/lib/content/projects/<slug>.json`; media should use a stable project-specific folder. A genuinely new page kind requires a developer-owned Svelte renderer plus matching CMS fields before it can be created or edited in the admin.

For each new content-aware feature, define:

1. The page and collection/singleton where its content belongs.
2. The stable item identity and editable fields, types, allowed values, required values, default/fallback behavior, and ordering rules.
3. The Svelte renderer that consumes those fields and the supported interaction states it exposes.
4. The matching Sveltia fields/list entries, validation, media fields, and admin labels/help text.
5. A starter/default data record and a safe migration path for existing page content.
6. Local edit/preview and live publish acceptance checks, including a case with missing optional data.

Keep behavior in code and editable values in content files. For example, a new interactive card may expose text, image, enabled state, and an allowed mode in the CMS, while the click/animation behavior stays in the Svelte component. Never store arbitrary executable scripts in content. New page work is complete only when an owner can create/edit/reorder/remove its supported content through the CMS, preview it locally, and publish it through the repository without changing a source file.

The implementation should add a concise reusable playbook and a copyable project-content starter record. The playbook is the default checklist for future project creation and feature PRs, so CMS registration is planned alongside—not after—the frontend feature.

## Save and publish behavior

- **Save locally:** Run the site locally, open the CMS's local-repository mode in a supported Chromium browser, select the project folder, edit content/media, and preview through the local site. Changes remain in the local working tree until the owner pushes them. This keeps the local and live versions separate.
- **Save to repository / live:** In the hosted CMS, authenticate through GitHub and save content/media to the configured live branch. The CMS commit triggers the repository's normal deployment; show a clear result and link/status for the deployment. The live site changes only after the deployment succeeds. `/admin/` is not linked from public site navigation; GitHub repository write access gates content editing and publishing. Visitors may reach a sign-in screen but cannot edit or publish.
- Do not expose a GitHub credential or write token to browser code. Use the CMS's supported GitHub authentication route and restrict access to the repository owner/editor account.
- Content changes and media uploads should be committed together, so a page never references an upload that was not saved.
- Existing hand-written content must be migrated without changing copy, ordering, slugs, or media URLs unless specifically approved.
- Keep video assets in the repository initially for a simple, self-contained workflow. Make the GitHub constraints clear in the admin help text: GitHub recommends avoiding repository files over 50 MiB and blocks files over 100 MiB; the Sveltia GitHub backend currently does not support Git LFS. Use Sveltia/GitHub's native upload validation and show the provider's rejection clearly instead of building a custom upload layer. Show a reminder that every upload increases repository history, even if later deleted. If the CMS cannot display a useful failure for oversized files, add the smallest CMS-supported validation needed.

## Security and recovery requirements

- Only an authenticated repository writer can access live editing and publish.
- Validate field values and media type/size before save; prevent path traversal and unsafe content values.
- Confirm destructive removals and provide recovery through Git history.
- Keep credentials out of committed files and client-visible config.
- Do not rely on a deployment instance's writable filesystem for persistent site content.

## Acceptance criteria

1. `/admin/` opens a usable CMS; GitHub account/repository permissions prevent anonymous visitors from editing or publishing.
2. The owner can edit About text, create/reorder/remove projects and gallery entries, add/edit/reorder/remove NOID cells, and add/edit/reorder/remove ARGO challenges, logs, and design/decision entries through appropriately named fields.
3. The owner can edit supported Interface text/media and upload the images/videos used by the existing pages.
4. The frontend renders saved content using the existing page-specific layouts and interactions; empty/invalid optional fields do not break routes.
5. A local CMS session can save to the working tree and preview without publishing; a GitHub CMS session can publish to the live branch and report deployment progress/result.
6. Failed validation, upload, authentication, Git save, or deployment leaves a clear error and does not silently discard or partially publish content.
7. Content and supported repeatable items across all current routes are editable, existing URLs/slugs/media references remain intact, and unsupported/new page behavior continues to render as application code.

## Decisions and assumptions for the builder

- Use Sveltia CMS unless an initial compatibility check shows it cannot provide simple forms for the existing page structures. If a small capability is missing, add the smallest scoped custom editor; do not replace the whole CMS.
- Use page-specific collections and field groups, not arbitrary rich page composition. Enable list editing/reordering only for lists the page already renders.
- Treat “save to repo (live)” as a save/commit to the current live/default branch, followed by the repository's configured automatic deploy. Verify the actual hosting connection before wiring this up.
- Treat the local mode as development-only editing against the local project folder, not an online draft database.
- Treat all current routes as first-release coverage, using editable fields only for content/data currently represented by each renderer. Ask before adding new functionality that requires a new visual component or interaction.
- Use the repo owner's GitHub account as the only initial editor. The CMS's static admin shell may be reachable, but its Git backend must deny writes to anyone without repository access. Confirm an authentication setup that does not put a reusable secret in source files; Sveltia's simplest personal-token flow stores the token in browser local storage, while OAuth requires a separate OAuth client.
- Treat 50 MiB as GitHub's recommended warning threshold and 100 MiB as its hard file limit. Prefer Sveltia/GitHub's native validation; reconsider storage only if the owner needs larger files or the repo grows enough to slow site development.
- Keep the admin visually plain and fast; prioritize clear page navigation, obvious Add/Edit/Delete/Reorder actions, previews, and one save/publish action over analytics or dashboard decoration.

## Research links

- Sveltia CMS SvelteKit support and Git-backed content: https://sveltiacms.app/en/docs/intro
- Sveltia CMS local repository workflow and its Chromium requirement: https://sveltiacms.app/en/docs/workflows/local
- Sveltia CMS GitHub backend and repository write access: https://sveltiacms.app/en/docs/backends/github
- Sveltia CMS official repository and current project status: https://github.com/sveltia/sveltia-cms
