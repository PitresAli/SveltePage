# SveltePage desktop and mobile journey review

Reviewed against `origin/main` at `59cac29` in the `codex/sveltepage-site-audit` worktree. This extends the earlier site audit with user journeys and acceptance criteria for later automated tests.

## How to read the results

- **Browser observed** means the listed behavior was exercised or rendered in the local preview. Desktop and phone-width views were reviewed; the phone viewport is an emulation, not a physical touch device.
- **Source review** means the behavior or failure was traced in code. It still needs an end-to-end check where one is noted.
- An expected journey is an acceptance target, not a claim that every step currently works. Four browser regression checks now cover the two previously broken dialog journeys at desktop and phone widths; isolated checks cover production write denial and development settings saves. Other journey tests remain to be written.
- `npm run build` exited successfully on 2026-10-28 with Svelte accessibility and unused-CSS warnings. `adapter-auto` reported that it could not detect a supported production environment locally; this build is not evidence that a deployment is configured or that the runtime journeys pass.

## Route journeys and future checks

| Route | User journey and later acceptance checks | Current evidence and gaps |
|---|---|---|
| `/` | Choose Projects, About, Gallery, or Contacts; reach the matching page; return home. Check all four links by pointer, keyboard, and phone-sized viewport. | Projects and About navigation were exercised. The four link hit areas are about 19 px tall at 390 × 844, making tapping harder. |
| `/about` | Read all five sections; use each selector and next/previous gestures; scroll long text without accidentally changing sections; return home. Check selection state and announcement, keyboard focus, and touch targets. | Section 5 was selected in the browser. Selector dots measure 6–9 px. A window-level Space handler can override activation of a focused selector; long text also needs a keyboard-accessible scroll path. |
| `/about/archive` | Read work history and skills; download the resume; return home. Test long-page scrolling and actual download with a fixture. | Page rendered and scrolls on mobile. Career content is sample data; the resume button was clicked and does nothing, and no resume asset was found. Real content is needed before this journey can pass. |
| `/about/edit` | Open the editor; change named controls and profiles; render a panorama; select a render, create/load a preset, make it live, and return to About. Exercise reset, minimize, and save with isolated files. | Editor rendered. Source and browser inspection found small icon controls and a fixed-width panel clipped at 320 px. Save/render actions were not executed against the real repository data. |
| `/contact` | Open each destination; copy or open the relevant address/link; cancel and return. Check modal focus, Escape, failure feedback, and outbound targets using mocked clipboard/navigation. | Email modal opened and Cancel closed in the earlier mobile review. Source shows Escape is stopped inside the card, no modal focus entry/return, and clipboard errors are ignored. At 390 px some large wrapped text is cropped. In a later preview with WebGL unavailable, the page remained behind its loader; confirm a fallback without relying on this environment's GPU state. |
| `/pictures` | Enter Gallery; select every photo; open details; move between photos by controls, keyboard and swipe; close or navigate back; return home. Check image failures, focus and scroll restoration. | Opening a photo reproduced `ReferenceError: BackButton is not defined` at both 1280 px and 390 px; detail content did not appear despite the image loading. Gallery cells are not individually keyboard-focusable; the lightbox lacks proper dialog/focus semantics. A body scroll lock is not restored on unmount. Real touch preview/swipe still needs device verification. |
| `/projects` | Browse every project with previous/next and swipe; open the selected project; return with its selection preserved. Check accessible names and keyboard controls, including sliders in the cover toolbox. | Next changed the selected project in the browser. Nineteen cover buttons appeared unnamed in the accessibility tree, including decorative tiles. Global arrow handling can steal keys from inputs. Each real cover eagerly preloads two videos; measure the network and decoder effect. |
| `/experimental-projects` | Enter its direct URL, browse each real project, open a selected project and return with its selection. Check touch access, accessible names, decorative focus order and reduced motion. | Source review found wheel navigation but no swipe handler, unnamed focusable tiles, and repeated eager video loads. Its discoverability and complete touch journey remain to be verified. |
| `/projects/Aluminium%20Anvil` and other generic project titles | Open a project without a dedicated page; read its title, year, description and cover; return to the carousel. Check fallback when its cover is missing. | Aluminium Anvil rendered with those elements. Project-specific variants and return state remain to be exercised. |
| `/projects/not-a-project` | Open an unknown project URL; see a clear not-found message; return to Projects. | The expected not-found content and Back link rendered. |
| `/projects/argo` | Advance and reverse the presentation by supported pointer, swipe, keyboard, and navigation controls; open Challenges, Designs or Log; return to the appropriate slide. Check settings controls while focused. | Page rendered in the earlier review. Window-level Space and arrow shortcuts can intercept focused buttons and settings inputs. Full gesture and return-state journey still needs exercise. |
| `/projects/argo/challenges` | Select each challenge; read its matching detail; close with the visible control, Escape or Back; return to the picker. Test a stationary touch tap and keyboard selection, dialog focus, and a WebGL-unavailable fallback. | Activating the first challenge by keyboard reproduced `ReferenceError: BackButton is not defined`. Source also selects a challenge using the last pointer-move hit, so a stationary touch tap may fail or select a stale hit; verify on a touch device. |
| `/projects/argo/designs` | Browse all designs with previous/next, progress controls and swipe; return to ARGO. Test focus and slider keys inside the toolbox. | Design controls rendered. Progress indicators measure 34 × 2 px and can sit at/below the phone viewport edge; the global arrow handler can intercept focused toolbox controls. |
| `/projects/argo/log` | Read every dated entry and return to ARGO. Check mobile scrolling, text contrast, and content without WebGL. | Content rendered in the prior review; contrast over the scene and the full scroll journey need further checking. |
| `/projects/noid` | Read the project; reveal video controls; play/pause and seek; leave fullscreen; scroll to every process cell; open, zoom, pan, swipe and close its image gallery; return to the page and home. Test settings in isolated data. | Process cells and hero image are clickable `div`s without full keyboard semantics. Video seek has mouse handlers but no keyboard or touch-drag handling or accessible name; playback rejection is not handled. Initial controls depend on mouse movement, so touch/keyboard reveal needs a real-device check. The scroll-snap container mismatch is a source-level risk, not a verified failure. |
| `/projects/noid/tool` *(branch candidate)* | Choose a cell, change image scale/offsets, upload/reset its image, copy JSON and return to NOID. Test controls, labels, clipboard success/failure and phone width. | The `origin/contacts` route rendered at 390 px. Its tool panel occupies most of the viewport, range labels are not associated, and Copy reports success before awaiting the clipboard. It is absent from main and needs targeted branch reconciliation. |
| `/work` *(branch candidate)* | Read work and download a resume, then return. | Its source matches `/about/archive`; the same placeholder content and nonworking resume button apply. It is absent from main and is not linked from its main navigation. |
| `/temp/BL`, `/temp/BR`, `/temp/TL`, `/temp/TR` | Direct-load each corner page and return home. Check label, keyboard and tap target. | All four are placeholder source pages; `/temp/BL` was rendered, and a temporary page's Back navigation returned home. Their intended future purpose remains unknown. |

