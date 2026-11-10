<script>
    import { eclipseState } from "$lib/state.svelte.js";
    let { href = "/", onclick = null, rippleOpacityFactor = 1.0, viewTransitionName = "back-button" } = $props();

    // Derived theme color matching the shine ring
    let themeColor = $derived(
        eclipseState.theme?.glowColor?.replace(/[\d.]+\)$/g, "1.0)") || "white",
    );
    let mouseX = $state(50);
    let mouseY = $state(50);
    let isHovered = $state(false);
    let rippleKey = $state(0);

    function handleClick(e) {
        if (onclick) {
            e.preventDefault();
            onclick(e);
        }
    }

    function handleMouseMove(e) {
        const rect = e.currentTarget.getBoundingClientRect();
        mouseX = ((e.clientX - rect.left) / rect.width) * 100;
        mouseY = ((e.clientY - rect.top) / rect.height) * 100;
    }

    function handleMouseEnter() {
        isHovered = true;
        rippleKey++;
    }
</script>

<a
    {href}
    onclick={handleClick}
    class="group inline-block transition-transform hover:scale-110 duration-500 relative"
    style="--ripple-opacity: {rippleOpacityFactor}; transform: translateZ(0); will-change: transform; backface-visibility: hidden;"
    onmousemove={handleMouseMove}
    onmouseenter={handleMouseEnter}
    onmouseleave={() => (isHovered = false)}
    aria-label="Back"
