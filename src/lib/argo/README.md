# ARGO page content

Edit the ARGO project copy and entries in the page-specific Sveltia CMS editors
at `/admin/`.

- `src/lib/content/argo.json` holds the landing statement and the three section
  labels.
- `src/lib/content/argo-challenges.json` holds the challenge cells. The list
  order is the display order; entries support categories and Markdown copy.
- `src/lib/content/argo-designs.json` holds design decisions. The list order is
  the display order, with dates available as metadata.
- `src/lib/content/argo-log.json` holds build log entries, newest first by
  default. Reordering the list changes the display order.

The underwater challenge renderer supports 6 to 16 cells. Keep its
`displayCount` in `argo.json` at or below the number of challenge entries so
every visible cell has matching content. Challenge categories control the
existing glass tint. Markdown supports bold, italic, code, links, lists, and
subheadings; it does not accept raw HTML.

The older Markdown entry files are retained as migration history and are no
longer read by the site. The JSON files above are the active content source.
