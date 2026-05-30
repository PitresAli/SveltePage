<script>
    import { fly, fade, scale } from "svelte/transition";
    import { quintOut, cubicOut } from "svelte/easing";
    import { spring } from "svelte/motion";
    import { onMount } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import WorkSkeleton from "$lib/components/loaders/WorkSkeleton.svelte";
    import { eclipseState } from "$lib/state.svelte.js";
    import { goto } from "$app/navigation";

    let mounted = $state(false);
    let mouseX = $state(0);
    let mouseY = $state(0);
    let revealRadius = $state(0);

    // Spring animation for process reveal
    const revealSpring = spring(0, { stiffness: 0.1, damping: 0.25 });

    onMount(() => {
        setTimeout(() => (mounted = true), 50);

        // Track pointer for interactive reveal
        const handleMouseMove = (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        };

        window.addEventListener("mousemove", handleMouseMove);
        return () => window.removeEventListener("mousemove", handleMouseMove);
    });

    // Curated artifacts (gallery thumbnails reused from pictures page)
    const artifacts = [
        {
            thumb: "/images/gallery_2_thumb.webp",
            full: "/images/gallery_2.png",
            title: "Cyberpunk",
            hint: "digital forms",
        },
        {
            thumb: "/images/gallery_4_thumb.webp",
            full: "/images/gallery_4.png",
            title: "Molten",
            hint: "flow & energy",
        },
        {
            thumb: "/images/gallery_5_thumb.webp",
            full: "/images/gallery_5.png",
            title: "Coral",
            hint: "organic chaos",
        },
        {
            thumb: "/images/gallery_6_thumb.webp",
            full: "/images/gallery_6.png",
            title: "Aurora",
            hint: "light & motion",
        },
        {
            thumb: "/images/gallery_9_thumb.webp",
            full: "/images/gallery_9.png",
            title: "Cosmos",
            hint: "scale & wonder",
        },
        {
            thumb: "/images/gallery_11_thumb.webp",
            full: "/images/gallery_11.png",
            title: "Bloom",
            hint: "growth & rupture",
        },
    ];

    // Process stages (interactive layers)
    const processLayers = [
        { label: "concept", color: "rgba(255,200,87,0.2)" },
        { label: "sketch", color: "rgba(168,85,247,0.2)" },
        { label: "render", color: "rgba(59,130,246,0.2)" },
        { label: "refine", color: "rgba(34,197,94,0.2)" },
    ];

    let hoveredArtifact = $state(-1);

    function navigateToProject(index) {
        // Store the artifact as a reference for future enhancement
        if (typeof window !== "undefined") {
            sessionStorage.setItem("aboutSourceArtifact", index);
        }
        goto("/pictures");
    }

    // Dynamic glow color from eclipse state
    let glowColor = $derived(eclipseState.theme?.glowColor || "rgba(255,255,255,0.6)");
</script>

<svelte:head>
    <title>About</title>
</svelte:head>