>
    <!-- Container with aspect ratio of the SVG (221/152 ≈ 1.45) -->
    <div
        class="relative flex items-center justify-center p-2"
        style={`width: var(--common-navigation-width, 70px); height: var(--common-navigation-height, 48px); ${viewTransitionName ? "view-transition-name: " + viewTransitionName + ";" : ""}`}
    >
        <!-- The original back image (Now fully opaque) -->
        <img
            src="/images/Back.png"
            alt=""
            draggable="false"
            oncontextmenu={(e) => e.preventDefault()}
            class="absolute inset-0 w-full h-full object-contain transition-opacity duration-700 pointer-events-none select-none"
            style="-webkit-touch-callout: none; filter: brightness({isHovered ? 1.7 : 1.3}) contrast({isHovered ? 1.0 : 1.2});"
        />

        <!-- SVG Layer -->
        <svg
            class="absolute inset-0 w-full h-full pointer-events-none overflow-visible opacity-0 group-hover:opacity-100 transition-opacity duration-500"
            viewBox="0 0 221 152"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <defs>
                <!-- Glint gradient that follows the mouse -->
                <radialGradient
                    id="strokeGlint"
                    cx="{mouseX}%"
                    cy="{mouseY}%"
                    r="40%"
                    gradientUnits="objectBoundingBox"
                >
                    <stop
                        offset="0%"
                        stop-color={themeColor}
                        stop-opacity="1"
                    />
                    <stop offset="60%" stop-color="#cccccc" stop-opacity="1" />
                    <stop offset="100%" stop-color="#999999" stop-opacity="1" />
                </radialGradient>

                <!-- Mask for the stroke shape - using a thicker stroke for the mask -->
                <mask id="strokeShapeMask">
                    <g transform="matrix(1,0,0,1,-14.818073,-49.0428)">
                        <g
                            transform="matrix(0.336964,0,0,0.336964,-946.846873,-186.356771)"
                        >
                            <path
                                d="M2853.906,924.005C3039.147,924.005 3180.89,911.687 3180.89,698.589C3180.89,911.687 3322.633,924.005 3507.874,924.005C3322.633,924.005 3180.89,936.323 3180.89,1149.421C3180.89,936.323 3039.147,924.005 2853.906,924.005ZM2958.856,924.005C2983.748,925.884 3007.195,928.904 3028.855,933.715C3079.61,944.989 3120.616,966.098 3147.709,1005.061C3164.399,1029.064 3175.821,1059.892 3180.89,1099.496C3185.959,1059.892 3197.381,1029.064 3214.072,1005.061C3241.164,966.098 3282.171,944.989 3332.925,933.715C3354.586,928.904 3378.032,925.884 3402.924,924.005C3378.032,922.126 3354.586,919.106 3332.925,914.295C3282.171,903.021 3241.164,881.912 3214.072,842.949C3197.381,818.945 3185.959,788.118 3180.89,748.514C3175.821,788.118 3164.399,818.945 3147.709,842.949C3120.616,881.912 3079.61,903.021 3028.855,914.295C3007.195,919.106 2983.748,922.126 2958.856,924.005Z"
                                stroke="white"
                                stroke-width="4"
                                fill="white"
                            />
                        </g>
                    </g>
                </mask>
            </defs>

            <!-- Base Stroke (Subtle but thicker) -->
            <g transform="matrix(1,0,0,1,-14.818073,-49.0428)">
                <g
                    transform="matrix(0.336964,0,0,0.336964,-946.846873,-186.356771)"
                >
                    <path
                        d="M2853.906,924.005C3039.147,924.005 3180.89,911.687 3180.89,698.589C3180.89,911.687 3322.633,924.005 3507.874,924.005C3322.633,924.005 3180.89,936.323 3180.89,1149.421C3180.89,936.323 3039.147,924.005 2853.906,924.005ZM2958.856,924.005C2983.748,925.884 3007.195,928.904 3028.855,933.715C3079.61,944.989 3120.616,966.098 3147.709,1005.061C3164.399,1029.064 3175.821,1059.892 3180.89,1099.496C3185.959,1059.892 3197.381,1029.064 3214.072,1005.061C3241.164,966.098 3282.171,944.989 3332.925,933.715C3354.586,928.904 3378.032,925.884 3402.924,924.005C3378.032,922.126 3354.586,919.106 3332.925,914.295C3282.171,903.021 3241.164,881.912 3214.072,842.949C3197.381,818.945 3185.959,788.118 3180.89,748.514C3175.821,788.118 3164.399,818.945 3147.709,842.949C3120.616,881.912 3079.61,903.021 3028.855,914.295C3007.195,919.106 2983.748,922.126 2958.856,924.005Z"
                        stroke={isHovered ? themeColor : "#999999"}
                        stroke-width="2.5"
                        fill="none"
                        class="transition-colors duration-300"
                    />
                </g>
            </g>

            <!-- Glint Layer (Clipped to stroke) -->
            <rect
                width="100%"
                height="100%"
                fill="url(#strokeGlint)"
                mask="url(#strokeShapeMask)"
                class="transition-opacity duration-300 {isHovered
                    ? 'opacity-100'
                    : 'opacity-0'}"
            />

            <!-- Ripple Layer (Re-triggers every hover via rippleKey) -->
            {#key rippleKey}
                {#if rippleKey > 0}
                    <g transform="matrix(1,0,0,1,-14.818073,-49.0428)">
                        <g
                            transform="matrix(0.336964,0,0,0.336964,-946.846873,-186.356771)"
                        >
                            <path
                                d="M2853.906,924.005C3039.147,924.005 3180.89,911.687 3180.89,698.589C3180.89,911.687 3322.633,924.005 3507.874,924.005C3322.633,924.005 3180.89,936.323 3180.89,1149.421C3180.89,936.323 3039.147,924.005 2853.906,924.005ZM2958.856,924.005C2983.748,925.884 3007.195,928.904 3028.855,933.715C3079.61,944.989 3120.616,966.098 3147.709,1005.061C3164.399,1029.064 3175.821,1059.892 3180.89,1099.496C3185.959,1059.892 3197.381,1029.064 3214.072,1005.061C3241.164,966.098 3282.171,944.989 3332.925,933.715C3354.586,928.904 3378.032,925.884 3402.924,924.005C3378.032,922.126 3354.586,919.106 3332.925,914.295C3282.171,903.021 3241.164,881.912 3214.072,842.949C3197.381,818.945 3185.959,788.118 3180.89,748.514C3175.821,788.118 3164.399,818.945 3147.709,842.949C3120.616,881.912 3079.61,903.021 3028.855,914.295C3007.195,919.106 2983.748,922.126 2958.856,924.005Z"
                                stroke={themeColor}
                                stroke-width="4"
                                fill="none"
                                class="ripple-path"
                            />
                        </g>
                    </g>
                {/if}
            {/key}
        </svg>
    </div>
</a>

<style>
    .ripple-path {
        animation: ripple 0.7s cubic-bezier(0.2, 0, 0.2, 1) forwards;
        transform-box: fill-box;
        transform-origin: center;
        pointer-events: none;
    }

    @keyframes ripple {
        0% {
            transform: scale(1);
            opacity: 0;
            stroke-width: 4;
        }
        20% {
            opacity: calc(0.3 * var(--ripple-opacity, 1));
            stroke-width: 6;
            filter: blur(0.5px);
        }
        100% {
            transform: scale(1.1);
            opacity: 0;
            stroke-width: 0.5;
            filter: blur(2px);
        }
    }
</style>