## Prioritized findings to fix

1. **Blocking dialogs — first batch fixed:** the missing `BackButton` imports were added. Four browser checks passed for opening and closing Gallery and ARGO Challenge details at desktop and phone widths. Touch gestures and full accessibility still need coverage.
2. **WebGL failure paths:** ensure visible content and navigation remain available when contexts or textures fail. The local preview produced context-creation errors and left Contacts covered by its loader; reproduce deliberately in an isolated environment and check ARGO as well. Measure gallery context count and resource cleanup rather than assuming the cause of the local GPU failure.
3. **Input and modal accessibility:** provide named, focusable project/gallery/process controls; contain dialog focus and restore it on close; fix Escape and global shortcut interception; provide keyboard and pointer/touch seeking. Verify screen-reader names, focus order, visible focus, and keyboard operation.
4. **Mobile reachability:** expand tiny About and design controls; make the editor fit 320 px; check the contact text, NOID controls, ARGO challenge tap targeting, safe areas and internal scrolling on actual touch hardware.
5. **Settings and lifecycle:** production settings writes are guarded and local development saves were checked in an isolated directory. Restore gallery scroll state on unmount; surface failed clipboard and media playback operations; test failures as well as successful actions.
6. **Performance and branch reconciliation:** measure repeated videos and WebGL contexts; load media only as needed. Review the branch-only NOID tool, work alias, placeholder content and temporary routes individually before incorporating them.

