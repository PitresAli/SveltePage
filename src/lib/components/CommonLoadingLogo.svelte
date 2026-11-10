<script>
    let { label = "Loading image", decorative = false } = $props();
</script>
<div class="common-loading-logo" role={decorative ? undefined : "status"} aria-label={decorative ? undefined : label} aria-hidden={decorative ? "true" : undefined}><span aria-hidden="true"></span></div>
<style>
    .common-loading-logo { display: grid; place-items: center; width: var(--common-navigation-width, 70px); height: var(--common-navigation-height, 48px); }
    span { width: 100%; height: 100%; background: #fff; -webkit-mask: url("/images/Back.svg") center / contain no-repeat; mask: url("/images/Back.svg") center / contain no-repeat; animation: pulse 1.2s cubic-bezier(.4,0,.6,1) infinite; }
    @keyframes pulse { 0%,100% { opacity: .28; transform: scale(.82); } 50% { opacity: 1; transform: scale(1.12); } }
    @media (prefers-reduced-motion: reduce) { span { animation: none; opacity: .75; } }
</style>
