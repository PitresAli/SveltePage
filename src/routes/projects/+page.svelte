<script>
    import { MyProjects } from "$lib/projects";
    import ProjectCardEnhanced from "$lib/components/ProjectCardEnhanced.svelte";
    import { fly } from "svelte/transition";
    import { quintOut } from "svelte/easing";
    import { onMount } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";

    // Scroll Persistence Snapshot
    export const snapshot = {
        capture: () => window.scrollY,
        restore: (value) => {
            initialScroll = value;
        },
    };

    let initialScroll = 0;
    let mounted = $state(false);
    let scrollY = $state(0);
    let headerElement = $state(null);
    let originalHeaderBottom = $state(0);
    let showStickyHeader = $state(false);
    let stickyOpacity = $state(0);
    let scrollTimeout;
    let gravityFrame;

    // Track if user is interacting to prevent gravity fighting
    let userInteracting = false;

    onMount(() => {
        // Restore scroll position immediately if we have one
        if (initialScroll > 0) {
            window.scrollTo(0, initialScroll);
        }

        setTimeout(() => (mounted = true), 50);

        // Get original header position
        if (headerElement) {
            const rect = headerElement.getBoundingClientRect();
            originalHeaderBottom = rect.bottom + window.scrollY;
        }

        // --- INTERACTION HANDLERS ---
        // Special logic for interactions that have definite start/end
        const onInteractionStart = () => {
            userInteracting = true;
            if (gravityFrame) cancelAnimationFrame(gravityFrame);
            clearTimeout(scrollTimeout);
        };

        const onInteractionEnd = () => {
            userInteracting = false;
            // Restart scroll timeout to eventually settle
            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(
                () => !userInteracting && startGravity(),
                1500,
            );
        };

        // Special Wheel Logic - Wheel doesn't have an "end" event
        const onWheel = () => {
            userInteracting = true;
            if (gravityFrame) cancelAnimationFrame(gravityFrame);
            clearTimeout(scrollTimeout);

            // Assume wheel interaction ends if no events for 100ms
            scrollTimeout = setTimeout(() => {
                userInteracting = false;
                startGravity();
            }, 1500);
        };

        window.addEventListener("wheel", onWheel, { passive: true });

        window.addEventListener("touchstart", onInteractionStart, {
            passive: true,
        });
        window.addEventListener("keydown", onInteractionStart, {
            passive: true,
        });
        window.addEventListener("mousedown", onInteractionStart, {
            passive: true,
        });

        window.addEventListener("touchend", onInteractionEnd, {
            passive: true,
        });
        window.addEventListener("keyup", onInteractionEnd, { passive: true });
        window.addEventListener("mouseup", onInteractionEnd, { passive: true });

        // Scroll listener just for tracking and sticky header
        const handleScroll = () => {
            scrollY = window.scrollY;
            updateStickyHeader();

            // Additional failsafe: if we are scrolling but no interaction flag is actively suppressing it
            // (e.g. momentum scrolling after touch release), ensure gravity kicks in eventually
            if (!userInteracting) {
                clearTimeout(scrollTimeout);
                scrollTimeout = setTimeout(startGravity, 1500);
            }
        };

        window.addEventListener("scroll", handleScroll, { passive: true });

        return () => {
            window.removeEventListener("scroll", handleScroll);
            window.removeEventListener("wheel", onWheel);
            window.removeEventListener("touchstart", onInteractionStart);
            window.removeEventListener("keydown", onInteractionStart);
            window.removeEventListener("mousedown", onInteractionStart);
            window.removeEventListener("touchend", onInteractionEnd);
            window.removeEventListener("keyup", onInteractionEnd);
            window.removeEventListener("mouseup", onInteractionEnd);

            clearTimeout(scrollTimeout);
            if (gravityFrame) cancelAnimationFrame(gravityFrame);
        };
    });

    function updateStickyHeader() {
        if (scrollY > originalHeaderBottom) {
            showStickyHeader = true;
            // Quadratic falloff
            const progressBeyond = scrollY - originalHeaderBottom;
            const maxProgress = 150;
            const t = Math.min(progressBeyond / maxProgress, 1);
            stickyOpacity = t * t; // Quadratic easing
        } else {
            showStickyHeader = false;
            stickyOpacity = 0;
        }
    }

    function startGravity() {
        if (gravityFrame) cancelAnimationFrame(gravityFrame);

        const applyGravity = () => {
            // Stop if user started interacting
            if (userInteracting) return;

            const cards = document.querySelectorAll(".project-card");
            if (cards.length === 0) return;

            const viewportCenter = window.innerHeight / 2;
            let nearestCard = null;
            let nearestDistance = Infinity;
            let nearestOffset = 0;

            cards.forEach((card) => {
                const rect = card.getBoundingClientRect();
                const cardCenter = rect.top + rect.height / 2;
                const distance = Math.abs(cardCenter - viewportCenter);

                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearestCard = card;
                    nearestOffset = cardCenter - viewportCenter;
                }
            });

            // Apply gravity if close enough (wider range to catch it)
            if (nearestCard && nearestDistance < 500 && nearestDistance > 2) {
                // Stronger gravity - 4% per frame (was 12% then 8%)
                const pull = nearestOffset * 0.04;

                // Cutoff if very close
                if (Math.abs(pull) > 0.5) {
                    // Check bounds - don't pull if we are near the top (header is visible)
                    // If scrollY is low (header visible), disable gravity to avoid pulling down
                    if (window.scrollY < 150) {
                        // At top, don't pull
                    } else {
                        window.scrollBy(0, pull);
                        gravityFrame = requestAnimationFrame(applyGravity);
                    }
                }
            }
        };

        gravityFrame = requestAnimationFrame(applyGravity);
    }
