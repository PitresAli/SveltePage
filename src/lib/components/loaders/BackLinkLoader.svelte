<script>
    // Asset loaded via CSS from static/images
</script>

<div class="loader-wrapper">
    <div class="throbber"></div>
</div>

<style>
    .loader-wrapper {
        width: 3rem;
        height: 3rem;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .throbber {
        width: 100%;
        height: 100%;
        background-color: white; /* Solid white fill */
        -webkit-mask-image: url("/images/Back.svg");
        mask-image: url("/images/Back.svg");
        -webkit-mask-size: contain;
        mask-size: contain;
        -webkit-mask-repeat: no-repeat;
        mask-repeat: no-repeat;
        -webkit-mask-position: center;
        mask-position: center;
        animation: pulse 1.5s infinite cubic-bezier(0.4, 0, 0.6, 1);
    }

    @keyframes pulse {
        0%,
        100% {
            transform: scale(0.9);
            opacity: 0.3; /* More pronounced fade out */
        }
        50% {
            transform: scale(1.1);
            opacity: 1;
        }
    }
</style>
