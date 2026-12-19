# Pulse/Ripple Effect Pattern

> **Port note.** The code samples and file names below are Svelte, from the original SvelteKit site,
> and are kept as a description of the technique. In the Next.js version the shared glass pipeline is
> `src/lib/webgl/` (shaders, multi-pass renderer, blur), each page's scene code is under
> `src/features/<page>/`, shared chrome is in `src/components/`, and `static/` is `public/`.

Reusable SVG-based pulse effect for interactive elements. Used in project cards and image galleries.

## How It Works

1. **Keyed block** triggers animation on state change
2. **SVG stroke animation** expands outward and fades
3. **Theme color** integration for consistent styling

## Implementation

### State
```svelte
let rippleKey = $state(0);
let themeColor = $derived(
    eclipseState.theme?.glowColor?.replace(/[\d.]+\)$/g, "0.8)") || "rgba(255,255,255,0.8)"
);
```

### Trigger
```js
function handleMouseEnter() {
    rippleKey++;
}
```

### SVG (for lines)
```svelte
<svg class="w-full h-6 absolute left-0 -top-3 overflow-visible">
    {#key rippleKey}
        {#if rippleKey > 0}
            <line x1="0" y1="50%" x2="100%" y2="50%"
                stroke={themeColor} stroke-width="2" class="ripple-out" />
        {/if}
    {/key}
</svg>
```

### SVG (for rectangles/circles)
```svelte
<svg class="absolute inset-0 w-full h-full">
    {#key rippleKey}
        {#if rippleKey > 0}
            <rect x="0" y="0" width="100%" height="100%"
                fill="none" stroke={themeColor} stroke-width="2" class="ripple-rect" />
        {/if}
    {/key}
</svg>
```

### CSS Animations
```css
.ripple-out {
    animation: rippleOut 0.8s cubic-bezier(0.2, 0, 0.2, 1) forwards;
}

@keyframes rippleOut {
    0% { stroke-width: 1; opacity: 0.8; }
    100% { stroke-width: 12; opacity: 0; }
}

.ripple-rect {
    animation: rectRipple 0.8s cubic-bezier(0.2, 0, 0.2, 1) forwards;
}

@keyframes rectRipple {
    0% { stroke-width: 2; opacity: 0.8; }
    100% { stroke-width: 20; opacity: 0; }
}
```

## Variants
- **Line ripple**: Horizontal line expanding vertically (project cards)
- **Rect ripple**: Rectangle border expanding outward (images)
- **Circle ripple**: Circle for buttons (close button)
