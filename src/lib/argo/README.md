# ARGO Page Content

All of it is plain markdown files. Edit, deploy, done.

## about.md — the project + your role

One file, prose. `#` and `##` headings allowed. This replaces the old tagline
paragraph under the logo.

## challenges/ — the ellipse

One file per challenge, filename order = nothing (positions are packed
automatically). Format:

```
image: /images/gallery_5_thumb.webp
class: electronics        # electronics | sealing | construction | propeller | buoyancy | software
# Short title

What it is and what it's about — shown in the lightbox when clicked.
```

- Add = drop a file · Remove = delete it
- `class` sets the tint color of the glass circle and the tag in the lightbox
- Only solved things — no statuses needed

## designs/ — the chronological picture list

One file per picture, named `YYYY-MM-DD-anything.md` (sorts oldest first):

```
image: /images/gallery_11_thumb.webp
# What it was about — shown when hovering the picture
```

Hovering a picture shows its comment in the caption bar at the bottom of the
screen.

## changelog/ (in src/lib/changelog/) — the build log

Iterations, newest first. See its own README.

## Supported markdown

`**bold**`, `*italic*`, `` `code` ``, `[links](https://…)`, `-` lists,
`##` / `###` headings. No HTML.
