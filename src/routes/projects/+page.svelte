<script>
    import { onMount } from "svelte";
    import { browser } from "$app/environment";
    import { beforeNavigate, afterNavigate } from "$app/navigation";
    import { MyProjects } from "$lib/projects";
    import BackButton from "$lib/components/BackButton.svelte";
    import RadialProjectCarousel from "$lib/components/RadialProjectCarousel.svelte";
    import ProjectCoverControls from "$lib/components/ProjectCoverControls.svelte";
    import { cubicOut, cubicIn } from "svelte/easing";
    import {
        projectCoverSettings,
        viewportLayoutSettings,
    } from "$lib/projectCoverSettings.svelte.js";
    import ProjectsSkeleton from "$lib/components/loaders/ProjectsSkeleton.svelte";

    // Custom stationary directional text transition:
    // Appearing: Right side appears first, left side appears last (Right -> Left wipe)
    function projectTextIn(node, { duration = 400, delay = 450 }) {
        return {
            duration,
            delay,
            easing: cubicOut,
            css: (t) => {
                return `
                    opacity: ${Math.min(1, t * 1.5)};
                    -webkit-mask-image: linear-gradient(to right, transparent 0%, transparent 25%, black 55%, black 100%);
                    mask-image: linear-gradient(to right, transparent 0%, transparent 25%, black 55%, black 100%);
                    -webkit-mask-size: 300% 100%;
                    mask-size: 300% 100%;
                    -webkit-mask-position: ${t * 100}% 0;
                    mask-position: ${t * 100}% 0;
                `;
            }
        };
    }

    // Disappearing: Left side disappears first, right side disappears last (Left -> Right wipe)
    function projectTextOut(node, { duration = 350, delay = 0 }) {
        return {
            duration,
            delay,
            easing: cubicIn,
            css: (t) => {
                return `
                    opacity: ${Math.min(1, t * 1.5)};
                    -webkit-mask-image: linear-gradient(to right, transparent 0%, transparent 25%, black 55%, black 100%);
                    mask-image: linear-gradient(to right, transparent 0%, transparent 25%, black 55%, black 100%);
                    -webkit-mask-size: 300% 100%;
                    mask-size: 300% 100%;
                    -webkit-mask-position: ${t * 100}% 0;
                    mask-position: ${t * 100}% 0;
                `;
            }
        };
    }

    // Get initial index from sessionStorage (for return navigation) - defined early for use in initialization
    function getStoredIndex() {
        if (!browser || typeof sessionStorage === "undefined") return 0;
        const stored = sessionStorage.getItem("projectSpotlightIndex");
        if (stored) {
            const idx = parseInt(stored, 10);
            if (!isNaN(idx) && idx >= 0 && idx < MyProjects.length) {
                return idx;
            }
        }
        return 0;
    }

    // Check if we should start in expanded state (BEFORE first render)
    function shouldStartExpanded() {
        if (!browser || typeof sessionStorage === "undefined") return false;
        return sessionStorage.getItem("projectTransitionComplete") === "true";
    }

    // Get initial values immediately (before any state declarations)
    const storedInitialIndex = browser ? getStoredIndex() : 0;
    const storedStartExpanded = browser ? shouldStartExpanded() : false;

    let spotlightProject = $state(MyProjects[storedInitialIndex]); // Initialize from stored
    let spotlightIndex = $state(storedInitialIndex); // Initialize from stored
    let ready = $state(false);
    let carouselKey = $state(0); // Force re-render carousel when needed
    let isFrozen = $state(false); // Freeze state when navigating to project detail
    let initialIndex = $state(storedInitialIndex);
    let startExpanded = $state(storedStartExpanded);
    let windowWidth = $state(browser ? window.innerWidth : 1920);
    let windowHeight = $state(browser ? window.innerHeight : 1080);

    let resizeTick = false;
    function updateViewport() {
        if (resizeTick) return;
        requestAnimationFrame(() => {
            windowWidth = window.innerWidth;
            windowHeight = window.innerHeight;
            resizeTick = false;
        });
        resizeTick = true;
    }

    let viewportMode = $derived(
        windowWidth < 768
            ? "mobile"
            : windowWidth < 1200
              ? "square"
              : "widescreen",
    );
    let frameWidth = $derived(
        viewportMode === "widescreen"
            ? Math.min(windowWidth, Math.round((windowHeight * 16) / 9))
            : windowWidth,
    );
    let frameHeight = $derived(windowHeight);
    let viewportScale = $derived(
        viewportMode === "widescreen"
            ? Math.min(windowWidth / 1920, windowHeight / 945, 1)
            : 1,
    );
    let activeLayout = $derived(viewportLayoutSettings[viewportMode]);
    let spotlightInfoStyle = $derived.by(() => {
        const width = Math.round(frameWidth * (activeLayout.infoWidthRatio ?? 0.34));
        const right = Math.round(frameWidth * (activeLayout.infoRightOffset ?? 0.05));
        const bottom = Math.round(frameHeight * (activeLayout.infoBottomOffset ?? 0.05));
        const titleMaxWidth = Math.round(
            frameWidth * (activeLayout.titleMaxWidthRatio ?? 0.5),
        );
        const descriptionMaxWidth = Math.round(
            frameWidth * (activeLayout.descriptionMaxWidthRatio ?? 0.42),
        );

        const focusY = activeLayout.focusY ?? 0.56;

        return `
            --info-width: ${width}px;
            --info-right: ${right}px;
            --info-bottom: ${bottom}px;
            --focus-y: ${focusY};
            --title-scale: ${activeLayout.titleScale ?? 1};
            --title-max-width: ${titleMaxWidth}px;
            --description-max-width: ${descriptionMaxWidth}px;
        `;
    });

    // Also initialize spotlightIndex and spotlightProject from stored value
    $effect.pre(() => {
        if (browser && startExpanded) {
            const storedIdx = getStoredIndex();
            spotlightIndex = storedIdx;
            spotlightProject = MyProjects[storedIdx];
        }
    });

    // Create combined projects array with BGCD tiles flanking the real projects
    // Layout: 7 BGCD left | 5 real projects | 7 BGCD right
    const bgcdLeft = Array(7)
        .fill(null)
        .map((_, i) => ({
            title: `BGCD-L${i}`,
            description: "",
            year: "",
            isBgcd: true,
            image: "/images/BGCD.png",
            hueRotate: 0,
            glowColor: "transparent",
        }));

    const bgcdRight = Array(7)
        .fill(null)
        .map((_, i) => ({
            title: `BGCD-R${i}`,
            description: "",
            year: "",
            isBgcd: true,
            image: "/images/BGCD.png",
            hueRotate: 0,
            glowColor: "transparent",
        }));

    // Real projects are at indices 7-11 (5 projects)
    const realProjects = MyProjects.slice(0, 5);
    const allProjects = [...bgcdLeft, ...realProjects, ...bgcdRight];

    // Spotlight limits: only indices 7-11 (the 5 real projects) can be spotlighted
    const SPOTLIGHT_START = 7;
    const SPOTLIGHT_LIMIT = 5;

    // Adjust initial index to account for BGCD offset
    let adjustedInitialIndex = $derived(storedInitialIndex + SPOTLIGHT_START);

    // Freeze state when navigating TO a project detail page
    beforeNavigate(({ to }) => {
        if (to?.route.id?.includes("[projectpage]")) {
            // Navigating to a project detail page - freeze current state
            isFrozen = true;
            // Store the current spotlight index for return
            if (typeof sessionStorage !== "undefined") {
                sessionStorage.setItem(
                    "projectSpotlightIndex",
                    spotlightIndex.toString(),
                );
                sessionStorage.setItem("projectFrozenState", "true");
                // Store that we should restore in expanded/complete state
                sessionStorage.setItem("projectTransitionComplete", "true");
            }
        }
    });

    // Restore state when navigating back
    afterNavigate(({ from, type }) => {
        // Check if returning from a project detail page
        const wasFromDetail = from?.route.id?.includes("[projectpage]");
        const wasFrozen =
            typeof sessionStorage !== "undefined" &&
            sessionStorage.getItem("projectFrozenState") === "true";

        if (wasFromDetail || wasFrozen) {
            // Restore spotlight to the same project
            const storedIdx = getStoredIndex();

            if (storedIdx !== spotlightIndex) {
                spotlightIndex = storedIdx;
                spotlightProject = MyProjects[storedIdx];
                initialIndex = storedIdx;
                // Don't increment carouselKey - we want to keep the current mount with startExpanded
            }
            // Unfreeze after a delay
            setTimeout(() => {
                isFrozen = false;
            }, 300);
            // Reset startExpanded after carousel has used it
            setTimeout(() => {
                startExpanded = false;
            }, 500);
            // Clear the frozen state flags
            if (typeof sessionStorage !== "undefined") {
                sessionStorage.removeItem("projectFrozenState");
                sessionStorage.removeItem("projectTransitionComplete");
            }
        }
    });

    onMount(() => {
        // Initialize spotlight state from stored index
        const idx = getStoredIndex();
        if (idx > 0) {
            spotlightIndex = idx;
            spotlightProject = MyProjects[idx];
            initialIndex = idx;
        }
        updateViewport();
        window.addEventListener("resize", updateViewport);
        ready = true;

        return () => {
            window.removeEventListener("resize", updateViewport);
        };
    });

    function handleSpotlightChange(project, index) {
        // Skip BGCD tiles - don't update spotlight info for them
        if (project?.isBgcd) return;

        spotlightProject = project;
        // Adjust index to account for BGCD offset
        const realIndex = index - SPOTLIGHT_START;
        spotlightIndex = realIndex;
        // Store in sessionStorage for back navigation, but don't change URL
        if (typeof sessionStorage !== "undefined") {
            sessionStorage.setItem(
                "projectSpotlightIndex",
                realIndex.toString(),
            );
        }
    }
