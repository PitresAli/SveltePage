<script>
    import { page } from "$app/state";
    import { browser } from "$app/environment";
    import { goto } from "$app/navigation";
    import { onMount } from "svelte";
    import { MyProjects } from "$lib/projects";
    import BackButton from "$lib/components/BackButton.svelte";

    const routeParam = decodeURIComponent(page.params.projectpage || "");

    // Match by slug or title (case-insensitive) so both `/projects/noid`
    // and `/projects/NOID` style URLs resolve correctly.
    const project = MyProjects.find((p) => {
        const title = p.title?.toString() || "";
        const slug = p.slug?.toString() || "";
        const target = routeParam.toString();
        return (
            title.toLowerCase() === target.toLowerCase() ||
            slug.toLowerCase() === target.toLowerCase()
        );
    });

    const projectIndex = MyProjects.findIndex(
        (p) =>
            p.title?.toString().toLowerCase() ===
            routeParam.toString().toLowerCase(),
    );

    // Prefer a dynamically captured frame from the carousel (stored in sessionStorage)
    // and fall back to the static last frame image defined on the project.
    let coverImageSrc = "";

    if (browser && typeof sessionStorage !== "undefined") {
        const storedFrame = sessionStorage.getItem("projectCoverFrame");
        if (storedFrame) {
            coverImageSrc = storedFrame;
        }
    }

    if (!coverImageSrc) {
        coverImageSrc = project?.lastFrameImage || "";
    }

    // Get project properties with defaults
    const hueRotate = project?.hueRotate || 0;
    const hueFilter = hueRotate !== 0 ? `hue-rotate(${hueRotate}deg)` : "none";

    // Store the project index for back navigation
    onMount(() => {
        // If project has a dedicated detail page, redirect to it
        if (project?.hasDetailPage && project?.slug) {
            goto(`/projects/${project.slug}`, { replaceState: true });
            return;
        }

        if (typeof sessionStorage !== "undefined" && projectIndex >= 0) {
            sessionStorage.setItem(
                "projectSpotlightIndex",
                projectIndex.toString(),
            );
        }
    });
</script>

<svelte:head>
    <title>{project?.title || "Project"} - Projects</title>
</svelte:head>

{#if project}
    <div class="project-detail-page">
        <!-- Back button - returns to projects page (sessionStorage handles index) -->
        <div class="back-button-container">
            <BackButton href="/projects" />
        </div>

        <!-- Project cover image with view transition -->
        <div class="cover-container">
            <div
                class="cover-image-wrapper"
                style="view-transition-name: project-cover;"
            >
                {#if coverImageSrc}
                    <img
                        src={coverImageSrc}
                        alt="{project.title} cover"
                        class="cover-image"
                        style="filter: {hueFilter};"
                    />
                {:else}
                    <div class="loading-placeholder">Loading...</div>
                {/if}
            </div>
        </div>

        <!-- Project info below -->
        <div class="project-info">
            <h1 class="project-title" style="text-transform: lowercase;">
                {project.title}
            </h1>
            <p class="project-year">{project.year}</p>
            <p class="project-description">{project.description}</p>
        </div>
    </div>
{:else}
    <div class="project-detail-page not-found">
        <div class="back-button-container">
            <BackButton href="/projects" />
        </div>
        <div class="not-found-content">
            <h1>Project not Found!</h1>
            <p>The project you're looking for doesn't exist.</p>
        </div>
    </div>
{/if}

<style>
    .project-detail-page {
        position: fixed;
        inset: 0;
        background: black;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        padding-top: 8vh;
        overflow-y: auto;
    }

    .back-button-container {
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 200;
    }

    .loading-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: rgba(255, 255, 255, 0.5);
        font-size: 1rem;
    }

    .cover-container {
        display: flex;
        justify-content: center;
        align-items: center;
        margin-bottom: 32px;
    }

    .cover-image-wrapper {
        width: 300px;
        height: 300px;
        transform: scale(0.75);
        transform-origin: center center;
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
    }

    .cover-image {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .project-info {
        text-align: center;
        max-width: 600px;
        padding: 0 24px 48px;
    }

    .project-title {
        font-family: "Italiana", serif;
        font-size: 3.75rem;
        font-weight: 400;
        color: white;
        margin: 0 0 8px 0;
        background: linear-gradient(to bottom, white, rgba(255, 255, 255, 0.7));
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
    }

    .project-year {
        font-size: 0.875rem;
        color: rgba(255, 255, 255, 0.5);
        margin: 0 0 24px 0;
        letter-spacing: 0.15em;
        text-transform: lowercase;
    }

    .project-description {
        font-size: 1rem;
        line-height: 1.8;
        color: rgba(255, 255, 255, 0.75);
        margin: 0;
    }

    /* Not found state */
    .not-found {
        justify-content: center;
        padding-top: 0;
    }

    .not-found-content {
        text-align: center;
        color: white;
    }

    .not-found-content h1 {
        font-family: "Italiana", serif;
        font-size: 2rem;
        margin: 0 0 16px 0;
    }

    .not-found-content p {
        color: rgba(255, 255, 255, 0.6);
    }

    /* View transition animations */
    :global(::view-transition-old(project-cover)),
    :global(::view-transition-new(project-cover)) {
        animation-duration: 0.4s;
        animation-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    :global(::view-transition-old(project-cover)) {
        animation-name: cover-fade-out;
    }

    :global(::view-transition-new(project-cover)) {
        animation-name: cover-fade-in;
    }

    @keyframes cover-fade-out {
        0% {
            opacity: 1;
            filter: brightness(1);
        }
        50% {
            opacity: 0.8;
            filter: brightness(0.2);
        }
        100% {
            opacity: 0;
            filter: brightness(0);
        }
    }

    @keyframes cover-fade-in {
        0% {
            opacity: 0;
            filter: brightness(0);
        }
        50% {
            opacity: 0.8;
            filter: brightness(0.2);
        }
        100% {
            opacity: 1;
            filter: brightness(1);
        }
    }
</style>
