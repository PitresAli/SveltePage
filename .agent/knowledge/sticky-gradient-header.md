# Sticky Gradient Header Pattern

> **Port note.** The code samples and file names below are Svelte, from the original SvelteKit site,
> and are kept as a description of the technique. In the Next.js version the shared glass pipeline is
> `src/lib/webgl/` (shaders, multi-pass renderer, blur), each page's scene code is under
> `src/features/<page>/`, shared chrome is in `src/components/`, and `static/` is `public/`.

A polished sticky header pattern that features a frosted glass effect (backdrop blur) and a seamless gradient fade-out at the bottom, eliminating harsh border lines while maintaining content readability.

## Features
- **Sticky Positioning**: Stays at the top of the viewport.
- **Frosted Glass**: Uses `backdrop-filter: blur(20px)` for a premium feel.
- **Gradient Fade**: A pure CSS `::after` pseudo-element creates a smooth transition from the header to the content below.
- **Responsive Layout**: Adapts to mobile and desktop widths.

## Implementation

### HTML Structure
The header contains a wrapper for content (Logo, Back Button, etc.) to ensure proper centering and max-width constraints.

```svelte
<!-- Header Section -->
<header class="page-header">
    <div class="header-content">
        <!-- Back Button Wrapper (allows for color filtering) -->
        <div class="back-btn-wrapper">
            <BackButton href="/projects" />
        </div>
        
        <!-- Logo or Header Text -->
        <img src={projectData.logoSrc} alt="Project Logo" class="project-logo" />
    </div>
</header>
```

### CSS Styling

The key magic happens in the `.page-header` and `.page-header::after` styles.

```css
/* Sticky Header Container */
.page-header {
    position: sticky;
    top: 0;
    z-index: 100;
    
    /* Frosted Glass Effect */
    background: rgba(255, 255, 255, 0.95); /* Adjust opacity for glass strength */
    backdrop-filter: blur(20px);
    
    /* Subtle border for definition */
    border-bottom: 1px solid rgba(0, 0, 0, 0.06);
    
    padding: 20px 32px;
}

/* The Gradient Fade-Out Trick */
.page-header::after {
    content: "";
    position: absolute;
    bottom: -60px; /* Height of the fade zone */
    left: 0;
    right: 0;
    height: 60px;
    
    /* Gradient matches header background color to transparent */
    background: linear-gradient(
        to bottom,
        rgba(255, 255, 255, 0.95) 0%,
        rgba(255, 255, 255, 0) 100%
    );
    pointer-events: none; /* Allow clicking through the fade area */
}

/* Content Layout */
.header-content {
    max-width: 1400px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center; /* Center logo, can be space-between */
    gap: 48px;
}

/* Utility: Force Back Button to Black (if needed) */
.back-btn-wrapper {
    filter: brightness(0) contrast(6.5);
}

.project-logo {
    height: 53px; /* Fixed height for consistency */
    width: auto;
    filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.1));
}
```

## Dark Mode Variation

To adapt this for a dark-themed page, simply invert the colors:

```css
.page-header {
    background: rgba(0, 0, 0, 0.95);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.page-header::after {
    background: linear-gradient(
        to bottom,
        rgba(0, 0, 0, 0.95) 0%,
        rgba(0, 0, 0, 0) 100%
    );
}

/* Invert Content Filters if necessary */
.back-btn-wrapper {
    filter: none; /* Default white back button */
}
```
