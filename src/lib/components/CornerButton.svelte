<script>
    export let corner; // The corner data object
    export let scale; // The global scale factor
    export let currentCornerTheme; // The active theme
    export let isHovered; // Boolean: is this specific corner hovered?
    export let glowX; // Spring store for X
    export let glowY; // Spring store for Y
</script>

<!-- The visible image -->
<img
    src={corner.src}
    alt={corner.id}
    draggable="false"
    oncontextmenu={(e) => e.preventDefault()}
    class="block transition-all duration-700 ease-in-out pointer-events-none select-none"
    style="filter: {currentCornerTheme.filter}; -webkit-mask-image: radial-gradient(circle at {corner.maskOrigin}, black 10%, transparent {currentCornerTheme.maskStop}); mask-image: radial-gradient(circle at {corner.maskOrigin}, black 10%, transparent {currentCornerTheme.maskStop}); -webkit-touch-callout: none;"
/>

<!-- The Glow Effect -->
<div
    class="absolute inset-0 pointer-events-none mix-blend-plus-lighter transition-opacity duration-700 ease-in-out"
    style="
        opacity: {isHovered ? 1 : 0};
        mix-blend-mode: plus-lighter;
        background: radial-gradient(
            circle at 
            {$glowX}px 
            {$glowY}px, 
            {currentCornerTheme.glowColor} 0%, 
            transparent {currentCornerTheme.glowSize / scale}px
        );
        -webkit-mask-image: url({corner.src});
        mask-image: url({corner.src});
        -webkit-mask-size: 100% 100%;
            mask-size: 100% 100%;
    "
></div>
