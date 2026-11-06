<script>
    import { onMount, onDestroy } from "svelte";
    import { goto } from "$app/navigation";
    import { spring } from "svelte/motion";
    import { fade } from "svelte/transition";
    import { fontState } from "./+layout.svelte";
    import CornerButton from "$lib/components/CornerButton.svelte";
    import { eclipseState } from "$lib/state.svelte.js";

    let isImageLoaded = $state(false);

    let currentFontState = $state({
        family: "'Italiana', serif",
        scale: 1,
        curvedMode: false,
    });
    const unsubscribe = fontState.subscribe((v) => (currentFontState = v));

    onDestroy(unsubscribe);

    let width = $state(0);
    let height = $state(0);
    let mouseX = $state(-1000);
    let mouseY = $state(-1000);
    let hoveredCorner = $state(null);

    // Configuration for the 4 corners
    const scale = 0.8;
    const corners = [
        {
            id: "TL",
            label: "projects",
            route: "/projects",
            src: "/images/NewFrontPage/Highlight_TL_trimmed_web.webp",
            css: "bottom-1/2 right-1/2",
            origin: "origin-bottom-right",
            maskOrigin: "100% 100%",
            dx: 0,
            dy: 0,
        },
        {
            id: "TR",
            label: "about",
            route: "/about",
            src: "/images/NewFrontPage/Highlight_TR_trimmed_web.webp",
            css: "bottom-1/2 left-1/2",
            origin: "origin-bottom-left",
            maskOrigin: "0% 100%",
            dx: 1,
            dy: 0,
        },
        {
            id: "BL",
            label: "gallery",
            route: "/pictures",
            src: "/images/NewFrontPage/Highlight_BL_trimmed_web.webp",
            css: "top-1/2 right-1/2",
            origin: "origin-top-right",
            maskOrigin: "100% 0%",
            dx: 0,
            dy: 1,
        },
        {
            id: "BR",
            label: "contacts",
            route: "/contact",
            src: "/images/NewFrontPage/Highlight_BR_trimmed_web.webp",
            css: "top-1/2 left-1/2",
            origin: "origin-top-left",
            maskOrigin: "0% 0%",
            dx: 1,
            dy: 1,
        },
    ];

    // Store ImageData for hit detection - plain objects to avoid proxy overhead
    let hitMaps = {};
    let cornerElements = $state({});

    // Spring stores for smooth glow movement
    // Spring stores map for independent smooth glow movement per corner
    const cornerGlows = {};
    corners.forEach((c) => {
        cornerGlows[c.id] = {
            x: spring(0, { stiffness: 0.1, damping: 0.25 }),
            y: spring(0, { stiffness: 0.1, damping: 0.25 }),
        };
    });

    // Eclipse Tracking
    let eclipseEl = $state(null);
    let localEclipseX = $state(0);
    let localEclipseY = $state(0);

    // Eclipse State from central store
    let eclipseSrc = $derived(eclipseState.src);
    let currentCornerTheme = $derived(eclipseState.theme);

    // Track if component is mounted to prevent stale updates
    let isMounted = false;

    // Throttle flag for mousemove
    let isThrottled = false;

    function detectHover(x, y) {
        // Skip if not mounted or no hitMaps loaded yet
        if (!isMounted || Object.keys(hitMaps).length === 0) return;

        let found = null;

        for (const corner of corners) {
            const el = cornerElements[corner.id];
            const hitData = hitMaps[corner.id];

            if (!el || !hitData) continue;

            const rect = el.getBoundingClientRect();

            if (
                x >= rect.left &&
                x <= rect.right &&
                y >= rect.top &&
                y <= rect.bottom
            ) {
                // Determine local coordinate in the unscaled image space
                const localX = (x - rect.left) / scale;
                const localY = (y - rect.top) / scale;

                if (
                    localX >= 0 &&
                    localX < hitData.width &&
                    localY >= 0 &&
                    localY < hitData.height
                ) {
                    const index =
                        (Math.floor(localY) * hitData.width +
                            Math.floor(localX)) *
                        4;
                    const alpha = hitData.data[index + 3];
                    if (alpha > 20) {
                        found = corner;
                        cornerGlows[corner.id].x.set(localX);
                        cornerGlows[corner.id].y.set(localY);
                        break;
                    }
                }
            }
        }
        hoveredCorner = found;
    }

    onMount(async () => {
        // Reset state on mount to clear any stale data
        // WARNING: Do NOT reset cornerElements here, as bindings may already be established or in progress.
        hitMaps = {};
        hoveredCorner = null;
        isMounted = true;
        isNavigating = false; // Reset navigation state on return

        // Check if eclipse image is already loaded (cached)
        if (eclipseEl) {
            const img = eclipseEl.querySelector("img");
            if (img && img.complete) {
                isImageLoaded = true;
            }
        }

        const loadPromises = corners.map(async (corner) => {
            const img = new Image();
            img.src = corner.src;
            try {
                if (img.complete && isMounted) {
                    // immediate check
                }
                await img.decode(); // Robustly waits for image to be ready

                // Check if still mounted before updating state
                if (!isMounted) return;

                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0);

                hitMaps[corner.id] = {
                    data: ctx.getImageData(0, 0, img.width, img.height).data,
                    width: img.width,
                    height: img.height,
                };
            } catch (err) {
                console.error("Failed to load hitmap for", corner.id, err);
            }
        });

        await Promise.all(loadPromises);

        // Initial detection only if still mounted
        if (isMounted) {
            detectHover(mouseX, mouseY);
        }
    });

    // Cleanup on destroy to prevent memory leaks and stale state
    onDestroy(() => {
        isMounted = false;
        hitMaps = {};
        cornerElements = {};
        hoveredCorner = null;
    });

    function handleMouseMove(e) {
        // Throttle mousemove to max ~60fps to prevent overloading
        if (isThrottled || isNavigating) return;

        isThrottled = true;
        requestAnimationFrame(() => {
            if (!isMounted) {
                isThrottled = false;
                return;
            }

            mouseX = e.clientX;
            mouseY = e.clientY;
            detectHover(mouseX, mouseY);

            // Track eclipse
            if (eclipseEl) {
                const rect = eclipseEl.getBoundingClientRect();
                localEclipseX = mouseX - rect.left;
                localEclipseY = mouseY - rect.top;
            }

            isThrottled = false;
        });
    }

    let clickedCornerId = $state(null);
    let isNavigating = $state(false);

    function handleClick() {
        if (isNavigating) return;
        if (hoveredCorner) {
            clickedCornerId = hoveredCorner.id;
            isNavigating = true;

            // Wait for animation to be seen before navigating
            setTimeout(() => {
                const target =
                    hoveredCorner.route || `/temp/${hoveredCorner.id}`;
                goto(target);
            }, 100); // Reduced delay for faster navigation
        }
    }
