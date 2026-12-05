# Common image lightbox

> **Historical record.** Written for the original SvelteKit site and kept as it was. Since the move
> to Next.js: `static/` is `public/`, routes live under `src/app/`, shared components under
> `src/components/` and `src/features/`, and the editor is served by
> `src/app/admin/[[...path]]/route.ts` from `src/lib/server/cms/`. Current instructions are in
> `docs/superpowers/content-admin-usage.md` and `docs/content-authoring/`.

1. Extract the existing pulsing star into CommonLoadingLogo and reuse it in navigation and the image viewer.
2. Rename the NOID/Interface viewer CommonLightbox; preserve modal, image interaction, focus, loading and reduced motion; replace toolbar with overlapping circular thumbnails.
3. Connect NOID hero, Pictures and ARGO Challenges while preserving their content and ARGO back behavior.
4. Verify transitions, loading, interruption, back, pointer, touch, keyboard, responsive geometry and page-specific typography; run the build.
