# Shared page transition contract

All route changes use the single transition owned by `src/routes/+layout.svelte`
and `PageNavigationLoader.svelte`:

1. Cover the current route over 400 ms.
2. Mount the destination behind black.
3. Hold black for 300 ms.
4. Reveal the complete destination over 400 ms.

Do not add route-specific navigation overlays or competing page fades. A route
that needs fonts, decoded images, canvas content, or a first WebGL frame before
reveal must put `data-navigation-ready` on its root element. Set it to `true`
only after the first complete renderable frame and dispatch `sveltepage:ready`.
The layout has a five-second safety timeout so a failed asset cannot trap users.

Large secondary assets may continue to appear after the page reveal, but they
must start hidden, wait until every required texture is decoded and applied,
then fade in as a complete composite. When a WebGL canvas is copied into another
canvas, propagate numeric reveal progress into the destination draw; CSS opacity
on the source canvas is not included by `drawImage`.
