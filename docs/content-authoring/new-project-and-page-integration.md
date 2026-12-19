# Add a project or page with CMS support

The CMS is the content editor for supported page structures; React components
remain responsible for layout and behavior. Include the CMS work in the same
change that adds a project or page feature.

On production, sign in at `/admin` with your Sveltia account. Open **Content**
for page records. **Save** creates or updates a draft branch. **View Preview**
opens the Vercel build when it's ready. **Publish** merges that draft into
`main` and triggers the production build. Use the email verified on the GitHub
account connected to Vercel so Vercel can authorize your deploys.

Upload a small image from the entry's image field to include it in the draft's
Git changes. For R2, upload the replacement under a new filename, select it in
the draft, and keep the previous object until you've checked the published
page. Replacing, moving, or deleting an existing R2 object in **Assets** takes
effect separately from publishing the page.

The site build checks CMS media references (`scripts/check-cms-media.mjs`
runs before `next build`). For a missing image, upload it in
the draft or choose an existing one, then save again and check the new preview.
A failed build leaves the previous production deployment live. Pull the latest
`main` before editing published content locally to pick up any CMS changes.

## Choose where media belongs

- For local experiments, use `public/_scratch/` and reference files as
  `/_scratch/<filename>` while running the dev server. Git ignores this folder.
- Preview uses `sveltepage-media-preview`. A preview CMS with its own password
  writes to its deployment branch. Preview can display approved published
  media through the read-only production media URL.
- Production uses `sveltepage-media-production`. Upload only assets approved
  for the public site. The Cloudflare Worker serves public reads from the
  bucket, with a five-minute cache and byte-range support for videos.

The Worker configuration is in `infra/cloudflare-media/wrangler.jsonc`. Both
Workers run on `workers.dev`, so the site's Vercel DNS stays in place. Vercel
scopes the public media origins and bucket settings to their respective
environments.

The site reads the media origins from `NEXT_PUBLIC_R2_MEDIA_ORIGIN` and
`NEXT_PUBLIC_R2_BASELINE_ORIGIN` (named `PUBLIC_R2_*` before the move to
Next.js). They are read when the site is built, so redeploy after changing one.

To enable the R2 location in Sveltia's **Assets** tab, configure
`CMS_R2_ACCESS_KEY_ID` in the relevant Vercel environment using a Cloudflare
Object Read & Write token restricted to that environment's bucket. Enter the
matching Secret Access Key directly in Sveltia. Allow the exact CMS origin in
the bucket's CORS settings if it isn't already present.

## Add a standard project

Use the **Projects** collection at `/admin/`:

1. Add a record based on [`project-template.json`](../../src/lib/content/project-template.json).
2. Set a unique lowercase `slug` using letters, numbers, and hyphens. It becomes
   `/projects/<slug>`. Keep slugs unique. The built-in `noid`, `argo`, and
   `interface` paths belong to their matching custom renderers. The content
   adapter adds a numeric suffix as a safety net if duplicate or conflicting
   slugs reach the site; fix the source record in the CMS so its published URL
   matches the slug shown in the editor.
3. Fill in the title, description, year, and at least one image. Add optional
   cover videos only when the project cover has a supported video asset.
4. Set `pageKind` to `generic`, keep `hasDetailPage` false, and choose
   `visible`. The existing generic detail renderer works for the project slug;
   `hasDetailPage` is reserved for the fixed custom routes. Reorder the record
   in the list to change its position in both carousels.
5. Preview `/projects/<slug>` locally. The existing generic project route
   under `src/app/projects/` reads the shared project record, so a standard
   detail page needs no new route.

The editor uses the same generic detail route for standard project records.
Hidden records stay addressable by slug.

## Reuse an existing custom project page

The current custom renderers are tied to `/projects/noid`, `/projects/argo`,
and `/projects/interface`. Keep each matching slug when reusing one of those
pages. Edit the corresponding page collection as well as the Projects record.
If you intend to change a custom slug or add another project that needs the same
special renderer, update its route/renderer and add an explicit route mapping;
update the **Detail page template** options in `src/lib/server/cms/config.yml` in the
same change. The selector chooses among renderers that already exist; adding an
option by itself does not create a page route.

## Add a new page kind or project-specific fields

1. Define the route, renderer, content identity, and the page behavior in code.
2. Create a JSON content model under `src/lib/content/` (for example,
   `src/lib/content/projects/<slug>.json`) with required fields, safe defaults,
   optional fields, allowed modes, and ordering rules.
3. Add a matching singleton or list collection in `src/lib/server/cms/config.yml`.
   Use labels the editor can understand, fields that match the renderer, and
   media fields only for media the renderer supports. Add the new template to
   the Projects collection options when projects should select it.
4. Add a starter record and migrate any existing hard-coded copy without
   changing the current page output.
5. Import the content through `src/lib/content/index.ts` or a focused adapter;
   normalize missing optional values before the page uses them.
6. Preview the route with full, empty-optional, and newly added records in local
   mode. Confirm the expected files and media appear in the Git diff before
   publishing.

Do not store JSX, HTML, CSS, JavaScript, component names, or unbounded shader
instructions in CMS content. A CMS field selects only from modes the renderer
already implements.

## Feature change acceptance

When a feature uses editable content, finish the feature only after its matching
CMS fields and content record are present. The feature change should include
the renderer, schema, migration/default data, and local preview checks in the
same change. See the
[content interaction checklist](new-content-interaction-checklist.md).
