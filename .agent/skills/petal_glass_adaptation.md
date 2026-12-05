# Skill: Petal Liquid Glass Adaptation

> **Port note.** The code samples and file names below are Svelte, from the original SvelteKit site,
> and are kept as a description of the technique. In the Next.js version the shared glass pipeline is
> `src/lib/webgl/` (shaders, multi-pass renderer, blur), each page's scene code is under
> `src/features/<page>/`, shared chrome is in `src/components/`, and `static/` is `public/`.

## Overview
This skill describes the exact implementation strategy for applying the
WebGL liquid glass effect (and the smooth rounded-edge transition) to the
8 rose-petal shapes in `RadialProcessWheel.svelte`.

## Architecture

### Layer stack (per petal)
```
SVG <image>          ← raw photo, scaled & clipped to petal shape
  ↕  (replaced by)
HTML <canvas>        ← WebGL liquid glass, transparent outside petal SDF
  ↕  (overlaid by)
SVG path            ← interaction hit-test ONLY, fill=none
```

The key insight: the SVG `<image>` clip is REPLACED by a WebGL canvas
that is absolutely positioned, and the canvas's fragment shader clips itself
via the petal SDF. The SVG `<clipPath>` on the image node is removed.

### Component: `PetalGlass.svelte`
A new component wrapping `LiquidGlass.svelte` (polygon mode) that:
1. Receives petal vertex points (in canvas pixels)
2. Sets up LiquidGlass with `shapeMode='polygon'`
3. Adds the rounded-edge CSS transition on hover
4. Handles its own WebGL lifecycle

## Coordinate transform: SVG → Canvas pixels

The SVG uses `viewBox="0 0 800 800"` and the `.pie-wrap` div applies
`transform: scale(sX, sY)` centered at `(400, 400)` in SVG coords,
which maps to the center of the `.container` div on screen.

Given:
- `containerRect` = bounding rect of `.container`
- `sX`, `sY` = current scale factors
- SVG center in screen space = `(containerRect.left + containerRect.width/2, containerRect.top + containerRect.height/2)`

For any SVG point `(svgX, svgY)`:
```js
const screenX = containerCX + (svgX - 400) * sX;
const screenY = containerCY + (svgY - 400) * sY;
const canvasX  = screenX - canvasRect.left;
const canvasY  = screenY - canvasRect.top;
```

## Sampling the petal bezier outline

The petal shape is defined by `petalPath(i)` which returns 4 cubic bezier
segments. To convert to a polygon for the glass SDF, sample N=20 points
evenly across the bezier path using `SVGPathElement.getPointAtLength()`:

```js
function samplePetalPolygon(svgEl, pathD, N = 20) {
    // Create a temporary path element
    const tmpPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tmpPath.setAttribute('d', pathD);
    svgEl.appendChild(tmpPath); // must be in DOM for getPointAtLength
    const total = tmpPath.getTotalLength();
    const pts = [];
    for (let k = 0; k < N; k++) {
        const pt = tmpPath.getPointAtLength((k / N) * total);
        pts.push(pt.x, pt.y); // SVG viewBox coords
    }
    svgEl.removeChild(tmpPath);
    return pts; // flat [x0,y0, x1,y1, ...]
}
```

Then transform each point to canvas pixel space using the formula above.
Pass the resulting flat array as `polygonVertices` to `LiquidGlass`.

## Canvas setup

The canvas is a sibling of `.pie-wrap` inside `.container`:
```html
<div class="container">
    <div class="pie-wrap" style:transform="scale({sX},{sY})">
        <!-- SVG petals — image nodes removed, overlays only -->
    </div>
    <!-- 8 WebGL canvases, one per petal -->
    {#each processSteps as step, i}
        <PetalGlass
            imageSrc={step.images[0]}
            isHovered={hoveredSlice === i}
            petalIndex={i}
            {sX} {sY}
            {containerRef}
            {svgRef}
        />
    {/each}
</div>
```

Each `PetalGlass` positions its canvas to fill `.container`:
```css
position: absolute;
inset: 0;
pointer-events: none;
```

This way all 8 canvases are full-size and stacked, each only drawing inside
its own petal's SDF.

## Rounded edge transition (the "radius" effect)

In `src/routes/pictures/+page.svelte`, the `radiusTransition` function
animates border-radius from 600px → 0px on the lightbox image using
a Svelte custom transition:

```js
function radiusTransition(node, { duration }) {
    return {
        duration,
        css: (t) => {
            const eased = quintOut(t);
            const radius = Math.round(600 * (1 - eased));
            return `border-radius: ${radius}px;`;
        }
    };
}
```

For the petals, the "radius" effect means the `cornerRadius` uniform
passed to the polygon SDF shader. A larger cornerRadius rounds the polygon
corners more aggressively. We animate it on hover:
- Rest: `cornerRadius = 8` (slightly rounded tips only)
- Hover: `cornerRadius = 28` (softer, more liquid-glass-like rounding)

This is passed as a prop to `LiquidGlass` and triggers a re-render.

Additionally, the Fresnel effect creates a natural "liquid edge" illusion —
the edge appears curved and glowing, like looking at a glass bead.

## Hover glow
On hover, two things change:
1. `isHovered = true` → shader lerps `u_hovered` to 1.0 → warm tint and shine increase
2. `cornerRadius` increases → softer glass edges
3. CSS `filter: brightness(1.08)` on the canvas element (matches VoronoiGallery behavior)

## Performance considerations
- 8 WebGL canvases × multi-pass pipeline = significant GPU cost
- Use `IntersectionObserver` to pause animation when off-screen (already in LiquidGlass)
- Use `resolvedQuality = 'medium'` for petals (not 'auto') to cap blur radius
- Only animate (run rAF loop) when hovered or transitioning in — else idle
- Share the blur FBO? Not possible with separate GL contexts, but canvas size
  is small (matches viewport portion the petal occupies) so this is ok

## Pitfalls
1. **SVG scale vs screen scale**: The `.pie-wrap` has `transform: scale(sX, sY)`
   which is a CSS transform, not applied by SVG viewBox. `getPointAtLength()`
   returns SVG viewBox coordinates. Always apply sX/sY manually to convert.
2. **Y-axis flip**: SVG Y increases downward, which matches screen coords.
   The shader already accounts for this with `vec2(uv.x, 1.0 - uv.y)`.
3. **Reactive sX/sY**: When window resizes, sX/sY change. This invalidates
   the polygon vertex positions. Use `$effect` to recompute vertices when
   `sX`, `sY`, or `containerRef.getBoundingClientRect()` change.
4. **`getPointAtLength` requires DOM**: Must sample paths inside `onMount`
   or after the SVG is painted. Use a reactive effect gated on `mounted`.
5. **Canvas z-index**: Must be above the SVG image layer (z-index > 1) but
   below the SVG interaction paths (which are invisible anyway).
