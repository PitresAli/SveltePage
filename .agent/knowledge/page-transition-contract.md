# Shared page transition contract

All route changes use the single transition owned by `NavigationProvider` in
`src/components/navigation.tsx`, mounted once in `src/app/layout.tsx`:

1. Cover the current route over 400 ms.
2. Mount the destination behind black.
3. Hold black for 300 ms.
4. Reveal the complete destination over 900 ms.

The durations are the constants at the top of `navigation.tsx`, mirrored by the
`.navigation-cover` rules in `src/app/globals.css`.

Do not add route-specific navigation overlays or competing page fades. Link
between pages with `<SiteLink>` or `useNavigation().navigate()`. A route that
needs fonts, decoded images, canvas content, or a first WebGL frame before
reveal calls `usePageReady(ready)` and passes `true` only after the first
complete renderable frame. The provider has a five-second safety timeout so a
failed asset cannot trap users.

Large secondary assets may continue to appear after the page reveal, but they
must start hidden, wait until every required texture is decoded and applied,
then fade in as a complete composite. When a WebGL canvas is copied into another
canvas, propagate numeric reveal progress into the destination draw; CSS opacity
on the source canvas is not included by `drawImage`.
