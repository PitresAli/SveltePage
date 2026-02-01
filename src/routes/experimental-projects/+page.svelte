<script>
    import { onMount, onDestroy } from "svelte";
    import { browser } from "$app/environment";
    import { MyProjects } from "$lib/projects";
    import BackButton from "$lib/components/BackButton.svelte";
    import ExperimentalRadialCarousel from "$lib/components/experimental/ExperimentalRadialCarousel.svelte";

    let spotlightProject = $state(MyProjects[0]);
    let spotlightIndex = $state(0);
    let ready = $state(false);
    let showInfo = $state(false);
    let carouselKey = $state(0);

    // Performance Metrics
    let fps = $state(0);
    let memoryUsage = $state(0); // MB
    let droppedFrames = $state(0);

    // FPS Engine
    let frameCount = 0;
    let lastTime = 0;
    let perfInterval;
    let perfRaf;

    function updatePerfLoop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const delta = timestamp - lastTime;

        frameCount++;

        if (delta >= 1000) {
            fps = Math.round((frameCount * 1000) / delta);
            frameCount = 0;
            lastTime = timestamp;

            // Memory check (Chrome only)
            if (performance.memory) {
                memoryUsage = Math.round(
                    performance.memory.usedJSHeapSize / 1024 / 1024,
                );
            }
        }

        perfRaf = requestAnimationFrame(updatePerfLoop);
    }

    onMount(() => {
        ready = true;
        perfRaf = requestAnimationFrame(updatePerfLoop);
    });

    onDestroy(() => {
        if (browser) {
            cancelAnimationFrame(perfRaf);
        }
    });

    function handleSpotlightChange(project, index) {
        spotlightProject = project;
        spotlightIndex = index;
    }

    function handleSpotlightHover(isHovering) {
        showInfo = isHovering;
    }
    // Create combined projects list with BGCD background fillers
    const originalProjects = MyProjects.slice(0, 5);
    const bgcdProjects = Array(15)
        .fill(null)
        .map((_, i) => ({
            title: `BGCD ${i}`,
            description: "",
            year: "",
            isBgcd: true,
            image: "/images/BGCD.png",
            hueRotate: 0,
        }));
    const allProjects = [...originalProjects, ...bgcdProjects];
</script>

<svelte:head>
    <title>Experimental Projects (Turbo)</title>
</svelte:head>

<div class="projects-page">
    <div class="back-button-container">
        <BackButton href="/" />
    </div>

    <!-- Performance HUD -->
    <div class="perf-hud">
        <div class="hud-row">
            <span class="hud-label">FPS</span>
            <span class="hud-value" class:good={fps >= 58} class:bad={fps < 30}
                >{fps}</span
            >
        </div>
        <div class="hud-row">
            <span class="hud-label">MEM</span>
            <span class="hud-value">{memoryUsage} MB</span>
        </div>
        <div class="hud-row">
            <span class="hud-label">ENGINE</span>
            <span class="hud-value text-blue">DUAL-VIDEO</span>
        </div>
    </div>

    <header class="page-header" style="view-transition-name: page-header;">
        <h1
            style="font-family: var(--heading-font, 'Italiana', serif); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em);"
        >
            EXPERIMENTAL
        </h1>
    </header>

    {#if ready}
        {#key carouselKey}
            <ExperimentalRadialCarousel
                projects={allProjects}
                onSpotlightChange={handleSpotlightChange}
                onSpotlightHover={handleSpotlightHover}
                initialIndex={0}
                spotlightLimit={originalProjects.length}
            />
        {/key}
    {/if}

    {#if spotlightProject && showInfo}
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

    <div class="scroll-hint">
        <span>Scroll to explore (Turbo)</span>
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
</div>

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
        top: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 200;
    }

    .perf-hud {
        position: absolute;
        top: 24px;
        right: 24px;
        background: rgba(0, 0, 0, 0.8);
        border: 1px solid rgba(0, 255, 0, 0.3);
        padding: 12px;
        border-radius: 8px;
        font-family: monospace;
        z-index: 1000;
        min-width: 150px;
    }

    .hud-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 4px;
        font-size: 12px;
        color: #888;
    }

    .hud-value {
        color: white;
        font-weight: bold;
    }
    .hud-value.good {
        color: #00ff00;
    }
    .hud-value.bad {
        color: #ff0000;
    }
    .hud-value.text-blue {
        color: #0088ff;
    }

    .page-header {
        position: absolute;
        top: 72px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 100;
        pointer-events: none;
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
        right: 80px;
        top: 50%;
        transform: translateY(-50%);
        width: 420px;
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
        padding: 32px;
        background: rgba(0, 0, 0, 0.5);
        backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 16px;
    }

    .project-title {
        font-size: 2.5rem;
        font-weight: 700;
        color: white;
        margin: 0 0 8px 0;
        background: linear-gradient(to bottom, white, rgba(255, 255, 255, 0.7));
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        font-family: var(--heading-font, "Italiana", serif);
    }

    .project-year {
        font-size: 1rem;
        color: rgba(255, 255, 255, 0.5);
        margin: 0 0 20px 0;
        letter-spacing: 0.1em;
    }

    .project-description {
        font-size: 1.05rem;
        line-height: 1.7;
        color: rgba(255, 255, 255, 0.7);
        margin: 0;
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
</style>
