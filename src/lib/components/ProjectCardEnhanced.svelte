<script>
    import { onMount } from "svelte";
    import { eclipseState } from "$lib/state.svelte.js";
    import Spinner from "$lib/components/loaders/Spinner.svelte";

    let { title, description, year, images = [] } = $props();

    // Theme color derivation for consistent glow/ripples
    let themeColor = $derived(
        eclipseState.theme?.glowColor?.replace(/[\d.]+\)$/g, "0.8)") || "white",
    );
    let themeColorLow = $derived(
        eclipseState.theme?.glowColor?.replace(/[\d.]+\)$/g, "0.4)") ||
            "rgba(255,255,255,0.4)",
    );

    // Create a safe ID slug from title
    const slug = $derived(
        title
            .toLowerCase()
            .replace(/\s+/g, "-")
            .replace(/[^\w-]/g, ""),
    );

    // Image carousel state
    let currentImageIndex = $state(0);
    let nextImageIndex = $state(1);
    let isTransitioning = $state(false);
    let slideDirection = $state("left");
    let carouselInterval;

    // Interaction state
    let isHovered = $state(false);
    let rippleKey = $state(0);
    let clickRippleKey = $state(0);

    let cardMouseX = $state(-1000);
    let cardMouseY = $state(-1000);
    let spotlightX = $state(0);
    let spotlightY = $state(0);
    let cardEl = $state(null);
    let textGroupEl = $state(null);

    onMount(() => {
        if (images.length > 1) {
            setTimeout(() => startCarousel(), Math.random() * 5000);
        }

        return () => {
            if (carouselInterval) clearInterval(carouselInterval);
        };
    });

    let initialLoaded = $state(false);

    function handleInitialLoad() {
        initialLoaded = true;
    }

    function startCarousel() {
        const getInterval = () => 8000 + Math.random() * 4000;

        const schedule = () => {
            carouselInterval = setTimeout(() => {
                const dir = Math.random() > 0.5 ? "left" : "right";

                let next = Math.floor(Math.random() * images.length);
                while (next === currentImageIndex && images.length > 1) {
                    next = Math.floor(Math.random() * images.length);
                }

                // Preload before transitioning
                const img = new Image();
                img.src = images[next];
                img.onload = () => {
                    slideDirection = dir;
                    nextImageIndex = next;
                    isTransitioning = true;

                    setTimeout(() => {
                        currentImageIndex = next;
                        isTransitioning = false;
                        schedule();
                    }, 1000);
                };
                img.onerror = () => {
                    // Skip if fails
                    schedule();
                };
            }, getInterval());
        };

        schedule();
    }

    function handleMouseEnter() {
        if (isHovered) return;
        isHovered = true;
        rippleKey++;
    }

    function handleMouseMove(e) {
        if (!cardEl) return;
        const rect = cardEl.getBoundingClientRect();
        cardMouseX = e.clientX - rect.left;
        cardMouseY = e.clientY - rect.top;

        if (textGroupEl) {
            const tRect = textGroupEl.getBoundingClientRect();
            spotlightX = e.clientX - tRect.left;
            spotlightY = e.clientY - tRect.top;
        }
    }

    function handleMouseLeave() {
        isHovered = false;
        // Move glow off-screen
        cardMouseX = -1000;
        cardMouseY = -1000;
    }

    function handleClick(e) {
        clickRippleKey++;
    }
</script>

<a
    href="/projects/{title}"
    class="project-card block group"
    bind:this={cardEl}
    onmouseenter={handleMouseEnter}
    onmousemove={handleMouseMove}
    onmouseleave={handleMouseLeave}
    onclick={handleClick}