<main class="min-h-screen bg-black px-6 py-16">
    <!-- Skeleton while loading -->
    {#if !mounted}
        <div transition:fade={{ duration: 300 }}>
            <WorkSkeleton experienceCount={4} skillCount={6} />
        </div>
    {/if}

    <!-- Header with view transition name -->
    <header class="w-full mb-24 text-center" class:opacity-0={!mounted}>
        <BackButton />
        <h1
            class="text-[2.81rem] sm:text-[3.375rem] md:text-[4.5rem] lg:text-[5.625rem] xl:text-[6.75rem] bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            about
        </h1>
    </header>

    <!-- Content area with view transition -->
    <div class="max-w-5xl mx-auto" style="view-transition-name: page-content;">
        {#if mounted}
            <!-- Studio Statement -->
            <section
                class="mb-32"
                in:fly={{ y: 30, duration: 500, delay: 100, easing: quintOut }}
            >
                <div class="text-center">
                    <p
                        class="text-lg sm:text-xl md:text-2xl text-white/70 leading-relaxed max-w-2xl mx-auto"
                        style="font-family: var(--heading-font, 'Italiana', serif);"
                    >
                        exploring the intersection of
                        <span class="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent"
                            >form & interaction</span
                        >, crafting
                        <span class="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent"
                            >digital experiences</span
                        >
                        that surprise and delight.
                    </p>
                </div>
            </section>

            <!-- Artifacts Mosaic -->
            <section class="mb-32">
                <h2 class="text-white/40 text-sm tracking-widest mb-12 text-center">
                    collected artifacts
                </h2>
                <div class="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                    {#each artifacts as artifact, i}
                        <button
                            type="button"
                            onclick={() => navigateToProject(i)}
                            class="group relative aspect-square overflow-hidden rounded-sm bg-white/5 border border-white/10 hover:border-white/30 transition-all duration-300"
                            in:fly={{
                                y: 20,
                                duration: 400,
                                delay: 150 + i * 50,
                                easing: quintOut,
                            }}
                            onmouseenter={() => (hoveredArtifact = i)}
                            onmouseleave={() => (hoveredArtifact = -1)}
                        >
                            <!-- Image -->
                            <img
                                src={artifact.thumb}
                                alt={artifact.title}
                                class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                            />

                            <!-- Overlay on hover -->
                            <div
                                class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center"
                            >
                                <div class="text-center">
                                    <p class="text-white text-sm font-light tracking-widest">
                                        {artifact.title}
                                    </p>
                                    <p class="text-white/40 text-xs mt-2">
                                        {artifact.hint}
                                    </p>
                                </div>
                            </div>
                        </button>
                    {/each}
                </div>
                <p class="text-center text-white/30 text-xs mt-8 tracking-widest">
                    click to explore →
                </p>
            </section>

            <!-- Process Toy: Interactive Layers -->
            <section class="mb-32">
                <h2 class="text-white/40 text-sm tracking-widest mb-12 text-center">
                    layered process
                </h2>
                <div
                    class="relative w-full aspect-video max-w-2xl mx-auto rounded-lg border border-white/10 bg-gradient-to-br from-white/5 to-transparent overflow-hidden"
                    in:fade={{ duration: 400, delay: 300 }}
                >
                    <!-- Background layers responding to pointer position -->
                    <div class="absolute inset-0">
                        {#each processLayers as layer, i}
                            <div
                                class="absolute inset-0 transition-all duration-300"
                                style="background-color: {layer.color}; opacity: {hoveredArtifact >=
                                0
                                    ? 0.3 + (hoveredArtifact === i ? 0.5 : 0)
                                    : 0.3};"
                            ></div>
                        {/each}
                    </div>

                    <!-- Center content -->
                    <div class="absolute inset-0 flex items-center justify-center">
                        <div class="text-center pointer-events-none">
                            <p class="text-white/50 text-sm tracking-widest mb-4">
                                concept → sketch → render → refine
                            </p>
                            <p class="text-white/30 text-xs leading-relaxed max-w-xs">
                                Each piece emerges through iterative exploration, balancing intent with discovery.
                            </p>
                        </div>
                    </div>

                    <!-- Radial glow following pointer (subtle) -->
                    <div
                        class="absolute w-96 h-96 rounded-full blur-3xl pointer-events-none"
                        style="
                            background: radial-gradient(circle, {glowColor} 0%, transparent 70%);
                            left: {mouseX}px;
                            top: {mouseY}px;
                            transform: translate(-50%, -50%);
                            opacity: 0.1;
                            transition: opacity 300ms ease-out;
                        "
                    ></div>
                </div>
            </section>

            <!-- Links & Crosswalks -->
            <section class="mb-32">
                <h2 class="text-white/40 text-sm tracking-widest mb-12 text-center">
                    explore further
                </h2>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <!-- Projects Card -->
                    <button
                        type="button"
                        onclick={() => goto("/projects")}
                        class="group p-8 rounded-lg border border-white/10 hover:border-white/30 bg-white/5 hover:bg-white/10 transition-all duration-300"
                        in:fly={{
                            y: 20,
                            duration: 400,
                            delay: 400,
                            easing: quintOut,
                        }}
                    >
                        <h3 class="text-white text-lg mb-2 group-hover:text-white/80 transition-colors">
                            projects
                        </h3>
                        <p class="text-white/40 text-sm leading-relaxed group-hover:text-white/60 transition-colors">
                            Curated portfolio of visual and interactive works. Each project explores a distinct idea or challenge.
                        </p>
                    </button>

                    <!-- Gallery Card -->
                    <button
                        type="button"
                        onclick={() => goto("/pictures")}
                        class="group p-8 rounded-lg border border-white/10 hover:border-white/30 bg-white/5 hover:bg-white/10 transition-all duration-300"
                        in:fly={{
                            y: 20,
                            duration: 400,
                            delay: 450,
                            easing: quintOut,
                        }}
                    >
                        <h3 class="text-white text-lg mb-2 group-hover:text-white/80 transition-colors">
                            gallery
                        </h3>
                        <p class="text-white/40 text-sm leading-relaxed group-hover:text-white/60 transition-colors">
                            A living collection of visual experiments. Images and installations that inspire and inform.
                        </p>
                    </button>
                </div>
            </section>

            <!-- Micro-bio -->
            <section
                class="mb-12"
                in:fly={{ y: 20, duration: 400, delay: 500, easing: quintOut }}
            >
                <div class="max-w-2xl mx-auto">
                    <p class="text-white/50 text-center leading-relaxed">
                        I'm a creative technologist building tools and experiences that blur the line between art and
                        engineering. Passionate about poetic interactions, computational beauty, and the spaces where design
                        meets code.
                    </p>
                </div>
            </section>

            <!-- Outreach -->
            <section
                class="mb-8 pb-12 border-t border-white/10 pt-12"
                in:fly={{ y: 20, duration: 400, delay: 550, easing: quintOut }}
            >
                <div class="text-center">
                    <p class="text-white/40 text-sm mb-6">
                        interested in collaborating or just want to chat?
                    </p>
                    <button
                        type="button"
                        onclick={() => goto("/contact")}
                        class="text-white/50 hover:text-white transition-colors text-sm tracking-widest border-b border-white/20 hover:border-white/50 pb-2"
                    >
                        get in touch →
                    </button>
                </div>
            </section>
        {/if}
    </div>
</main>

<style>
    @media (max-width: 640px) {
        header {
            margin-top: -32px;
        }

        :global(main) {
            padding-left: 1rem;
            padding-right: 1rem;
        }
    }
</style>
