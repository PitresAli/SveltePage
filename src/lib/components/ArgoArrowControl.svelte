<script>
    let {
        direction = "next", // 'prev' | 'next' | 'down'
        size = 56,
        label = null,
        onclick = null,
        secondary = false,
    } = $props();
</script>

<button
    class="arrow-control"
    class:arrow-control--secondary={secondary}
    style="width: {size}px; height: {size}px;"
    aria-label={label ?? (direction === "prev" ? "Previous" : direction === "down" ? "Continue" : "Next")}
    onclick={(e) => onclick?.(e)}
>
    <svg viewBox="0 0 100 100" class="arrow-svg" aria-hidden="true">
        <circle
            class="ring"
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="currentColor"
            stroke-width="1"
            stroke-dasharray="72 217"
            stroke-dashoffset="0"
            pathLength="289"
            transform="rotate(-90 50 50)"
        />
        {#if direction === "down"}
            <path class="chevron" d="M26 40 L50 64 L74 40" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
        {:else}
            <g transform={direction === "prev" ? "translate(8,0) scale(-1,1) translate(-100,0)" : ""}>
                <path class="chevron" d="M34 34 L58 50 L34 66" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
            </g>
        {/if}
    </svg>
</button>

<style>
    .arrow-control {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        padding: 0;
        color: var(--argo-text, rgba(255, 255, 255, 0.7));
        cursor: pointer;
        outline: none;
        border-radius: 50%;
        transition:
            color 260ms ease,
            transform 260ms cubic-bezier(0.4, 0, 0.2, 1);
    }

    .arrow-control::before {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background: radial-gradient(
            circle at center,
            currentColor 0%,
            transparent 65%
        );
        opacity: 0;
        filter: blur(10px);
        transition: opacity 260ms ease;
        pointer-events: none;
    }

    .arrow-control:hover,
    .arrow-control:focus-visible {
        color: var(--argo-text, #fff);
        transform: scale(1.05);
    }

    .arrow-control:hover::before,
    .arrow-control:focus-visible::before {
        opacity: 0.14;
    }

    .arrow-control:active {
        transform: scale(0.94);
    }

    .arrow-svg {
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
    }

    .ring {
        opacity: 0;
        transition:
            opacity 260ms ease,
            stroke-dashoffset 500ms cubic-bezier(0.4, 0, 0.2, 1);
    }

    .chevron {
        transition:
            transform 300ms cubic-bezier(0.22, 1, 0.36, 1),
            opacity 220ms ease;
    }

    .arrow-control:hover .ring {
        opacity: 1;
        stroke-dashoffset: -434;
    }

    .arrow-control:hover .chevron {
        transform: translateX(4px);
    }

    .arrow-control-secondary .chevron {
        opacity: 0.45;
    }

    .arrow-control--secondary {
        color: rgba(255, 255, 255, 0.4);
    }

    .arrow-control--secondary:hover {
        color: rgba(255, 255, 255, 0.85);
    }
</style>