>
    <!-- Main Card Container -->
    <article class="card-container relative w-full">
        <!-- Background Cursor Glow (Large, Grey, Light) -->
        <div
            class="absolute inset-0 pointer-events-none z-0 transition-opacity duration-700"
            style="
                opacity: {isHovered ? 1 : 0};
                background: radial-gradient(
                    circle at {cardMouseX}px {cardMouseY}px, 
                    rgba(255, 255, 255, 0.05) 0%, 
                    transparent 450px
                );
            "
        ></div>

        <!-- --- TEXT CONTENT --- -->
        <div class="text-container mx-auto text-center py-8 px-6 relative z-10">
            <div
                class="relative flex justify-center items-center mb-4 min-h-[4rem]"
                bind:this={textGroupEl}
            >
                <!-- Background Year (Ghost Text with Spotlight & Ring Shine) -->
                <span
                    class="absolute text-[2.5rem] md:text-[4.1rem] font-extralight italic tabular-nums select-none pointer-events-none -z-10 transition-opacity duration-700"
                    class:opacity-100={isHovered}
                    class:opacity-0={!isHovered}
                    style="
                        color: transparent;
                        -webkit-background-clip: text;
                        background-clip: text;
                        background-image: radial-gradient(
                            circle at {spotlightX}px {spotlightY}px, 
                            transparent 10%, 
                            {eclipseState.theme?.glowColor?.replace(
                        /[\d.]+\)$/g,
                        '0.5)',
                    ) || 'rgba(255,255,255,0.5)'} 50%, 
                            transparent 90%
                        );
                        -webkit-mask-image: radial-gradient(circle at {spotlightX}px {spotlightY}px, white 0%, rgba(255,255,255,0.3) 150px);
                        mask-image: radial-gradient(circle at {spotlightX}px {spotlightY}px, white 0%, rgba(255,255,255,0.3) 150px);
                    "
                >
                    {year}
                </span>

                <!-- Foreground Title -->
                <h3
                    class="text-2xl md:text-3xl font-medium text-white group-hover:text-white/90 transition-colors duration-300 relative z-10"
                >
                    {title}
                </h3>
            </div>
            <p
                class="text-white/40 text-sm md:text-base leading-relaxed line-clamp-2"
            >
                {description}
            </p>
        </div>

        <!-- --- SEPARATOR WITH RIPPLES --- -->
        <div
            class="separator-container relative w-full h-px pointer-events-none mb-8 z-50"
            style="
                -webkit-mask-image: linear-gradient(to right, transparent 0%, black 25%, black 75%, transparent 100%);
                mask-image: linear-gradient(to right, transparent 0%, black 25%, black 75%, transparent 100%);
                transform: translateZ(0);
            "
        >
            <!-- Static Base Line (Div for rendering stability) -->
            <div
                class="absolute top-0 left-0 w-full h-[1.5px] bg-white opacity-60"
            ></div>

            <svg
                class="w-full h-6 absolute left-0 -top-3 overflow-visible px-4"
            >
                <g>
                    <!-- Base line removed, using div above -->

                    <!-- Hover Ripple -->
                    {#key rippleKey}
                        {#if rippleKey > 0}
                            <line
                                x1="0"
                                y1="50%"
                                x2="100%"
                                y2="50%"
                                stroke={themeColor}
                                stroke-width="2"
                                class="ripple-out"
                            />
                        {/if}
                    {/key}

                    <!-- Click Ripple -->
                    {#key clickRippleKey}
                        {#if clickRippleKey > 0}
                            <line
                                x1="0"
                                y1="50%"
                                x2="100%"
                                y2="50%"
                                stroke={themeColor}
                                stroke-width="3"
                                class="ripple-reverse"
                            />
                        {/if}
                    {/key}
                </g>
            </svg>
        </div>

        <!-- --- IMAGE CONTENT --- -->
        <div class="image-wrapper relative overflow-hidden">
            <!-- Cylinder gradient overlays (Strong & Wide: 0-35%) -->
            <div class="cylinder-overlay left"></div>
            <div class="cylinder-overlay right"></div>

            <div
                class="image-track w-full h-full relative flex items-center justify-center"
            >
                {#if images.length > 0}
                    <!-- Loading Spinner for initial image -->
                    {#if !initialLoaded}
                        <div
                            class="absolute inset-0 flex items-center justify-center z-0"
                        >
                            <Spinner size="w-8 h-8" />
                        </div>
                    {/if}

                    <!-- Current Image -->
                    <img
                        src={images[currentImageIndex]}
                        alt={title}
                        class="cylinder-image current transition-opacity duration-500"
                        class:is-hovered={isHovered}
                        class:slide-left-out={isTransitioning &&
                            slideDirection === "left"}
                        class:slide-right-out={isTransitioning &&
                            slideDirection === "right"}
                        class:opacity-100={initialLoaded}
                        class:opacity-0={!initialLoaded}
                        onload={handleInitialLoad}
                    />

                    <!-- Next Image -->
                    {#if isTransitioning}
                        <img
                            src={images[nextImageIndex]}
                            alt={title}
                            class="cylinder-image next"
                            class:is-hovered={isHovered}
                            class:slide-left-in={isTransitioning &&
                                slideDirection === "left"}
                            class:slide-right-in={isTransitioning &&
                                slideDirection === "right"}
                        />
                    {/if}
                {:else}
                    <div class="image-placeholder"></div>
                {/if}
            </div>
        </div>
    </article>
</a>

<style>
    .project-card {
        width: 100%;
        max-width: 900px;
        margin: 0 auto;
    }

    /* Ripple Animations - Stroke width only, avoid transform scale jumps */
    .ripple-out {
        transform-origin: center;
        animation: rippleOut 0.8s cubic-bezier(0.2, 0, 0.2, 1) forwards;
    }

    .ripple-reverse {
        transform-origin: center;
        animation: rippleIn 0.6s cubic-bezier(0.2, 0, 0.2, 1) forwards;
    }

    @keyframes rippleOut {
        0% {
            stroke-width: 1;
            opacity: 0.8;
        }
        100% {
            stroke-width: 12;
            opacity: 0;
        }
    }

    @keyframes rippleIn {
        0% {
            stroke-width: 2;
            opacity: 0;
        }
        50% {
            stroke-width: 15;
            opacity: 0.6;
        }
        100% {
            stroke-width: 15;
            opacity: 0;
        }
    }

    .text-container {
        max-width: 60%;
    }

    .image-wrapper {
        position: relative;
        width: 100%;
        margin-top: 1rem;
        aspect-ratio: 21 / 9;
        background: black;
    }

    @media (max-width: 768px) {
        .image-wrapper {
            aspect-ratio: 5 / 6;
        }
        .text-container {
            max-width: 90%;
            padding-bottom: 0;
        }
    }

    .cylinder-image {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;

        filter: brightness(0.85);

        /* Stronger perspective warp */
        transform: perspective(1000px) rotateY(0deg) scaleX(1.15);

        /* Matching the wide fade */
        -webkit-mask-image: linear-gradient(
            to right,
            transparent 0%,
            black 15%,
            black 85%,
            transparent 100%
        );
        mask-image: linear-gradient(
            to right,
            transparent 0%,
            black 15%,
            black 85%,
            transparent 100%
        );

        transition: filter 0.3s ease;
    }

    .cylinder-image.is-hovered {
        filter: brightness(1);
    }

    /* Side Overlays (Shadows) - Narrower */
    .cylinder-overlay {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 15%; /* Wider shadow to cover edges fully */
        z-index: 10;
        pointer-events: none;
    }
    .cylinder-overlay.left {
        left: 0;
        background: linear-gradient(
            to right,
            rgba(0, 0, 0, 0.9) 0%,
            transparent 100%
        );
    }
    .cylinder-overlay.right {
        right: 0;
        background: linear-gradient(
            to left,
            rgba(0, 0, 0, 0.9) 0%,
            transparent 100%
        );
    }

    /* Seamless Sliding Animations */
    .slide-left-out {
        animation: slideToLeft 1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
    .slide-left-in {
        animation: slideFromRight 1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
    .slide-right-out {
        animation: slideToRight 1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
    .slide-right-in {
        animation: slideFromLeft 1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    @keyframes slideToLeft {
        from {
            transform: perspective(1000px) rotateY(0deg) scaleX(1.15)
                translateX(0);
            opacity: 1;
        }
        to {
            transform: perspective(1000px) rotateY(-8deg) scaleX(1.15)
                translateX(-25%);
            opacity: 0;
        }
    }
    @keyframes slideFromRight {
        from {
            transform: perspective(1000px) rotateY(8deg) scaleX(1.15)
                translateX(25%);
            opacity: 0;
        }
        to {
            transform: perspective(1000px) rotateY(0deg) scaleX(1.15)
                translateX(0);
            opacity: 1;
        }
    }

    @keyframes slideToRight {
        from {
            transform: perspective(1000px) rotateY(0deg) scaleX(1.15)
                translateX(0);
            opacity: 1;
        }
        to {
            transform: perspective(1000px) rotateY(8deg) scaleX(1.15)
                translateX(25%);
            opacity: 0;
        }
    }
    @keyframes slideFromLeft {
        from {
            transform: perspective(1000px) rotateY(-8deg) scaleX(1.15)
                translateX(-25%);
            opacity: 0;
        }
        to {
            transform: perspective(1000px) rotateY(0deg) scaleX(1.15)
                translateX(0);
            opacity: 1;
        }
    }
</style>
