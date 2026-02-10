<script>
    import { onMount } from "svelte";
    import { fade, scale } from "svelte/transition";
    import { backOut } from "svelte/easing";

    let { onStepChange = () => {}, initialStep = 0 } = $props();

    const processSteps = [
        { id:1, title:"inspired sketch", shortTitle:"sketch", description:"Initial creative exploration—capturing the essence.", icon:"M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5", images:["/images/projects/projects/noid/1/step1.webp","/images/projects/projects/noid/1/RobotPoseFirst.webp"], bgColor:"#f5f0eb" },
        { id:2, title:"research", shortTitle:"research", description:"Deep-dive into humanoid robotics and designs.", icon:"M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z", images:["/images/projects/projects/noid/2/step2.webp"], bgColor:"#e8f0f5" },
        { id:3, title:"requirements", shortTitle:"specs", description:"Defining functional specifications and targets.", icon:"M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4", images:["/images/projects/projects/noid/3/step3.webp"], bgColor:"#f0f5e8" },
        { id:4, title:"final sketches", shortTitle:"refine", description:"Developmental sketches evolving into finalized concepts.", icon:"M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z", images:["/images/projects/projects/noid/4/step4.webp"], bgColor:"#f5f5f0" },
        { id:5, title:"sculpting", shortTitle:"sculpt", description:"Iterating and developing the design through digital sculpting.", icon:"M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z", images:["/images/projects/projects/noid/5/step5.webp"], bgColor:"#f0e8f5" },
        { id:6, title:"optimizing", shortTitle:"optimize", description:"Optimizing the model and mechanisms for manufacturing.", icon:"M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z", images:["/images/projects/projects/noid/6/step6.webp"], bgColor:"#e8f5f0" },
        { id:7, title:"materializing", shortTitle:"build", description:"Bringing the digital model into physical reality.", icon:"M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4", images:["/images/projects/projects/noid/7/step7.webp"], bgColor:"#f5e8e8" },
        { id:8, title:"rendering", shortTitle:"render", description:"Animating and rendering the final humanoid.", icon:"M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z", images:["/images/projects/projects/noid/8/step8.webp","/images/projects/projects/noid/8/Obrázek1.webp","/images/projects/projects/noid/8/Obrázek2.webp"], bgColor:"#f0f0f5" },
    ];

    // Fixed random radius variations (±12.5%, 25% total range)
    const radVar = [1.08, 0.92, 1.12, 0.88, 1.05, 0.95, 1.10, 0.90];

    let activeStep = $state(0);
    let controlRotation = $state(-90);
    let isDragging = $state(false);
    let isSnapping = $state(false);
    let dragStartAngle = $state(0);
    let dragStartRotation = $state(0);
    let containerRef = $state(null);
    let showLightbox = $state(false);
    let lightboxImageIndex = $state(0);
    let sphereScale = $state(1);
    let satelliteSpheres = $state([]);
    let preloadedImages = $state(new Set());
    let innerWidth = $state(1200);
    let innerHeight = $state(800);

    const headerHeight = 80;
    let currentStep = $derived(processSteps[activeStep]);

    // Ellipse scale: pie is 800x800 circle, stretched to fill viewport
    let sX = $derived(Math.min(innerWidth * 0.88 / 800, 1.8));
    let sY = $derived(Math.min((innerHeight - headerHeight) * 0.88 / 800, 1.4));

    // Visual angle: maps SVG angle to visual angle after elliptical stretch
    function vAngle(stepIdx) {
        const a = (stepIdx * 45 - 90) * Math.PI / 180;
        return Math.atan2(sY * Math.sin(a), sX * Math.cos(a)) * 180 / Math.PI;
    }

    // Find closest step for a given visual angle
    function stepFromAngle(angleDeg) {
        let best = 0, minD = Infinity;
        for (let i = 0; i < 8; i++) {
            let d = angleDeg - vAngle(i);
            while (d > 180) d -= 360;
            while (d < -180) d += 360;
            if (Math.abs(d) < minD) { minD = Math.abs(d); best = i; }
        }
        return best;
    }

    $effect(() => {
        if (typeof window !== "undefined") {
            processSteps.forEach(s => s.images.forEach(src => {
                if (!preloadedImages.has(src)) {
                    const img = new Image(); img.src = src;
                    img.onload = () => { preloadedImages.add(src); preloadedImages = new Set(preloadedImages); };
                }
            }));
        }
    });

    $effect(() => { onStepChange(activeStep, processSteps[activeStep]); });

    function getAngle(e, el) {
        const r = el.getBoundingClientRect();
        const x = (e.clientX || e.touches?.[0]?.clientX) - r.left - r.width / 2;
        const y = (e.clientY || e.touches?.[0]?.clientY) - r.top - r.height / 2;
        return Math.atan2(y, x) * 180 / Math.PI;
    }

    function handleDragStart(e) {
        if (showLightbox) return;
        isDragging = true; isSnapping = false;
        if (containerRef) { dragStartAngle = getAngle(e, containerRef); dragStartRotation = controlRotation; }
        e.preventDefault();
    }

    function handleDragMove(e) {
        if (!isDragging || !containerRef) return;
        let diff = getAngle(e, containerRef) - dragStartAngle;
        if (diff > 180) diff -= 360; if (diff < -180) diff += 360;
        controlRotation = dragStartRotation + diff;
        activeStep = stepFromAngle(controlRotation);
        e.preventDefault();
    }

    function handleDragEnd() {
        if (!isDragging) return;
        isDragging = false;
        snapTo(activeStep);
    }

    function snapTo(idx) {
        const target = vAngle(idx);
        let diff = target - controlRotation;
        while (diff > 180) diff -= 360; while (diff < -180) diff += 360;
        isSnapping = true;
        controlRotation += diff;
        setTimeout(() => { isSnapping = false; }, 450);
    }

    function handleSliceClick(index) {
        if (showLightbox) return;
        activeStep = index;
        snapTo(index);
    }

    function handleOffsetClick(e) {
        e.stopPropagation();
        if (showLightbox) return;
        activeStep = (activeStep + 1) % 8;
        snapTo(activeStep);
    }

    function handleCenterClick(e) { e.stopPropagation(); openLightbox(); }

    // Pie slice SVG path (circular, will be CSS-stretched to ellipse)
    function slicePath(i) {
        const R = 400 * radVar[i], a = i * 45 - 90;
        const s = (a - 22.5) * Math.PI / 180, e = (a + 22.5) * Math.PI / 180;
        const x1 = 400 + R * Math.cos(s), y1 = 400 + R * Math.sin(s);
        const x2 = 400 + R * Math.cos(e), y2 = 400 + R * Math.sin(e);
        return `M 400 400 L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`;
    }

    // Lightbox
    function openLightbox() {
        lightboxImageIndex = 0;
        const n = Math.min(currentStep.images.length - 1, 5), sats = [];
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 - Math.PI / 2, r = 180 + Math.random() * 40;
            sats.push({ x: Math.cos(a)*r, y: Math.sin(a)*r, size: 60+Math.random()*40, delay: i*80, imageIndex: i+1 });
        }
        satelliteSpheres = sats; sphereScale = 0;
        setTimeout(() => { showLightbox = true; setTimeout(() => { sphereScale = 1; }, 50); }, 300);
    }
    function closeLightbox() {
        sphereScale = 0;
        setTimeout(() => { showLightbox = false; satelliteSpheres = []; setTimeout(() => { sphereScale = 1; }, 50); }, 300);
    }
    function handleKey(e) {
        if (!showLightbox) return;
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") lightboxImageIndex = Math.max(0, lightboxImageIndex - 1);
        else if (e.key === "ArrowRight") lightboxImageIndex = Math.min(currentStep.images.length - 1, lightboxImageIndex + 1);
    }

    onMount(() => {
        if (initialStep > 0 && initialStep < 8) { activeStep = initialStep; }
        // Defer initial snap so sX/sY are computed
        requestAnimationFrame(() => { controlRotation = vAngle(activeStep); });
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    });
</script>

