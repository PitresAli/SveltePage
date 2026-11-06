# SveltePage site audit and fix plan

Date: 2026-10-28  
Audit base: `origin/main` (`59cac290`)  
Worktree: `codex/sveltepage-site-audit`

## Goal

Review every route on the merged baseline, use newer branch versions only where the baseline is missing a route, and fix confirmed bugs and avoidable performance costs in small, reviewable batches.

The detailed desktop/mobile journeys and expanded findings are in `2026-10-28-journey-review.md`. The first batches restore the two broken dialog imports and guard production settings writes; regression checks cover those changes. The remaining batches are outstanding.

## Branch decision

`origin/main` is the right baseline: it contains the ARGO route family and the stronger gallery startup/fallback handling. It is not 92 commits behind; the *local* `main` branch is 92 commits behind `origin/main`.

Two routes found on `origin/contacts` are absent from the main tree:

- `/projects/noid/tool` is a distinct interactive tool route. Use its newer `origin/contacts` version as the candidate source, retaining the `ToolboxNavigation` addition and reviewing its component history before importing it.
- `/work` is a rename/move of the same source as `/about/archive`; that page currently contains sample career details and an inert “download resume” button. Do not invent or publish personal work history or a resume. Bring the route only as an alias to the existing page unless the owner supplies the real content and resume asset.

Do not merge `origin/contacts` wholesale. Its tree removes ARGO components and subroutes present in `origin/main`, so it is not a safe global replacement. `origin/PicturePage` and `origin/New-Project-Page` also regress gallery fallbacks or mobile behavior compared with main.

## Route coverage

Reviewed on `origin/main` at desktop and checked mobile layout dimensions at 390 × 844:

| Route | Result |
|---|---|
| `/` | Rendered; no horizontal overflow |
| `/about` | Rendered; no horizontal overflow |
| `/about/archive` | Rendered; sample work history needs real content or removal |
| `/about/edit` | Rendered; authoring UI reviewed |
| `/contact` | Rendered; authoring UI reviewed |
| `/experimental-projects` | Rendered; 19 carousel tiles, including repeated video covers |
| `/pictures` | Rendered; mobile content is visually cropped at the edges but does not cause document overflow |
| `/projects` | Rendered; no horizontal overflow |
| `/projects/argo` | Rendered and visually reviewed |
| `/projects/argo/challenges` | Rendered; controls are exposed in the accessibility tree |
| `/projects/argo/designs` | Rendered; previous/next controls are exposed |
| `/projects/argo/log` | Rendered; text contrast over the scene needs review in the visual polish batch |
| `/projects/noid` | Rendered; process/settings controls reviewed |
| `/projects/Aluminium%20Anvil` | Dynamic detail route rendered with title, year, description, cover, and Back link |
| `/projects/not-a-project` | Dynamic route rendered its expected “Project not Found!” state and Back link |
| `/temp/BL`, `/temp/BR`, `/temp/TL`, `/temp/TR` | All four source pages are public placeholders; `/temp/BL` rendered with its heading and Back link |

Additional branch-only routes reviewed from `origin/contacts`: `/work` and `/projects/noid/tool`.

Mobile dimension check found no horizontal document overflow on the 11 sampled main routes. It does not prove that every control or visual composition works well on mobile; the gallery crops its outer tiles and still needs a deliberate UX decision.

## Confirmed findings

### P2 — Unauthenticated settings writes

- `src/routes/api/contact-settings/+server.ts:18-25` accepts a `PUT` and writes global saved contact profiles with no development-mode or authentication check.
- `src/routes/api/noid-settings/+server.ts:16-36` accepts `PUT` and `POST` writes to saved NOID settings and the source JSON without a development-mode or authentication check.
- The UI exposes save actions in the contact and NOID settings panels. Other authoring endpoints in this codebase already return 403 outside development.
- The project configures `adapter-auto`; actual filesystem writeability depends on the deployment target. An exploitable production write was not demonstrated. The endpoints should still be guarded consistently before a writable deployment can alter site settings.

Proposed fix: reject these write methods outside local development, matching the existing authoring endpoint convention. Keep their read methods available as currently designed. Verify production-mode responses without sending any mutation payload.

### P2 — Keyboard and accessible control gaps

