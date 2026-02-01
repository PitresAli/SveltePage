<script>
    import { onMount } from "svelte";
    import { browser } from "$app/environment";
    import { beforeNavigate, afterNavigate } from "$app/navigation";
    import { MyProjects } from "$lib/projects";
    import BackButton from "$lib/components/BackButton.svelte";
    import RadialProjectCarousel from "$lib/components/RadialProjectCarousel.svelte";
    import ProjectCoverControls from "$lib/components/ProjectCoverControls.svelte";
    import { projectCoverSettings } from "$lib/projectCoverSettings.svelte.js";
    import ProjectsSkeleton from "$lib/components/loaders/ProjectsSkeleton.svelte";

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
        ready = true;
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

<div class="projects-page">
    <!-- Back button above header -->
    <div class="back-button-container">
        <BackButton href="/" />
    </div>

    <!-- Page title with view transition -->
    <header class="page-header" style="view-transition-name: page-header;">
        <h1
            style="font-family: var(--heading-font, 'Italiana', serif); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em);"
        >
            PROJECTS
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
            />
        {/key}
    {:else}
        <div class="skeleton-container">
            <ProjectsSkeleton count={MyProjects.length} />
        </div>
    {/if}

    <!-- Spotlight project info panel -->
    {#if spotlightProject}
        <aside class="spotlight-info">
            <div class="info-content">
                <h2 class="project-title">{spotlightProject.title}</h2>
                <p class="project-year">{spotlightProject.year}</p>
                <p class="project-description">
                    {spotlightProject.description}
                </p>
            </div>
        </aside>
    {/if}

    <!-- Scroll hint -->
    <div class="scroll-hint">
        <span>Scroll to explore</span>
        <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
        >
            <path
                d="M12 5v14M5 12l7 7 7-7"
                stroke-linecap="round"
                stroke-linejoin="round"
            />
        </svg>
    </div>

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

<!-- Cover controls panel -->
<ProjectCoverControls />

<style>
    .projects-page {
        position: fixed;
        inset: 0;
        background: black;
        overflow: hidden;
    }

    .projects-page::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 45vh;
        background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.9) 25%,
            rgba(0, 0, 0, 0.5) 50%,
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
        height: 45vh;
        background: linear-gradient(
            to top,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.9) 25%,
            rgba(0, 0, 0, 0.5) 50%,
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
        font-size: clamp(1.5rem, 5vw, 3.5rem);
        font-weight: 700;
        background: linear-gradient(
            to bottom,
            white,
            rgba(255, 255, 255, 0.8),
            rgba(255, 255, 255, 0.4)
        );
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        text-transform: uppercase;
        margin: 0;
    }

    .spotlight-info {
        position: absolute;
        right: 5%;
        top: 50%;
        transform: translateY(-50%);
        width: 500px;
        z-index: 50;
        pointer-events: none;
        opacity: 0;
        animation: fadeInInfo 0.3s ease-out forwards;
    }

    @keyframes fadeInInfo {
        from {
            opacity: 0;
            transform: translateY(-50%) translateX(20px);
        }
        to {
            opacity: 1;
            transform: translateY(-50%) translateX(0);
        }
    }

    .info-content {
        padding: 0;
        position: relative;
    }

    .project-title {
        font-size: 3.3rem;
        font-weight: 700;
        color: white;
        margin: 0 0 8px 0;
        background: linear-gradient(to bottom, white, rgba(255, 255, 255, 0.7));
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        font-family: var(--heading-font, "Italiana", serif);
        text-shadow: 0 2px 20px rgba(0, 0, 0, 0.5);
    }

    .project-year {
        font-size: 1.32rem;
        color: rgba(255, 255, 255, 0.6);
        margin: 0 0 24px 0;
        letter-spacing: 0.1em;
        text-shadow: 0 1px 10px rgba(0, 0, 0, 0.5);
    }

    .project-description {
        font-size: 1.39rem;
        line-height: 1.7;
        color: rgba(255, 255, 255, 0.7);
        margin: 0;
        max-width: 500px;
        text-shadow: 0 1px 10px rgba(0, 0, 0, 0.5);
    }

    .scroll-hint {
        position: absolute;
        bottom: 32px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        color: rgba(255, 255, 255, 0.4);
        font-size: 0.75rem;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        animation: pulse 2s ease-in-out infinite;
        pointer-events: none;
    }

    .scroll-hint svg {
        animation: bounce 1.5s ease-in-out infinite;
    }

    @keyframes pulse {
        0%,
        100% {
            opacity: 0.4;
        }
        50% {
            opacity: 0.7;
        }
    }

    @keyframes bounce {
        0%,
        100% {
            transform: translateY(0);
        }
        50% {
            transform: translateY(4px);
        }
    }

    .settings-toggle {
        position: fixed;
        bottom: 24px;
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
        z-index: 200;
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

        .page-header h1 {
            font-size: clamp(1.25rem, 8vw, 2.5rem);
        }

        .spotlight-info {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            top: auto;
            width: 100%;
            transform: none;
            padding: 0 16px 16px;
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

        .info-content {
            padding: 20px;
            max-height: 40vh;
            overflow-y: auto;
            background: rgba(0, 0, 0, 0.4);
            backdrop-filter: blur(12px);
            border-radius: 12px;
        }

        .project-title {
            font-size: 2.31rem;
        }

        .project-description {
            font-size: 1.25rem;
            line-height: 1.6;
        }

        .settings-toggle {
            bottom: 16px;
            right: 16px;
            width: 40px;
            height: 40px;
        }

        .back-button-container {
            top: 32px;
            left: 16px;
            transform: none;
        }
    }

    @media (max-width: 480px) {
        .page-header {
            top: 24px;
        }

        .info-content {
            padding: 16px;
            max-height: 35vh;
        }

        .project-title {
            font-size: 1.98rem;
        }

        .project-year {
            font-size: 1.12rem;
        }

        .project-description {
            font-size: 1.19rem;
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
