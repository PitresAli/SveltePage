<script>
    import { fly, fade } from "svelte/transition";
    import { quintOut } from "svelte/easing";
    import { onMount } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import WorkSkeleton from "$lib/components/loaders/WorkSkeleton.svelte";

    let mounted = $state(false);

    onMount(() => {
        setTimeout(() => (mounted = true), 50);
    });

    // Sample work experience data
    const experiences = [
        {
            role: "Senior Developer",
            company: "Tech Corp",
            period: "2023 - Present",
            description:
                "Leading development of innovative solutions and mentoring junior developers.",
        },
        {
            role: "Full Stack Developer",
            company: "Startup Inc",
            period: "2021 - 2023",
            description:
                "Built scalable web applications using modern frameworks and cloud technologies.",
        },
        {
            role: "Junior Developer",
            company: "Agency Co",
            period: "2019 - 2021",
            description:
                "Developed client websites and internal tools using various technologies.",
        },
    ];

    const skills = [
        "JavaScript",
        "TypeScript",
        "Svelte",
        "React",
        "Node.js",
        "Python",
        "SQL",
        "GraphQL",
        "AWS",
        "Docker",
        "Git",
        "Figma",
    ];
</script>

<main class="min-h-screen bg-black px-6 py-16">
    <!-- Skeleton while loading -->
    {#if !mounted}
        <div transition:fade={{ duration: 300 }}>
            <WorkSkeleton
                experienceCount={experiences.length}
                skillCount={skills.length}
            />
        </div>
    {/if}

    <!-- Header with view transition name -->
    <header class="w-full mb-16 text-center" class:opacity-0={!mounted}>
        <BackButton />
        <h1
            class="text-[2.81rem] sm:text-[3.375rem] md:text-[4.5rem] lg:text-[5.625rem] xl:text-[6.75rem] bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            work
        </h1>
    </header>

    <!-- Content area with view transition -->
    <div class="max-w-4xl mx-auto" style="view-transition-name: page-content;">
        {#if mounted}
            <!-- Experience Section -->
            <section
                class="mb-20"
                in:fly={{ y: 20, duration: 400, delay: 100, easing: quintOut }}
            >
                <h2 class="text-white/40 text-sm tracking-widest mb-8">
                    experience
                </h2>
                <div class="space-y-12">
                    {#each experiences as exp, i}
                        <article
                            class="group"
                            in:fly={{
                                y: 20,
                                duration: 400,
                                delay: 150 + i * 80,
                                easing: quintOut,
                            }}
                        >
                            <div
                                class="flex flex-col md:flex-row md:items-baseline md:justify-between gap-2 mb-3"
                            >
                                <h3 class="text-xl text-white">
                                    {exp.role}
                                    <span class="text-white/40 font-light">
                                        at
                                    </span>
                                    {exp.company}
                                </h3>
                                <span
                                    class="text-white/30 text-sm tabular-nums"
                                >
                                    {exp.period}
                                </span>
                            </div>
                            <p class="text-white/40 leading-relaxed">
                                {exp.description}
                            </p>
                            <div
                                class="h-px bg-white/10 mt-8 group-last:hidden"
                            ></div>
                        </article>
                    {/each}
                </div>
            </section>

            <!-- Skills Section -->
            <section
                class="mb-20"
                in:fly={{ y: 20, duration: 400, delay: 400, easing: quintOut }}
            >
                <h2 class="text-white/40 text-sm tracking-widest mb-8">
                    skills
                </h2>
                <div class="flex flex-wrap gap-3">
                    {#each skills as skill, i}
                        <span
                            class="text-white/50 text-sm py-2 px-4 border border-white/10
                                   hover:border-white/30 hover:text-white/80 transition-colors"
                            in:fly={{
                                y: 10,
                                duration: 300,
                                delay: 450 + i * 30,
                                easing: quintOut,
                            }}
                        >
                            {skill}
                        </span>
                    {/each}
                </div>
            </section>

            <!-- Download Resume -->
            <section
                in:fly={{ y: 20, duration: 400, delay: 600, easing: quintOut }}
            >
                <button
                    type="button"
                    class="inline-block text-white/50 hover:text-white
                           py-3 transition-colors
                           text-sm tracking-widest
                           border-b border-white/20 hover:border-white/50 bg-transparent border-t-0 border-l-0 border-r-0 cursor-pointer"
                >
                    download resume →
                </button>
            </section>
        {/if}
    </div>
</main>

<style>
    @media (max-width: 640px) {
        header {
            margin-top: -32px;
        }
    }
</style>
