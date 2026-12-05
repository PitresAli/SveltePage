# New page content and interaction checklist

Use this checklist for new pages and any interaction that reads editable text,
media, items, or settings.

- [ ] Identify the page collection or singleton where the content belongs.
- [ ] Define stable item identity, required fields, optional fields, types,
      allowed values, and sort/order behavior.
- [ ] Choose explicit defaults and explain what happens when an optional field
      is missing or an item is removed.
- [ ] Keep interaction logic in the React components. Store only bounded values that the
      renderer already supports.
- [ ] Add or update the JSON starter record and CMS schema in the same change
      as the component/route.
- [ ] Add media fields only when the current renderer can display that media
      type; include upload previews and useful labels.
- [ ] Make supported repeated content addable, editable, removable, and
      reorderable from the CMS.
- [ ] Import through a small content adapter and normalize missing or malformed
      optional fields before rendering.
- [ ] Preview the route locally with a normal record, an item with optional
      fields omitted, and an added/reordered item.
- [ ] Review the changed JSON and media paths before saving or publishing.
- [ ] Update `new-project-and-page-integration.md` if the page kind, route
      mapping, or editor workflow changed.

## Bounded interaction example

For an image-grid interaction, the CMS can manage the image list and bounded
settings such as corner radius, hover depth, and seam blend. It may select one
of a fixed set of modes such as `grid` or `carousel`, if both already exist in
the renderer. The React component continues to own click handling, animation,
keyboard input, and rendering. The content cannot provide a script or a new
component name.