- `src/lib/components/RadialProjectCarousel.svelte:157-168` handles arrow keys globally and prevents default regardless of focus. This can steal arrow keys from focused controls such as range inputs.
- `src/routes/pictures/VoronoiGallery.svelte:303-312,395` routes pointer clicks through a presentation container; image cells are not individually keyboard-focusable controls. The gallery canvas/fallback also needs a usable accessible name.
- `src/lib/components/NoidProcessNavigator.svelte:698` uses clickable process-cell `div`s without button semantics, focus, or keyboard activation.
- `src/lib/components/NoidSettingsPanel.svelte:224` gives a non-interactive `<aside>` a click handler, producing a Svelte accessibility warning.
- The branch-only NOID tool has labels not associated with controls, and its copy action reports “Copied!” before confirming clipboard success. Review the exact `origin/contacts` revision before importing/fixing it.

Proposed fix: scope keyboard shortcuts to the carousel when it owns focus, convert actionable items to semantic controls (or provide equivalent complete keyboard behavior), associate form labels, and report clipboard success only after the write resolves.

### P2 — Gallery cleanup and repeated media cost

- `src/routes/pictures/+page.svelte:250` locks `document.body` scrolling when opening the lightbox; `closeLightbox` restores it, but the page's `onMount` cleanup at lines 180-227 does not. Navigating away with the lightbox open can leave later pages scroll-locked.
- `src/lib/components/experimental/ExperimentalProjectCover.svelte:272,284` sets both forward and reverse videos to `preload="auto"`. `/experimental-projects` renders 19 tiles for five projects, which repeats the same media sources across cover instances and can trigger unnecessary fetch/decoder work.

Proposed fix: always restore the prior body overflow value on close and unmount; make repeated cover videos load on demand or when near the active tile, then check playback/reverse behavior.

### P2/P3 — Content and visual polish

- `/about/archive` (and candidate `/work`) contains sample work history and an inert resume button. The site contains no resume PDF. Preserve the content boundary: ask for real work history/resume only if the owner wants this page populated; until then avoid presenting sample entries as fact.
- `/projects/argo/log` has portions of text with weak contrast over the visual background; confirm through visual adjustment.
- Browser console reports repeated Three.js warnings that alpha in `rgba(..., .95)` color strings is ignored. This is non-fatal; remove/normalize alpha only where it changes the intended rendered color.
- Build-time Svelte warnings include unused CSS selectors and non-semantic click handlers. Triage the warnings tied to touched files; avoid a broad CSS cleanup that changes unrelated styling.
- The four `/temp/*` routes expose placeholder content. Keep until the owner confirms they are disposable or until their intended destination is clear.

## Proposed fix batches

1. **Restore blocked journeys** — fix the missing Gallery and ARGO Challenge modal components, then verify open, content, close, and return paths.
2. **Secure settings writes and fallback behavior** — production writes are now guarded and development saves remain available; handle WebGL initialization failure without trapping visitors behind loaders.
3. **Keyboard, touch and form accessibility** — fix shortcut capture, gallery/NOID control semantics, modal focus and Escape behavior, mobile hit targets, and candidate tool labels/copy feedback.
4. **Resource lifecycle and media loading** — release the lightbox scroll lock on unmount and investigate repeated video and WebGL context costs in both carousels and the gallery.
5. **Missing-route reconciliation and visual polish** — review `/projects/noid/tool` from the latest branch, the `/work` alias and placeholder content, ARGO log contrast, targeted warnings, and temporary routes.

## Verification approach

- The package has `build`, `dev`, and `preview` scripts but no existing test or lint script.
- After approval and implementation, define acceptance checks per batch, then use the requested `gsd-add-tests` workflow to classify coverage and add targeted regression tests. Do not add speculative broad tests before the affected behavior and acceptance criteria are approved.
- Run the focused checks, `npm run build`, and browser review of the affected routes at desktop and 390 × 844. Confirm no console errors, keyboard regressions, scroll lock, or horizontal overflow in the reviewed routes.
- Keep work on the isolated `codex/sveltepage-site-audit` branch. Do not merge, deploy, or change the original checkout.

## Content decisions

Real work-history details and a resume asset are needed before the archive/resume journey can be made factual. The intended purpose of `/temp/*` and whether `/work` should be exposed remain undecided; independent fixes can proceed first.