</script>

<svelte:head>
    <title>Projects</title>
</svelte:head>

<div class={`projects-page mode-${viewportMode}`}>
    <div class="projects-frame" style={`width: ${frameWidth}px;`}>
        <div class="top-gradient"></div>
        <!-- Back button above header -->
    <div class="back-button-container">
        <BackButton href="/" />
    </div>

    <!-- Page title with view transition -->
    <header class="page-header">
        <h1
            class="text-[2.81rem] sm:text-[3.375rem] md:text-[3rem] lg:text-[3.75rem] xl:text-[4.5rem] bg-linear-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            projects
        </h1>
    </header>

    <!-- Radial carousel -->
    {#if ready}
        {#key carouselKey}
            <RadialProjectCarousel
                projects={allProjects}
                onSpotlightChange={handleSpotlightChange}
                {isFrozen}
                {startExpanded}
                initialIndex={adjustedInitialIndex}
                spotlightStart={SPOTLIGHT_START}
                spotlightLimit={SPOTLIGHT_LIMIT}
                frameWidth={frameWidth}
                frameHeight={frameHeight}
                viewportMode={viewportMode}
                viewportScale={viewportScale}
            />
        {/key}
    {:else}
        <div class="skeleton-container">
            <ProjectsSkeleton count={MyProjects.length} />
        </div>
    {/if}

    <!-- Spotlight project info panel -->
    {#if spotlightProject}
        <aside class="spotlight-info mode-{viewportMode}" style={spotlightInfoStyle}>
            {#key spotlightProject.slug || spotlightProject.title}
                <div
                    class="info-content"
                    in:projectTextIn={{ duration: 400, delay: 500 }}
                    out:projectTextOut={{ duration: 350 }}
                >
                    <h2 class="project-title" style="text-transform: lowercase;">
                        {spotlightProject.title}
                    </h2>
                    <p class="project-year">{spotlightProject.year}</p>
                    <p class="project-description">
                        {spotlightProject.description}
                    </p>
                </div>
            {/key}
        </aside>
    {/if}

    <!-- Settings toggle button -->
    <button
        class="settings-toggle"
        onclick={() =>
            (projectCoverSettings.showControls =
                !projectCoverSettings.showControls)}
        title="Toggle cover controls"
    >
        <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
        >
            <circle cx="12" cy="12" r="3" />
            <path
                d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
            />
        </svg>
    </button>
    </div>
</div>

<!-- Cover controls panel -->
<ProjectCoverControls />

<style>
    .projects-page {
        position: fixed;
        inset: 0;
        background: black;
        overflow: hidden;
    }

    .projects-frame {
        position: relative;
        z-index: 200;
        height: 100%;
        margin: 0 auto;
        overflow: hidden;
    }

    .projects-frame::before {
        content: "";
        position: absolute;
        inset: 0 auto 0 0;
        width: min(12vw, 180px);
        background: linear-gradient(
            to right,
            rgba(0, 0, 0, 0.98) 0%,
            rgba(0, 0, 0, 0.85) 35%,
            rgba(0, 0, 0, 0) 100%
        );
        pointer-events: none;
        z-index: 110;
        display: none;
    }

    .projects-frame::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: min(25vh, 250px);
        background: linear-gradient(
            to top,
            rgba(0, 0, 0, 0.95) 0%,
            rgba(0, 0, 0, 0.82) 40%,
            rgba(0, 0, 0, 0) 100%
        );
        pointer-events: none;
        z-index: 110;
        display: block;
    }

    .projects-frame .top-gradient {
        position: absolute;
        left: 0;
        right: 0;
        top: 0;
        height: min(25vh, 250px);
        background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, 0.95) 0%,
            rgba(0, 0, 0, 0.82) 40%,
            rgba(0, 0, 0, 0) 100%
        );
        pointer-events: none;
        z-index: 110;
        display: block;
    }

    .projects-page::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 60vh;
        background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.95) 30%,
            rgba(0, 0, 0, 0.6) 65%,
            transparent 100%
        );
        pointer-events: none;
        z-index: 150;
    }

    .projects-page::after {
        content: "";
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 60vh;
        background: linear-gradient(
            to top,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.95) 30%,
            rgba(0, 0, 0, 0.6) 65%,
            transparent 100%
        );
        pointer-events: none;
        z-index: 150;
    }

    .back-button-container {
        position: absolute;
        top: 48px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 200;
    }

    .page-header {
        position: absolute;
        top: 48px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 200;
        pointer-events: none;
        padding-top: 60px;
    }

    .page-header h1 {
        margin: 0;
    }

    .spotlight-info {
        position: absolute;
        right: var(--info-right, 20%);
        top: calc(var(--focus-y, 0.56) * 100%);
        height: 0;
        width: min(var(--info-width, 520px), calc(100vw - 32px));
        z-index: 260;
        pointer-events: none;
    }

    .info-content {
        position: absolute;
        right: 0;
        top: 0;
        transform: translateY(-50%);
        padding: 0 16px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        text-align: right;
        width: 100%;
        background: transparent;
        will-change: opacity, mask-image;
    }

    .project-title {
        font-size: clamp(2.0rem, 3.8vw, 3.5rem);
        font-weight: 700;
        color: white;
        margin: 0 0 6px 0;
        width: 100%;
        max-width: 100%;
        text-align: right;
        overflow-wrap: break-word;
        word-break: normal;
        padding-right: 4px;
        background: linear-gradient(to bottom, white, rgba(255, 255, 255, 0.75));
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        font-family: var(--heading-font, "Italiana", serif);
        text-shadow: 0 2px 20px rgba(0, 0, 0, 0.5);
        line-height: 1.15;
    }

    .project-year {
        font-size: 1.2rem;
        color: rgba(255, 255, 255, 0.55);
        margin: 0 0 16px 0;
        width: 100%;
        text-align: right;
        font-family: system-ui, -apple-system, sans-serif;
        letter-spacing: 0.15em;
        text-shadow: 0 1px 10px rgba(0, 0, 0, 0.5);
    }

    .project-description {
        font-size: 1.1rem;
        line-height: 1.5;
        color: rgba(255, 255, 255, 0.7);
        margin: 0;
        width: 100%;
        max-width: 480px;
        text-align: right;
        text-shadow: 0 1px 10px rgba(0, 0, 0, 0.5);
    }

    .mode-widescreen .project-year {
        margin-bottom: 19px;
    }

    .mode-widescreen .project-description {
        font-size: 1.11rem;
        line-height: 1.36;
    }

    .mode-widescreen .projects-frame::before {
        display: block;
    }

    .mode-square .spotlight-info,
    .mode-mobile .spotlight-info {
        top: auto;
        height: auto;
    }

    .mode-square .info-content,
    .mode-mobile .info-content {
        position: relative;
        top: auto;
        transform: none;
    }

    .mode-square .spotlight-info {
        right: 0;
        left: auto;
        bottom: var(--info-bottom, 0);
        width: min(var(--info-width, 42rem), calc(100vw - 32px));
        padding: 0 var(--info-right, 18px) 18px 0;
    }

    .mode-mobile .spotlight-info {
        right: var(--info-right, 0);
        left: 0;
        bottom: var(--info-bottom, 0);
        width: min(100%, var(--info-width, 100%));
        padding: 0 12px calc(12px + env(safe-area-inset-bottom));
    }

    .mode-square .info-content {
        padding: 16px 18px 18px;
        width: min(100%, 40rem);
        margin-left: auto;
        text-align: right;
        background: transparent;
        backdrop-filter: blur(12px);
        border-radius: 14px;
    }

    .mode-mobile .info-content {
        padding: 10px 12px 12px;
        width: 100%;
        margin-left: auto;
        text-align: right;
        background: transparent;
        border-radius: 12px;
        overflow: hidden;
    }

    .mode-square .project-title {
        font-size: clamp(3rem, 5.5vw, 4.6rem);
    }

    .mode-square .project-year {
        font-size: 1.36rem;
        margin-bottom: 18px;
    }

    .mode-square .project-description {
        font-size: 1.29rem;
        line-height: 1.55;
        max-width: 100%;
    }

    .mode-mobile .project-title {
        font-size: clamp(2rem, 9.6vw, 3.2rem);
        max-width: 76vw;
        margin-left: auto;
        overflow-wrap: anywhere;
    }

    .mode-mobile .project-year {
        font-size: 1rem;
        margin-bottom: 10px;
    }

    .mode-mobile .project-description {
        font-size: clamp(0.92rem, 3.4vw, 1.12rem);
        line-height: 1.35;
        max-width: 100%;
        line-clamp: 4;
        display: -webkit-box;
        -webkit-line-clamp: 4;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }

    .settings-toggle {
        position: fixed;
        top: 24px;
        right: 24px;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.7);
        border: 1px solid rgba(255, 255, 255, 0.2);
        color: rgba(255, 255, 255, 0.6);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 999;
        transition: all 0.2s ease;
    }

    .settings-toggle:hover {
        background: rgba(0, 0, 0, 0.9);
        color: white;
        border-color: rgba(255, 255, 255, 0.4);
    }

    /* Mobile breakpoints */
    @media (max-width: 768px) {
        .page-header {
            top: 32px;
        }

        .spotlight-info {
            animation: fadeInInfoMobile 0.3s ease-out forwards;
        }

        @keyframes fadeInInfoMobile {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        .settings-toggle {
            top: 16px;
            right: 16px;
            width: 40px;
            height: 40px;
        }

        .back-button-container {
            top: 32px;
        }
    }

    @media (max-width: 480px) {
        .page-header {
            top: 24px;
        }

        .mode-mobile .project-title {
            font-size: clamp(2.1rem, 11vw, 3.4rem);
            max-width: 80vw;
        }
    }

    @media (max-width: 640px) {
        .back-button-container {
            top: 16px;
        }

        .page-header {
            top: 16px;
            padding-top: 30px;
        }
    }

    .skeleton-container {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10;
    }
</style>
