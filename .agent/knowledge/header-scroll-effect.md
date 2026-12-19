# Header Scroll Effect Pattern

> **Port note.** The code samples and file names below are Svelte, from the original SvelteKit site,
> and are kept as a description of the technique. In the Next.js version the shared glass pipeline is
> `src/lib/webgl/` (shaders, multi-pass renderer, blur), each page's scene code is under
> `src/features/<page>/`, shared chrome is in `src/components/`, and `static/` is `public/`.

Sticky header that fades in with quadratic easing when scrolling past the original header.

## How It Works

1. **Track scroll position** and original header position
2. **Show sticky header** when scrolled past original
3. **Quadratic opacity falloff** for smooth fade-in

## Implementation

### State
```svelte
let scrollY = $state(0);
let headerElement = $state(null);
let originalHeaderBottom = $state(0);
let showStickyHeader = $state(false);
let stickyOpacity = $state(0);
```

### OnMount Setup
```js
onMount(() => {
    if (headerElement) {
        const rect = headerElement.getBoundingClientRect();
        originalHeaderBottom = rect.bottom + window.scrollY;
    }

    const handleScroll = () => {
        scrollY = window.scrollY;
        updateStickyHeader();
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
});
```

### Update Function
```js
function updateStickyHeader() {
    if (scrollY > originalHeaderBottom) {
        showStickyHeader = true;
        const progressBeyond = scrollY - originalHeaderBottom;
        const maxProgress = 150;
        const t = Math.min(progressBeyond / maxProgress, 1);
        stickyOpacity = t * t; // Quadratic easing
    } else {
        showStickyHeader = false;
        stickyOpacity = 0;
    }
}
```

### HTML Structure
```svelte
<!-- Bind original header -->
<header bind:this={headerElement}>
    <BackButton />
    <h1>PAGE TITLE</h1>
</header>

<!-- Sticky header (conditional) -->
{#if showStickyHeader}
    <div class="sticky-header" style="opacity: {stickyOpacity};">
        <div class="sticky-header-content">
            <div class="back-button-sticky"><BackButton /></div>
            <h1 class="sticky-title">PAGE TITLE</h1>
        </div>
        <div class="sticky-shadow"></div>
    </div>
{/if}
```

### CSS
```css
.sticky-header {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 100;
    pointer-events: none;
}

.sticky-header-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 12px 24px;
    background: black;
    pointer-events: auto;
}

.back-button-sticky {
    transform: scale(0.7);
}

.sticky-title {
    font-size: 1.5rem;
    font-weight: bold;
    background: linear-gradient(to top, white, rgba(255,255,255,0.7));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    text-transform: uppercase;
    font-family: var(--heading-font, "Italiana", serif);
    letter-spacing: 0.1em;
}

.sticky-shadow {
    height: 40px;
    background: linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.4) 50%, transparent 100%);
    pointer-events: none;
}
```
