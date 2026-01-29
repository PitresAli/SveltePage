<script>
    import { enhance } from "$app/forms";
    import { fly, fade } from "svelte/transition";
    import { quintOut } from "svelte/easing";
    import { onMount } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";

    let { form } = $props();
    let mounted = $state(false);

    onMount(() => {
        setTimeout(() => (mounted = true), 50);
    });
</script>

<main class="min-h-screen bg-black px-6 py-16">
    <!-- Header with view transition name -->
    <header class="w-full mb-16 text-center">
        <BackButton />
        <h1
            class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent uppercase text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            CONTACTS
        </h1>
    </header>

    <!-- Content area with view transition -->
    <div class="max-w-3xl mx-auto" style="view-transition-name: page-content;">
        {#if mounted}
            {#if form?.success}
                <div
                    class="text-green-400/80 py-6 mb-8"
                    in:fade={{ duration: 300 }}
                >
                    Thank you for your message. I'll get back to you soon.
                </div>
            {/if}

            <form
                method="POST"
                use:enhance
                class="space-y-8"
                in:fly={{ y: 20, duration: 400, delay: 100, easing: quintOut }}
            >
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
                        class="block text-white/40 mb-3 text-sm tracking-wider uppercase"
                    >
                        Name
                    </label>
                    <input
                        id="name"
                        name="name"
                        type="text"
                        class="w-full md:w-2/3 bg-transparent border-b border-white/20
                               text-white py-3 px-1
                               focus:outline-none focus:border-white/50
                               transition-colors"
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
                        class="block text-white/40 mb-3 text-sm tracking-wider uppercase"
                    >
                        Email
                    </label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        class="w-full md:w-2/3 bg-transparent border-b border-white/20
                               text-white py-3 px-1
                               focus:outline-none focus:border-white/50
                               transition-colors"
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
                        class="block text-white/40 mb-3 text-sm tracking-wider uppercase"
                    >
                        Message
                    </label>
                    <textarea
                        id="message"
                        name="message"
                        required
                        rows="5"
                        class="w-full md:w-2/3 bg-transparent border-b border-white/20
                               text-white py-3 px-1
                               focus:outline-none focus:border-white/50
                               transition-colors resize-none"
                    ></textarea>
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
                        class="text-white/60 hover:text-white
                               py-3 transition-colors
                               text-sm tracking-widest uppercase
                               border-b border-transparent hover:border-white/30"
                    >
                        Send Message →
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
                        href="mailto:hello@example.com"
                        class="text-white/50 hover:text-white transition-colors text-sm"
                    >
                        Email
                    </a>
                    <button
                        type="button"
                        class="text-white/50 hover:text-white transition-colors text-sm bg-transparent border-0 p-0 cursor-pointer"
                    >
                        LinkedIn
                    </button>
                    <button
                        type="button"
                        class="text-white/50 hover:text-white transition-colors text-sm bg-transparent border-0 p-0 cursor-pointer"
                    >
                        GitHub
                    </button>
                </div>
            </div>
        {/if}
    </div>
</main>
