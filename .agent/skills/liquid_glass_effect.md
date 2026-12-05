# Skill: Liquid Glass WebGL Effect

> **Port note.** The code samples and file names below are Svelte, from the original SvelteKit site,
> and are kept as a description of the technique. In the Next.js version the shared glass pipeline is
> `src/lib/webgl/` (shaders, multi-pass renderer, blur), each page's scene code is under
> `src/features/<page>/`, shared chrome is in `src/components/`, and `static/` is `public/`.

## What it is
A multi-pass WebGL2 renderer that turns any image into a convincing liquid/glass material.
It lives in `src/lib/components/LiquidGlass.svelte` (circle mode) and
`src/lib/components/OrganicGlass.svelte` (Voronoi / organic cell mode).

## Pipeline — 3 GPU passes

```
Image Texture
    │
    ▼
[Pass 1] Vertical Gaussian Blur → FBO_vBlur
    │
    ▼
[Pass 2] Horizontal Gaussian Blur → FBO_hBlur
    │
    ▼
[Pass 3] Main composite (glass shader) → Screen Canvas
```

The blur FBO stores a soft version of the image used for:
- Frosted-glass background fill (deep inside the shape)
- Chromatic dispersion offset sampling near the edge

## Shape SDF (Signed Distance Field)
The glass shape is defined entirely by an SDF in the main fragment shader.

### Circle mode (`mainFragmentShader`)
```glsl
float sdf = length(uv - 0.5) - u_maskRadius;
float aa  = smoothstep(0.002, -0.002, sdf);
```

### Polygon mode (`mainFragmentShaderPolygon`)
Uses `sdRoundedPolygon()` — a standard polygon SDF with a `k`-smoothed
corner rounding applied via `smin()` in squared distance space (k≈2000).
Vertices are in **pixel space** (not UV).
Corner radius subtracted at end: `sdPolygon(p) - cornerRadius`.

### Organic Voronoi mode (`mainFragmentShaderOrganicVoronoi`)
Instead of a hard polygon, the boundary is defined by the Voronoi relation
between a set of centers — the cell this canvas belongs to is inside when
`(distToThis - distToOthers) * 0.5 + gap*0.5 < 0`.
Uses `smin()` for smooth, organic blob-like blending between cells.
Input: `u_allCenters[]`, `u_thisCellIndex`, `u_boundsOffset`, `u_gap`, `u_smoothness`.

## Key Visual Layers (applied in order inside main shader)

### 1. Snell's Law Edge Refraction
```glsl
// depth = -sdf (pixels inside shape)
// thickness = u_refThickness (band width at edge where refraction happens)
if (depth > 0.0 && depth < thickness) {
    float ratio = 1.0 - depth / thickness;
    float thetaI = asin(pow(ratio, 2.0));
    float thetaT = asin(sin(thetaI) / u_refFactor);
    edgeFactor = -tan(thetaT - thetaI);
}
```
`edgeFactor` drives how far UVs are shifted outward — making the edge
bend light like real glass.

### 2. Chromatic Dispersion
Per-channel UV offsets give RGB color splitting at the edge:
```glsl
vec2 offset = -normal * edgeFactor * 0.25;
R_uv = baseUV + offset * (1.0 - u_dispersionR * dispFactor);
G_uv = baseUV + offset * (1.0 - u_dispersionG * dispFactor);
B_uv = baseUV + offset * (1.0 - u_dispersionB * dispFactor);
```
Typical values: dispR = -0.1, dispG = -0.1, dispB = -0.1.

### 3. Blur Mix
Inside the edge band: sharp image is dominant.
Deep inside (edgeFactor==0): blurred texture fills the glass for the frosted look.

### 4. Fresnel Reflection
Adds white rim light at grazing angles using `dot(normal3D, viewDir)`:
```glsl
float fres = pow(1.0 - NdotV, 2.0);
fres = smoothstep(1.0 - u_fresnelHardness, 1.0, fres);
tintedColor.rgb += fres * u_fresnelFactor;
```

### 5. Glare (angle-dependent highlight)
A bright streak from a simulated light source at a configurable angle.
Controlled by `u_glareAngle`, `u_glareFactor`, `u_glareConvergence`.

### 6. Hover Highlight
On hover, tint alpha increases and the shine ring brightens:
```glsl
shineColor.r += shine * 0.32 * u_hovered;
shineColor.g += shine * 0.22 * u_hovered;
```
`u_hovered` transitions 0→1 over ~12 frames (lerp factor 0.08).

### 7. Transition (entrance animation)
`u_transition` (0→1) fades the whole glass effect in after the image loads.

## Canvas sizing
- Circle mode: canvas is **square**, min(containerW, containerH).
- Polygon/Organic mode: canvas is **full container size** (width × height).
- DPR applied: `canvas.width = Math.round(pixelSize * devicePixelRatio)`.

## Coordinate spaces
- UV (0..1) — fragment shader input
- Pixel space — multiply UV by `u_resolution`; used for polygon vertices
- Global pixel space (Organic) — add `u_boundsOffset` to convert from
  local canvas space to the global layout coordinate system

## How to adapt for SVG petals

### Problem
The SVG petal paths live in a `viewBox="0 0 800 800"` SVG. Each petal is a
bezier curve shape. The liquid glass component needs:
1. A bounding-box HTML element to size its canvas
2. A set of polygon vertex points in **pixel space** on that canvas

### Solution approach
For each petal `i`:
1. Sample the petal bezier outline at N points (e.g. 16–24), producing
   `(x, y)` coordinates in SVG viewBox units.
2. Map them through the same transform that `.pie-wrap` applies
   (`scale(sX, sY)` from SVG center 400,400 to screen center):
   ```
   screenX = containerCenterX + (svgX - 400) * sX
   screenY = containerCenterY + (svgY - 400) * sY
   ```
3. Subtract the canvas bounding-box top-left to get canvas-local coords.
4. Pass as `polygonVertices` and use `LiquidGlass` with `shapeMode='polygon'`.

### Canvas placement
Position a `<canvas>` element inside the `.container` with:
```css
position: absolute;
top: 0; left: 0;
width: 100%; height: 100%;
pointer-events: none; /* let SVG handle interaction */
```
The canvas renders transparent pixels outside the petal SDF,
so underlying SVG image is replaced by the glass-rendered version.

## Default settings (from glassSettings.svelte.js)
| Param | Default | Effect |
|-------|---------|--------|
| refThickness | 29.5 | px band at edge where Snell refraction applies |
| refFactor | 1.27 | IOR (1.0 = no bend, 1.5 = water-like) |
| dispersionR/G/B | -0.1 | per-channel UV split |
| baseDispersion | 0.0 | blur-to-sharp ratio at rest |
| hoverDispersion | 1.6 | blur ratio on hover (more frosted) |
| blurRadius | 1 px | Gaussian blur kernel radius |
| fresnelFactor | 0.6 | rim light strength |
| fresnelHardness | 0.76 | sharpness of rim falloff |
| glareFactor | 2.0 | glare streak intensity |
| glareAngle | -0.79 rad | light source direction |
| shineStrength | 0.2 | edge shine ring |
| tintA | 0.2 | warm orange tint opacity over image |
