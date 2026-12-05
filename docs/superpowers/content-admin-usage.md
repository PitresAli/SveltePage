# SveltePage content admin

The editor is available at `/admin/`. It uses Sveltia CMS with page-specific
forms; the site itself is implemented in Next.js (React). The editor is served
by `src/app/admin/[[...path]]/route.ts` from the files in `src/lib/server/cms/`.

`/admin/` asks for a username and password before it loads: the username is
`editor` and the password is the `CMS_PASSWORD` environment variable. While
`CMS_PASSWORD` is unset the editor answers "unavailable" (HTTP 503).

## Edit locally

1. Set `CMS_PASSWORD` in `.env.local` (see `.env.example`), start the site with
   `pnpm dev` and open `http://localhost:3000/admin/` in Chrome or Edge.
2. Choose Sveltia's local repository mode and select the SveltePage checkout.
   Local mode writes JSON and uploaded media into that checkout.
3. Preview edits at `http://localhost:3000`, then use `git status` to review
   the changed JSON and media. Local mode writes into this checkout but does
   not commit or publish anything; push the reviewed changes when you want
   them on GitHub.

## Publish through GitHub

1. Open `/admin/` on the deployed SveltePage domain.
2. Sign in through Sveltia's GitHub backend with an account that has write
   access to `PitresAli/SveltePage`. The configured branch is `main`.
3. Edit the relevant collection and save. Sveltia commits content and media
   directly to the configured `main` branch; this is a live repository write,
   not a local draft. A connected deployment must then build and publish it.
4. Check the GitHub commit and deployment status before treating the change as
   live. The repository metadata points to GitHub Pages and also contains
   successful Vercel production deployments, so confirm which public host is
   currently active before relying on automatic publishing.

The CMS is not linked from public site navigation. Viewing `/admin/` does not
grant repository access; publishing requires GitHub write credentials. Never
put a token in this repository. Sveltia's simple GitHub sign-in stores its
token in the browser's local storage; sign out on shared computers and clear
the browser's site data if the sign-in remains cached.

## Images and videos

The Asset Library keeps `public/` as the Global Assets location, so every
existing file remains searchable and previewable. Page folders now point to
the existing folders that hold their media, and uploads use those same public
paths:

- Home: `public/images/NewFrontPage/`
- Projects: `public/images/projects/`; project video and still fields use
  `public/videos/`.
- Gallery: `public/images/gallery/`.
- NOID: `public/images/projects/projects/noid/`.
- Interface: `public/images/projects/interface/`.

ARGO challenge, design, and log entries reuse images owned by Gallery, so they
stay in the Gallery folder instead of being duplicated. New ARGO-specific
uploads still go to their matching `public/uploads/argo/.../` folder. Other
site-wide media such as fonts, globe textures, renders, and image sequences
remain in Global Assets.

The Asset Library grid shows image and video thumbnails, supports previews,
and shows which content entries use a selected file. The Gallery and Interface
renderers support images only.

GitHub recommends keeping repository files below 50 MiB and blocks individual
files at 100 MiB. Sveltia's GitHub backend does not support Git LFS, and a file
continues to occupy repository history after it is later removed. Keep large
or frequently replaced video files outside this initial Git-backed media
workflow.

## Page collections

- **Home:** Edit the four fixed corner labels and images. The positions and
  geometry stay fixed to the existing four-corner design.
- **About:** Edit, add, remove, and reorder the text sections.
- **Projects:** Edit listing data, cover images/videos, visibility, and list
  order; reordering the list changes both carousels. Set
  detail-page type. A standard project uses the generic detail route.
- **Gallery:** Add, edit, remove, and reorder image entries. Reordering changes
  their display order. Each item has a lightbox title, optional subtitle, main
  description, optional additional description, full-size image, and optional
  thumbnail.
- **NOID:** Edit the page copy and each process cell's title, descriptions,
  image groups, display image, and order. Use the NOID toolbox for responsive
  layout and cell display adjustments; those remain presentation settings.
- **ARGO:** Edit the landing statement and labels, then add/edit/remove/reorder
  challenge cells, design decisions, and build-log entries. Set the visible
  challenge count to match the number of cells you want to show.
- **Interface:** Edit its heading style, gallery images, and the existing grid
  interaction values.
- **Contact:** Add, remove, and reorder desktop and mobile methods. Set a label,
  display text, and destination URL. An optional copy value adds the copy and
  open dialog; without it, the destination opens directly. The Contact toolbox
  controls typography, layout, and scene appearance; form behavior stays in
  code.
- **Experimental projects:** Edit its title and scroll hint; the displayed
  project records come from Projects.

Sveltia CMS references:
[introduction](https://sveltiacms.app/en/docs/intro),
[local repository workflow](https://sveltiacms.app/en/docs/workflows/local),
[GitHub backend](https://sveltiacms.app/en/docs/backends/github).