## Test coverage to build after each fix batch

- Turn each route row into browser acceptance checks for its stated actions and outcomes. Cover desktop and narrow/mobile viewports, keyboard navigation, and meaningful touch gestures where the runner supports them; use physical-device checks for gestures the emulator cannot faithfully represent.
- Exercise error and recovery paths: unavailable WebGL, failed image/video/clipboard operations, settings write denial in production mode, navigation during an open modal, and missing/unknown routes.
- Use isolated settings files and test data for authoring workflows; intercept external links and clipboard operations so no real message is sent or repository settings overwritten.
- The explicitly requested `gsd-add-tests` workflow expects a completed GSD phase and its UAT artifacts. The repository currently has no `.planning` phase; establish phase criteria and artifacts before invoking that workflow, then map each journey to meaningful regression coverage.

## Follow-up fixes and verification (3 November 2026)

The observations in the route table describe the original audit; the following fixes supersede the corresponding original findings:

- Gallery and ARGO challenge details import their Back control. Gallery restores its previous body overflow on close or route departure.
- Contact and ARGO show usable fallback navigation when WebGL cannot be created or is lost. Contact's dialog receives and traps focus, supports Escape, restores focus, and reports clipboard failure.
- Home navigation and About selectors have larger mobile targets; About selectors retain Space activation. Project and ARGO global shortcuts no longer intercept keys from focused interactive controls, and ARGO design selectors have larger targets.
- Production settings endpoints deny writes; development write checks use isolated fixtures.

Automated coverage now includes selected desktop, mobile-emulated, keyboard, touch-emulated, fallback, clipboard and settings journeys. It does not yet cover every route or action, physical devices, assistive technology, all media failures, or measured performance. The `gsd-add-tests` phase workflow remains pending because the repository has no completed GSD phase and corresponding UAT artifacts.

Additional asset inspection found that `static/videos/projects/noid/FinalRender.webm` is approximately 33 MiB. This is a file-size observation, not a measurement of transferred bytes or playback performance; capture network and runtime profiles before deciding on encoding or loading changes.

Integrated verification on 3 November 2026: `npm test` completed successfully (48 passed, 0 failed, 0 skipped), including the production build. The build emitted Svelte accessibility and unused-CSS warnings and adapter-auto could not identify a production platform locally. New coverage includes gallery keyboard/modal behavior, ARGO stationary touch selection, and NOID video controls, touch seeking and keyboard-accessible images. Physical-device and screen-reader testing, full route/action coverage, and performance profiling remain outstanding.

## Follow-up review (6 November 2026)

- The main project carousel now exposes the selected cover with a meaningful name and removes other covers from keyboard focus; desktop and mobile emulated checks cover changing selection. The experimental carousel remains to be reviewed separately.
- The About editor panel fits a 320 px viewport and its header controls have accessible names and larger mobile targets. Preset and render/save journeys still need isolated end-to-end checks.
- The renders endpoint no longer creates a directory when loaded in production; an isolated production regression checks the absent-directory case.
- See `2026-11-06-performance.md` for measured local media requests and WebGL context counts and their limitations.
- The experimental carousel now has named selected covers, working selection bounds and dedicated project links, plus previous/next touch controls. Desktop and mobile emulation journeys passed; swipe is not implemented.
- The editor layout test disables WebGL2 to avoid excessive headless shader cost. It does not verify cloud rendering.

Integrated verification on 6 November 2026: `npm test` completed successfully (54 passed, 0 failed, 0 skipped) after the editor UI test was isolated from headless WebGL2 rendering. The production build succeeded with Svelte warnings and the adapter-auto platform-detection notice. Cloud rendering, editor save/preset workflows, physical-device and screen-reader checks, and production performance profiling remain outstanding.

Pre-push verification on 6 November: the build succeeded; 53 of 54 tests passed. The phone-width ARGO WebGL fallback test failed its heading/list non-overlap assertion; the same suite passed in the preceding run, so this needs investigation as an intermittent layout or test timing issue.
