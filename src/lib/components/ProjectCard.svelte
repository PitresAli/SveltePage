<script>
    let { title, description, year, image } = $props();
</script>

<a href="/projects/{title}" class="block group">
    <article class="relative overflow-hidden">
        <!-- Image container -->
        {#if image}
            <div class="aspect-video mb-4 overflow-hidden bg-white/5">
                <img
                    src={image}
                    alt={title}
                    class="w-full h-full object-cover opacity-80
                           group-hover:opacity-100 group-hover:scale-105
                           transition-all duration-500"
                />
            </div>
        {:else}
            <div class="aspect-video mb-4 bg-white/5"></div>
        {/if}

        <!-- Content -->
        <div class="space-y-2">
            <div class="flex justify-between items-baseline">
                <h3
                    class="text-xl font-medium text-white group-hover:text-white/80 transition-colors"
                >
                    {title}
                </h3>
                <span class="text-sm text-white/30 tabular-nums">
                    {year}
                </span>
            </div>
            <p class="text-white/40 text-sm leading-relaxed line-clamp-2">
                {description}
            </p>
        </div>

        <!-- Subtle hover indicator -->
        <div
            class="absolute bottom-0 left-0 w-0 h-px bg-white/30
                    group-hover:w-full transition-all duration-500"
        ></div>
    </article>
</a>
