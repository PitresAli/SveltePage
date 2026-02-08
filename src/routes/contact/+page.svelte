<script>
    import { enhance } from "$app/forms";
    import { fly, fade } from "svelte/transition";
    import { quintOut } from "svelte/easing";
    import { onMount } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import ContactSkeleton from "$lib/components/loaders/ContactSkeleton.svelte";

    let { form } = $props();
    let mounted = $state(false);
    let loading = $state(false);
    let formElement = $state(null);

    onMount(() => {
        setTimeout(() => (mounted = true), 50);
    });

    // Reset form on success
    $effect(() => {
        if (form?.success && formElement) {
            formElement.reset();
        }
    });
</script>

<main class="min-h-screen bg-black px-6 py-16">
    <!-- Skeleton while loading -->
    {#if !mounted}
        <div transition:fade={{ duration: 300 }}>
            <ContactSkeleton />
        </div>
    {/if}

    <!-- Header with view transition name -->
    <header class="w-full mb-16 text-center" class:opacity-0={!mounted}>
        <BackButton />
        <h1
            class="text-[2.81rem] sm:text-[3.375rem] md:text-[4.5rem] lg:text-[5.625rem] xl:text-[6.75rem] bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            contacts
        </h1>
    </header>

    <!-- Content area with view transition -->
    <div class="max-w-3xl mx-auto" style="view-transition-name: page-content;">
        {#if mounted}
            <!-- Success message -->
            {#if form?.success}
                <div
                    class="bg-green-500/10 border border-green-500/30 rounded-lg px-6 py-4 mb-8"
                    in:fade={{ duration: 300 }}
                >
                    <p class="text-green-400">
                        ✓ Thank you for your message! I'll get back to you soon.
                    </p>
                </div>
            {/if}

            <!-- Error message -->
            {#if form?.error}
                <div
                    class="bg-red-500/10 border border-red-500/30 rounded-lg px-6 py-4 mb-8"
                    in:fade={{ duration: 300 }}
                >
                    <p class="text-red-400">
                        {form.error}
                    </p>
                </div>
            {/if}

            <form
                bind:this={formElement}
                method="POST"
                use:enhance={() => {
                    loading = true;
                    return async ({ update }) => {
                        loading = false;
                        await update();
                    };
                }}
                class="space-y-8"
                in:fly={{ y: 20, duration: 400, delay: 100, easing: quintOut }}
            >
                <!-- Honeypot field - hidden from users, bots fill it -->
                <input
                    type="text"
                    name="website"
                    class="hidden"
                    tabindex="-1"
                    autocomplete="off"
                    aria-hidden="true"
                />

                <div
                    in:fly={{
                        y: 20,
                        duration: 400,
                        delay: 150,
                        easing: quintOut,
                    }}
                >
                    <label
                        for="name"
                        class="block text-white/40 mb-3 text-sm tracking-wider"
                    >
                        name <span class="text-red-400">*</span>
                    </label>
                    <input
                        id="name"
                        name="name"
                        type="text"
                        required
                        value={form?.name ?? ""}
                        disabled={loading}
                        class="w-full md:w-2/3 bg-transparent border-b border-white/20
                               text-white py-3 px-1
                               focus:outline-none focus:border-white/50
                               transition-colors disabled:opacity-50"
                    />
                </div>

                <div
                    in:fly={{
                        y: 20,
                        duration: 400,
                        delay: 200,
                        easing: quintOut,
                    }}
                >
                    <label
                        for="email"
                        class="block text-white/40 mb-3 text-sm tracking-wider"
                    >
                        email <span class="text-red-400">*</span>
                    </label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        required
                        value={form?.email ?? ""}
                        disabled={loading}
                        class="w-full md:w-2/3 bg-transparent border-b border-white/20
                               text-white py-3 px-1
                               focus:outline-none focus:border-white/50
                               transition-colors disabled:opacity-50"
                    />
                </div>

                <div
                    in:fly={{
                        y: 20,
                        duration: 400,
                        delay: 250,
                        easing: quintOut,
                    }}
                >
                    <label
                        for="message"
                        class="block text-white/40 mb-3 text-sm tracking-wider"
                    >
                        message <span class="text-red-400">*</span>
                    </label>
                    <textarea
                        id="message"
                        name="message"
                        required
                        rows="5"
                        disabled={loading}
                        class="w-full md:w-2/3 bg-transparent border-b border-white/20
                               text-white py-3 px-1
                               focus:outline-none focus:border-white/50
                               transition-colors resize-none disabled:opacity-50"
                        >{form?.message ?? ""}</textarea
                    >
                </div>

                <div
                    in:fly={{
                        y: 20,
                        duration: 400,
                        delay: 300,
                        easing: quintOut,
                    }}
                >
                    <button
                        type="submit"
                        disabled={loading}
                        class="text-white/60 hover:text-white
                               py-3 transition-colors
                               text-sm tracking-widest
                               border-b border-transparent hover:border-white/30
                               disabled:opacity-50 disabled:cursor-not-allowed
                               flex items-center gap-2"
                    >
                        {#if loading}
                            <span
                                class="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"
                            ></span>
                            sending...
                        {:else}
                            send message →
                        {/if}
                    </button>
                </div>
            </form>

            <!-- Social links -->
            <div
                class="mt-20 pt-12 border-t border-white/10"
                in:fly={{ y: 20, duration: 400, delay: 400, easing: quintOut }}
            >
                <p class="text-white/30 text-sm mb-6">Or reach out directly</p>
                <div class="flex gap-8">
                    <a
                        href="mailto:alipitres@gmail.com"
                        class="text-white/50 hover:text-white transition-colors text-sm"
                    >
                        Email
                    </a>
                    <a
                        href="https://linkedin.com/in/yourprofile"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-white/50 hover:text-white transition-colors text-sm"
                    >
                        LinkedIn
                    </a>
                    <a
                        href="https://github.com/yourusername"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-white/50 hover:text-white transition-colors text-sm"
                    >
                        GitHub
                    </a>
                </div>
            </div>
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