</script>

<svelte:head>
    <title>Pitres — portfolio</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
        href="https://fonts.googleapis.com/css2?family=Italiana&family=Ubuntu:ital,wght@0,300;0,400;0,500;0,700;1,300;1,400;1,500;1,700&display=swap"
        rel="stylesheet"
    />
</svelte:head>

<svelte:window
    bind:innerWidth={width}
    bind:innerHeight={height}
    on:mousemove={handleMouseMove}
    onclick={handleClick}
/>

<div
    class="relative w-full h-screen overflow-hidden bg-black {hoveredCorner
        ? 'cursor-pointer'
        : 'cursor-default'}"
>

    <!-- Center Elements -->
    <div
        class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-1000 ease-in-out"
        class:opacity-0={!isImageLoaded}
        class:opacity-100={isImageLoaded}
    >
        <!-- Curved Labels SVG -->
        <svg
            viewBox="-500 -500 1000 1000"
            class="absolute w-[100vw] h-[100vw] md:w-[800px] md:h-[800px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[60] overflow-visible transition-opacity duration-500 ease-in-out {$fontState.curvedMode
                ? 'opacity-100'
                : 'opacity-0 pointer-events-none'}"
        >
            <defs>
                <!-- Wide Ellipse path parts (Halved size) -->
                <path id="topPath" d="M -320 -50 A 320 200 0 0 1 320 -50" />
                <!-- Bottom path: Reversed direction to keep text upright -->
                <path id="bottomPath" d="M -320 50 A 320 200 0 0 0 320 50" />

                <linearGradient
                    id="svgTopGrad"
                    x1="0%"
                    y1="100%"
                    x2="0%"
                    y2="0%"
                >
                    <stop offset="0%" stop-color="white" />
                    <stop offset="60%" stop-color="rgba(255,255,255,0.8)" />
                    <stop offset="100%" stop-color="rgba(255,255,255,0.4)" />
                </linearGradient>
                <linearGradient
                    id="svgBottomGrad"
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                >
                    <stop offset="0%" stop-color="white" />
                    <stop offset="60%" stop-color="rgba(255,255,255,0.8)" />
                    <stop offset="100%" stop-color="rgba(255,255,255,0.4)" />
                </linearGradient>
            </defs>

            <!-- TOP HEADERS (PROJECTS, WORK) -->
            {#each corners.filter((c) => c.id === "TL" || c.id === "TR") as corner}
                <text
                    fill="url(#svgTopGrad)"
                    font-size={65 * $fontState.scale}
                    letter-spacing={15 * $fontState.tracking}
                    dominant-baseline="text-after-edge"
                    style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); opacity: {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 1
                        : 0}; transition: opacity 500ms cubic-bezier(0.4, 0, 0.2, 1); {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 'view-transition-name: ' +
                          ($fontState.curvedMode ? 'page-header' : 'none') +
                          ';'
                        : ''}"
                >
                    <textPath
                        href="#topPath"
                        startOffset="50%"
                        text-anchor="middle"
                    >
                        {corner.label}
                    </textPath>
                </text>
            {/each}

            <!-- BOTTOM HEADERS (PICTURES, CONTACTS) -->
            {#each corners.filter((c) => c.id === "BL" || c.id === "BR") as corner}
                <text
                    fill="url(#svgBottomGrad)"
                    font-size={65 * $fontState.scale}
                    letter-spacing={15 * $fontState.tracking}
                    dominant-baseline="text-before-edge"
                    style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); opacity: {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 1
                        : 0}; transition: opacity 500ms cubic-bezier(0.4, 0, 0.2, 1); {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 'view-transition-name: ' +
                          ($fontState.curvedMode ? 'page-header' : 'none') +
                          ';'
                        : ''}"
                >
                    <textPath
                        href="#bottomPath"
                        startOffset="50%"
                        text-anchor="middle"
                    >
                        {corner.label}
                    </textPath>
                </text>
            {/each}
        </svg>

        <!-- Top Label (TL/TR) -->
        <div
            class="relative h-[150px] w-full z-40 mb-8 pointer-events-none {$fontState.curvedMode
                ? 'opacity-0'
                : 'opacity-100'} transition-opacity"
        >
            {#each corners.filter((c) => c.id === "TL" || c.id === "TR") as corner}
                <h1
                    class="home-page-title absolute bottom-0 left-0 right-0 mx-auto w-fit text-center text-5xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl bg-gradient-to-t from-white via-white/80 to-white/40 bg-clip-text text-transparent transition-opacity duration-500 ease-in-out"
                    style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); opacity: {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 1
                        : 0}; {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 'view-transition-name: ' +
                          (!$fontState.curvedMode ? 'page-header' : 'none') +
                          ';'
                        : ''}"
                >
                    {corner.label}
                </h1>
            {/each}
        </div>

        <div
            class="relative z-10"
            bind:this={eclipseEl}
            style="view-transition-name: eclipse-image;"
        >
            <img
                src={eclipseSrc}
                alt="Eclipse"
                onload={() => (isImageLoaded = true)}
                class="block h-[400px] max-h-[90vh] max-w-[90vw] object-contain"
            />
            <!-- Eclipse Glow -->
            <div
                class="absolute inset-0 pointer-events-none mix-blend-plus-lighter"
                style="
                    mix-blend-mode: plus-lighter;
                    background: radial-gradient(
                        circle at 
                        {localEclipseX}px 
                        {localEclipseY}px, 
                        rgba(255, 100, 100, 0.025) 0%, 
                        transparent 450px
                    );
                    -webkit-mask-image: url({eclipseSrc});
                    mask-image: url({eclipseSrc});
                    -webkit-mask-size: 100% 100%;
                     mask-size: 100% 100%;
                "
            ></div>
        </div>

        <!-- Bottom Label (BL/BR) -->
        <div
            class="relative h-[150px] w-full z-40 mt-8 pointer-events-none {$fontState.curvedMode
                ? 'opacity-0'
                : 'opacity-100'} transition-opacity"
        >
            {#each corners.filter((c) => c.id === "BL" || c.id === "BR") as corner}
                <h1
                    class="home-page-title absolute top-0 left-0 right-0 mx-auto w-fit text-center text-5xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent transition-opacity duration-500 ease-in-out"
                    style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); opacity: {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 1
                        : 0}; {(hoveredCorner &&
                        hoveredCorner.id === corner.id) ||
                    clickedCornerId === corner.id
                        ? 'view-transition-name: ' +
                          (!$fontState.curvedMode ? 'page-header' : 'none') +
                          ';'
                        : ''}"
                >
                    {corner.label}
                </h1>
            {/each}
        </div>
    </div>

    <!-- Interactive Corners -->
    {#each corners as corner}
        <div
            bind:this={cornerElements[corner.id]}
            class="absolute {corner.css} {corner.origin} z-30 transition-all duration-700 ease-in-out pointer-events-none"
            style="transform: scale({scale}); opacity: {(hoveredCorner &&
            hoveredCorner.id === corner.id
                ? 0.5
                : 0) * currentCornerTheme.opacity};"
        >
            <CornerButton
                {corner}
                {scale}
                {currentCornerTheme}
                isHovered={hoveredCorner && hoveredCorner.id === corner.id}
                glowX={cornerGlows[corner.id].x}
                glowY={cornerGlows[corner.id].y}
            />
        </div>
    {/each}

    <nav class="mobile-home-nav" aria-label="Primary navigation">
        {#each corners as corner}
            <a
                class="mobile-home-link mobile-home-link--{corner.id}"
                href={corner.route}
            >
                {corner.label}
            </a>
        {/each}
    </nav>
</div>

<style>
    :global(body) {
        margin: 0;
        background: black;
        /* overflow: hidden; - Removed to prevent scroll clipping on other pages */
    }

    /* Mobile homepage titles intentionally use the whole available horizontal span. */
    @media (max-width: 639px) {
        .mobile-home-nav {
            position: absolute;
            inset: max(1rem, env(safe-area-inset-top)) 1rem
                max(1rem, env(safe-area-inset-bottom));
            z-index: 80;
            display: grid;
            grid-template-columns: 1fr 1fr;
            grid-template-rows: 1fr 1fr;
            pointer-events: none;
        }

        .mobile-home-link {
            display: flex;
            align-items: center;
            min-height: 44px;
            box-sizing: border-box;
            color: rgba(255, 255, 255, 0.86);
            font-family: var(--heading-font, "Italiana", serif);
            font-size: clamp(1rem, 4.8vw, 1.35rem);
            letter-spacing: 0.08em;
            line-height: 1;
            text-decoration: none;
            text-shadow: 0 2px 18px rgba(0, 0, 0, 0.95);
            pointer-events: auto;
        }

        .mobile-home-link--TL,
        .mobile-home-link--TR {
            align-self: start;
        }

        .mobile-home-link--BL,
        .mobile-home-link--BR {
            align-self: end;
        }

        .mobile-home-link--TR,
        .mobile-home-link--BR {
            justify-self: end;
            justify-content: flex-end;
            text-align: right;
        }

        .home-page-title {
            box-sizing: border-box;
            width: calc(100vw - 14px);
            max-width: calc(100vw - 14px);
            margin-right: auto;
            margin-left: auto;
            padding: 30px 0;
            font-size: clamp(2.25rem, 15vw, 5.5rem);
            line-height: 0.8;
            letter-spacing: 0.015em !important;
            transform: none !important;
            white-space: nowrap;
        }
    }

    @media (min-width: 640px) {
        .mobile-home-nav {
            position: absolute;
            inset: 1rem;
            z-index: 80;
            pointer-events: none;
        }

        .mobile-home-link {
            position: absolute;
            color: transparent;
            font-family: var(--heading-font, "Italiana", serif);
            font-size: 1.25rem;
            letter-spacing: 0.08em;
            line-height: 1;
            text-decoration: none;
            pointer-events: none;
        }

        .mobile-home-link--TL { top: 0; left: 0; }
        .mobile-home-link--TR { top: 0; right: 0; }
        .mobile-home-link--BL { bottom: 0; left: 0; }
        .mobile-home-link--BR { right: 0; bottom: 0; }

        .mobile-home-link:focus-visible {
            color: rgba(255, 255, 255, 0.95);
            outline: 1px solid rgba(255, 255, 255, 0.7);
            outline-offset: 0.45rem;
            text-shadow: 0 2px 18px #000;
        }
    }
</style>