<svelte:window bind:innerWidth bind:innerHeight />

<div
    class="container"
    bind:this={containerRef}
    onmousedown={handleDragStart}
    onmousemove={handleDragMove}
    onmouseup={handleDragEnd}
    onmouseleave={handleDragEnd}
    ontouchstart={handleDragStart}
    ontouchmove={handleDragMove}
    ontouchend={handleDragEnd}
    role="slider" aria-valuenow={activeStep} aria-valuemin={0} aria-valuemax={7} tabindex="0"
>
    <!-- Scaled pie wrapper (creates ellipse from circle) -->
    <div class="pie-wrap" style:transform="scale({sX},{sY})">
        <svg viewBox="0 0 800 800" class="pie-svg">
            <defs>
                <radialGradient id="sph" cx="35%" cy="30%">
                    <stop offset="0%" stop-color="rgba(255,255,255,0.4)"/>
                    <stop offset="55%" stop-color="rgba(255,255,255,0.08)"/>
                    <stop offset="100%" stop-color="rgba(0,0,0,0.18)"/>
                </radialGradient>
            </defs>
            {#each processSteps as step, i}
                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <g onclick={() => handleSliceClick(i)} style="cursor:pointer">
                    <path d={slicePath(i)} fill={step.bgColor}
                          stroke="white" stroke-width="6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
                    <path d={slicePath(i)} fill="url(#sph)" opacity="0.7"
                          stroke="white" stroke-width="6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
                </g>
            {/each}
        </svg>

        <!-- Icons (inside scaled wrapper, inverse-scaled to stay round) -->
        {#each processSteps as step, i}
            {@const a = (i * 45 - 90) * Math.PI / 180}
            {@const dist = 280 * radVar[i]}
            <div class="icon-slot"
                 style:left="{400 + dist * Math.cos(a)}px"
                 style:top="{400 + dist * Math.sin(a)}px">
                <div class="icon-inner" style:transform="scale({1/sX},{1/sY})">
                    <span class="snum">0{i+1}</span>
                    <svg class="sicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d={step.icon}/>
                    </svg>
                </div>
            </div>
        {/each}
    </div>

    <!-- Center control (OUTSIDE scaled wrapper = stays round) -->
    <div class="ctrl" class:snapping={isSnapping} style:transform="rotate({controlRotation}deg)">
        <div class="dial">
            <button class="handle" style:transform="translateX(187px)" onclick={handleOffsetClick} aria-label="Next step">
                <div class="handle-dot"></div>
            </button>
            <button class="cbtn" style:transform="rotate({-controlRotation}deg)" onclick={handleCenterClick} aria-label="View details">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="3"/>
                    <path d="M12 2v4m0 12v4m10-10h-4M6 12H2m15.07-5.07l-2.83 2.83m-4.48 4.48l-2.83 2.83m0-10.14l2.83 2.83m4.48 4.48l2.83 2.83"/>
                </svg>
            </button>
        </div>
    </div>
</div>

{#if showLightbox}
    <div class="lb-bg" onclick={closeLightbox} transition:fade={{duration:300}}>
        <div class="lb-content" onclick={e=>e.stopPropagation()}>
            <button class="lb-back" onclick={closeLightbox}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5m7-7l-7 7 7 7"/></svg>
                <span>back</span>
            </button>
            <h2 class="lb-title">{currentStep.title}</h2>
            <div class="lb-sphere" style:transform="scale({sphereScale})" transition:scale={{duration:400,easing:backOut}}>
                <img src={currentStep.images[lightboxImageIndex]} alt={currentStep.title} class="lb-img"/>
            </div>
            {#each satelliteSpheres as sat, i}
                {#if currentStep.images[sat.imageIndex]}
                    <button class="lb-sat" style:--x="{sat.x}px" style:--y="{sat.y}px" style:--size="{sat.size}px"
                            onclick={()=>{lightboxImageIndex=sat.imageIndex}} transition:scale={{duration:300,delay:sat.delay,easing:backOut}}>
                        <img src={currentStep.images[sat.imageIndex]} alt=""/>
                    </button>
                {/if}
            {/each}
            <p class="lb-desc">{currentStep.description}</p>
        </div>
    </div>
{/if}

<style>
    .container {
        position: relative; width: 100%; height: calc(100vh - 80px);
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; cursor: grab; user-select: none;
    }
    .container:active { cursor: grabbing; }

    .pie-wrap {
        position: absolute; width: 800px; height: 800px;
        pointer-events: none;
    }
    .pie-svg {
        position: absolute; inset: 0; width: 100%; height: 100%;
        pointer-events: all; overflow: visible;
    }
    .pie-svg g { pointer-events: all; }

    .icon-slot {
        position: absolute; transform: translate(-50%,-50%);
        pointer-events: none; z-index: 2;
    }
    .icon-inner {
        display: flex; flex-direction: column; align-items: center; gap: 6px;
        transform-origin: center;
    }
    .snum { font-family: monospace; font-size: 0.85rem; color: #555; font-weight: 700; }
    .sicon { width: 44px; height: 44px; color: #222; }

    /* Center control */
    .ctrl {
        position: absolute; top: 50%; left: 50%;
        width: 0; height: 0; z-index: 10;
    }
    .ctrl.snapping { transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1); }

    .dial {
        position: absolute; width: 300px; height: 300px;
        transform: translate(-50%,-50%);
        border-radius: 50%;
        background: linear-gradient(145deg, #f0f0f0, #d0d0d0);
        box-shadow: 0 10px 30px rgba(0,0,0,0.15), inset 0 2px 20px rgba(255,255,255,0.8);
    }

    .handle {
        position: absolute; top: 50%; left: 50%; margin: -16px;
        width: 32px; height: 32px; border-radius: 50%;
        background: #fff; border: 1px solid rgba(0,0,0,0.1);
        box-shadow: 0 4px 10px rgba(0,0,0,0.2); cursor: pointer; z-index: 5;
    }
    .handle-dot {
        position: absolute; top: 3px; left: 3px; width: 10px; height: 10px;
        border-radius: 50%; background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.9), transparent 70%);
    }

    .cbtn {
        position: absolute; top: 50%; left: 50%;
        width: 140px; height: 140px; margin: -70px;
        border-radius: 50%; border: none;
        background: linear-gradient(145deg, #222, #000); color: #fff;
        display: flex; align-items: center; justify-content: center;
        cursor: pointer; box-shadow: 0 5px 20px rgba(0,0,0,0.3); z-index: 20;
    }
    .cbtn svg { width: 40px; height: 40px; }

    /* Lightbox */
    .lb-bg { position: fixed; inset: 0; background: rgba(0,0,0,0.9); z-index: 5000; display: flex; align-items: center; justify-content: center; }
    .lb-content { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .lb-back { position: absolute; top: 24px; left: 24px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); padding: 10px 20px; border-radius: 50px; color: #fff; display: flex; gap: 8px; cursor: pointer; }
    .lb-back svg { width: 20px; }
    .lb-title { color: #fff; font-family: "Italiana", serif; font-size: 2.5rem; position: absolute; top: 80px; }
    .lb-img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .lb-sphere { width: 500px; height: 500px; border-radius: 50%; overflow: hidden; box-shadow: 0 20px 80px black; }
    .lb-sat { position: absolute; top: 50%; left: 50%; margin-left: calc(var(--x) - var(--size)/2); margin-top: calc(var(--y) - var(--size)/2); width: var(--size); height: var(--size); border-radius: 50%; overflow: hidden; border: none; padding: 0; background: none; cursor: pointer; }
    .lb-sat img { width: 100%; height: 100%; object-fit: cover; }
    .lb-desc { color: #ccc; position: absolute; bottom: 60px; max-width: 600px; text-align: center; }

    @media (max-width: 850px) {
        .dial { width: 200px; height: 200px; }
        .cbtn { width: 90px; height: 90px; margin: -45px; }
        .cbtn svg { width: 28px; height: 28px; }
        .handle { transform: translateX(125px); }
    }
</style>
