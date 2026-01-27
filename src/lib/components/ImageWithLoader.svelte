<script>
    import { fade } from "svelte/transition";
    import Spinner from "./loaders/Spinner.svelte";

    let {
        src,
        alt,
        class: className = "",
        style = "",
        onclick,
        onmouseenter,
        onmouseleave,
        onmousemove,
        onkeydown,
        role = "img",
        tabindex = -1,
        ...rest
    } = $props();

    let loaded = $state(false);
    let error = $state(false);

    function handleLoad() {
        loaded = true;
    }

    function handleError() {
        error = true;
        loaded = true; // Stop spinner on error
    }
</script>

<div
    class="image-loader-container relative overflow-hidden {className}"
    {style}
    {role}
    tabindex={onclick ? (tabindex >= 0 ? tabindex : 0) : -1}
    {onclick}
    {onmouseenter}
    {onmouseleave}
    {onmousemove}
    {onkeydown}
>
    {#if !loaded}
        <div
            class="absolute inset-0 flex items-center justify-center bg-zinc-900 z-0"
            out:fade={{ duration: 300 }}
        >
            <Spinner size="w-8 h-8" />
        </div>
    {/if}

    <img
        {src}
        {alt}
        class="w-full h-full object-cover transition-opacity duration-500 {loaded
            ? 'opacity-100'
            : 'opacity-0'}"
        onload={handleLoad}
        onerror={handleError}
        draggable="false"
        {...rest}
    />
</div>