</script>

<svelte:head>
    <style>
        /* Removed scroll-behavior: smooth to prevent conflict with JS gravity */
    </style>
</svelte:head>

<!-- Sticky Header -->
{#if showStickyHeader}
    <div class="sticky-header" style="opacity: {stickyOpacity};">
        <div class="sticky-header-content">
            <div class="back-button-sticky">
                <BackButton />
            </div>
            <h1 class="sticky-title">PROJECTS</h1>
        </div>
        <div class="sticky-shadow"></div>
    </div>
{/if}

<main class="min-h-screen bg-black px-4 md:px-6 py-16">
    <!-- Header -->
    <header
        class="w-full mb-20 flex flex-col items-center"
        bind:this={headerElement}
    >
        <div class="mb-0">
            <BackButton />
        </div>
        <h1
            class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold bg-gradient-to-t from-white via-white/80 to-white/40 bg-clip-text text-transparent uppercase text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            PROJECTS
        </h1>
    </header>

    <!-- Content area -->
    <div class="max-w-5xl mx-auto" style="view-transition-name: page-content;">
        {#if mounted}
            <!-- Project cards - vertical stack -->
            <div class="cards-container">
                {#each MyProjects as p, i (p.title)}
                    <div
                        class="card-wrapper"
                        in:fly={{
                            y: 50,
                            duration: 500,
                            delay: 100 + i * 120,
                            easing: quintOut,
                        }}
                    >
                        <ProjectCardEnhanced {...p} />
                    </div>
                {/each}
            </div>
        {/if}
    </div>
</main>

<style>
    .cards-container {
        display: flex;
        flex-direction: column;
        gap: 120px;
    }

    @media (max-width: 768px) {
        .cards-container {
            gap: 80px;
        }
    }

    .card-wrapper {
        width: 100%;
    }

    /* Sticky Header Styles */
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

    @media (max-width: 768px) {
        .back-button-sticky {
            transform: scale(0.9);
        }
    }

    .sticky-title {
        font-size: 1.5rem;
        font-weight: bold;
        background: linear-gradient(to top, white, rgba(255, 255, 255, 0.7));
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        text-transform: uppercase;
        font-family: var(--heading-font, "Italiana", serif);
        letter-spacing: 0.1em;
        padding-left: 0.1em;
    }

    @media (max-width: 768px) {
        .sticky-title {
            font-size: 1.25rem;
        }
    }

    .sticky-shadow {
        height: 40px;
        background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, 0.8) 0%,
            rgba(0, 0, 0, 0.4) 50%,
            transparent 100%
        );
        pointer-events: none;
    }
</style>
