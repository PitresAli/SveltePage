<script>
    import PetalGlass from "./PetalGlass.svelte";

    let { onStepChange } = $props();

    // ── Data ──────────────────────────────────────────────────────────────
    // 8 Steps exactly.
    const processSteps = [
        {
            id: 1,
            title: "inspired sketch",
            shortTitle: "sketch",
            description: "Initial creative exploration—capturing the essence.",
            images: [
                "/images/projects/projects/noid/1/step1.webp",
                "/images/projects/projects/noid/1/RobotPoseFirst.webp",
            ],
            bgColor: "#f5f0eb",
        },
        {
            id: 2,
            title: "research",
            shortTitle: "research",
            description: "Deep-dive into humanoid robotics and designs.",
            images: ["/images/projects/projects/noid/2/step2.webp"],
            bgColor: "#e8f0f5",
        },
        {
            id: 3,
            title: "requirements",
            shortTitle: "specs",
            description: "Defining functional specifications and targets.",
            images: ["/images/projects/projects/noid/3/step3.webp"],
            bgColor: "#f0f5e8",
        },
        {
            id: 4,
            title: "final sketches",
            shortTitle: "refine",
            description: "Developmental sketches evolving into finalized concepts.",
            images: ["/images/projects/projects/noid/4/step4.webp"],
            bgColor: "#f5f5f0",
        },
        {
            id: 5,
            title: "sculpting",
            shortTitle: "sculpt",
            description: "Iterating and developing the design through digital sculpting.",
            images: ["/images/projects/projects/noid/5/step5.webp"],
            bgColor: "#f0e8f5",
        },
        {
            id: 6,
            title: "optimizing",
            shortTitle: "optimize",
            description: "Optimizing the model and mechanisms for manufacturing.",
            images: ["/images/projects/projects/noid/6/step6.webp"],
            bgColor: "#e8f5f0",
        },
        {
            id: 7,
            title: "materializing",
            shortTitle: "build",
            description: "Bringing the digital model into physical reality.",
            images: ["/images/projects/projects/noid/7/step7.webp"],
            bgColor: "#f5e8e8",
        },
        {
            id: 8,
            title: "rendering",
            shortTitle: "render",
            description: "Animating and rendering the final humanoid.",
            images: [
                "/images/projects/projects/noid/8/step8.webp",
                "/images/projects/projects/noid/8/Obrázek1.webp",
                "/images/projects/projects/noid/8/Obrázek2.webp",
            ],
            bgColor: "#f0f0f5",
        },
    ];

    // ── Container size ────────────────────────────────────────────────────
    let containerWidth  = $state(0);
    let containerHeight = $state(0);

    let POD_SIZE = $state(400);
    let AXIS_GAP = $state(20);

    $effect(() => {
        if (containerWidth > 0 && containerHeight > 0) {
            // Leave 160px padding to prevent overlap with sticky page header
            const maxH = Math.round(Math.max(containerHeight - 160, 400));
            
            const halfW = containerWidth / 2;
            AXIS_GAP = Math.round(Math.max(halfW * 0.08, 20));
            const maxW = Math.round(Math.max(halfW - AXIS_GAP - 40, 200));
            
            // To make it a circle, width and height must be equal.
            POD_SIZE = Math.min(maxW, maxH);
        }
    });

    let POD_W = $derived(POD_SIZE);
    let POD_H = $derived(POD_SIZE);

    // 50% corner radius for a perfect circle.
    // We subtract 1 so the PetalGlass polygon doesn't degenerate to a zero-area point.
    let POD_R = $derived(Math.max(1, Math.round(POD_SIZE / 2) - 1));

    // ── Ring constants ─────────────────────────────────────────────────────
    const N = processSteps.length; // 8 pods (ensures 180 deg is exactly opposite)
    const STEP_DEG = 360 / N;      // 45

    // ── Continuous monotonic rotation ─────────────────────────────────────
    let rotationCount = $state(0);
    let targetCount   = $state(0);
    let animationFrame;

    $effect(() => {
        const _ = targetCount;
        if (typeof window !== "undefined") {
            cancelAnimationFrame(animationFrame);
            animationFrame = requestAnimationFrame(animate);
        }
    });

    let wobbleIntensity = $state(0);
    let wobblePhase = $state(0);
    // Random phase offsets so each pod wobbles asynchronously
    const wobbleSeeds = Array.from({ length: N }, () => Math.random() * Math.PI * 2);

    function animate() {
        const diff = targetCount - rotationCount;
        let isAnimating = false;

        if (Math.abs(diff) > 0.0005) {
            const absDiff = Math.abs(diff);
            const t = Math.min(1, absDiff);
            // Snappier transition speed
            const lerp = 0.025 + 0.065 * t;
            rotationCount += diff * lerp;
            isAnimating = true;
        } else {
            rotationCount = targetCount;
        }

        // Wobble physics
        if (wobbleIntensity > 0.01) {
            wobbleIntensity *= 0.90; // Decay rate
            wobblePhase += 0.35;     // Oscillation speed
            isAnimating = true;
        } else {
            wobbleIntensity = 0;
        }

        if (isAnimating) {
            animationFrame = requestAnimationFrame(animate);
        }
    }

    let baseAngle = $derived(rotationCount * STEP_DEG);

    function podAngle(i) {
        return ((i * STEP_DEG - baseAngle) % 360 + 360) % 360;
    }

    let angles = $derived(Array.from({ length: N }, (_, i) => podAngle(i)));

    function handleNext() { targetCount += 1; triggerWobble(); emitStep(); }
    function handlePrev() { targetCount -= 1; triggerWobble(); emitStep(); }

    function triggerWobble() {
        wobbleIntensity = 1.0;
        wobblePhase = 0;
    }

    function emitStep() {
        if (!onStepChange) return;
        const activePodIdx = ((Math.round(targetCount)) % N + N) % N;
        onStepChange(activePodIdx, processSteps[activePodIdx]);
    }

    // ── Pod content mapping ────────────────────────────────────────────────
    let pods = $derived(
        Array.from({ length: N }, (_, i) => {
            // For a revolving door, when Pod `i` is at 0 deg (Left, Front visible),
            // Pod `opp` is at 180 deg (Right, Back visible).
            // We want the Right pod's back to show the description of the Left pod.
            const opp = (i + N / 2) % N;
            return {
                index: i,
                frontImage: processSteps[i].images[0],
                // Map the description of the OPPOSITE pod to this pod's back face
                backTitle: processSteps[opp].title,
                backDescription: processSteps[opp].description,
                stepIndex: opp
            };
        })
    );

    // ── Opacity S-Curve (Smootherstep) ─────────────────────────────────────
    function smootherstep(x) {
        return x * x * x * (x * (x * 6 - 15) + 10);
    }
    
    // A single opacity for the pod (faces and borders)
    function getPodOpacity(angle) {
        const dFront = Math.min(angle, 360 - angle);
        const dBack = Math.abs(angle - 180);
        const d = Math.min(dFront, dBack);
        
        // Front hemisphere (Z > 0) is 0 -> 180 degrees. Back hemisphere (Z < 0) is 180 -> 360 degrees.
        // We want pods moving in front to completely disappear (0% opacity) so they don't block the view.
        // We want pods in the back queue to remain faintly visible (20% opacity).
        const isBack = angle > 180 && angle < 360;
        const minOp = isBack ? 0.2 : 0.0;
        
        if (d >= 40) return minOp; // Fully faded out state
        
        const x = 1 - (d / 40);
        // S-curve interpolating from minOp to 1.0
        return minOp + (1.0 - minOp) * smootherstep(x);
    }

    // ── SDF polygon for PetalGlass ─────────────────────────────────────────
    let polygonVertices = $derived([
        POD_R, POD_R,
        POD_W - POD_R, POD_R,
        POD_W - POD_R, POD_H - POD_R,
        POD_R, POD_H - POD_R,
    ]);

    // ── Touch / swipe ──────────────────────────────────────────────────────
    let touchStartX = 0;
    function onTouchStart(e) { touchStartX = e.touches[0].clientX; }
    function onTouchEnd(e) {
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (dx > 50) handlePrev();
        else if (dx < -50) handleNext();
    }
</script>

<div class="carousel-wrap" bind:clientWidth={containerWidth} bind:clientHeight={containerHeight} ontouchstart={onTouchStart} ontouchend={onTouchEnd}>
    <button class="nav-btn prev" onclick={handlePrev} aria-label="Previous">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M15 18l-6-6 6-6"/>
        </svg>
    </button>
    <button class="nav-btn next" onclick={handleNext} aria-label="Next">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 18l6-6-6-6"/>
        </svg>
    </button>

    <div class="scene">
        <div class="ring">
            {#each pods as pod, i}
                {@const angle = angles[i]}
                {@const podOp = getPodOpacity(angle)}
                {@const sx = 1 + Math.sin(wobblePhase + wobbleSeeds[i]) * 0.15 * wobbleIntensity}
                {@const sy = 1 - Math.sin(wobblePhase + wobbleSeeds[i]) * 0.15 * wobbleIntensity}

                <!-- Depth logic: Pods at 180 (back) are 50% smaller and 50% closer to axis than at 0 (front) -->
                {@const dFront = Math.min(angle, 360 - angle)}
                {@const k = dFront / 180}
                {@const depthScale = 1.0 - 0.5 * k}
                {@const depthGap = AXIS_GAP * (1.0 - 0.75 * k)}

                <!-- ALL pods are rendered so you can see behind them. -->
                <div class="pod"
                    style:width="{POD_W}px"
                    style:height="{POD_H}px"
                    style:top="{-POD_H / 2}px"
                    style:margin-left="{-POD_W}px"
                    style:transform="rotateY({angle}deg) translateX({-depthGap}px)"
                    style:--pod-r="{POD_R}px"
                >
                    
                    <div class="pod-squish" style:transform="scale({sx * depthScale}, {sy * depthScale})">
                        <!-- STACKED 3D BORDER: 3 layers (down from 5) for performance -->
                        {#each [-1.5, 0, 1.5] as zOffset}
                            <div class="stacked-border" style:transform="translateZ({zOffset}px)" style:opacity="{podOp}">
                                {#if zOffset === 0}
                                    <div class="border-glass-fill"></div>
                                {/if}
                            </div>
                        {/each}

                        <!-- FRONT FACE: image -->
                        <div class="face front" style:border-radius="{POD_R}px" style:opacity="{podOp}">
                            {#if pod.frontImage && podOp > 0.01}
                                {#if podOp > 0.1}
                                    <PetalGlass
                                        imageSrc={pod.frontImage}
                                        isActive={false}
                                        isHovered={false}
                                        petalIndex={i}
                                        polygonVertices={polygonVertices}
                                        cellCenter={[POD_W / 2, POD_H / 2]}
                                        maxDepth={POD_W / 2}
                                        cornerRadius={POD_R}
                                        isCarousel={true}
                                        forceVisible={true}
                                    />
                                {:else}
                                    <img src={pod.frontImage} alt="" style="width:100%; height:100%; object-fit:cover; border-radius:inherit;" />
                                {/if}
                            {/if}
                        </div>

                        <!-- BACK FACE: description -->
                        <div class="face back" style:border-radius="{POD_R}px" style:opacity="{podOp}">
                            {#if pod.backTitle && podOp > 0.05}
                                <div class="desc-inner">
                                    <p class="desc-step">0{pod.stepIndex + 1} / {pod.backTitle}</p>
                                    <p class="desc-text">{pod.backDescription}</p>
                                </div>
                            {/if}
                        </div>
                    </div>
                </div>
            {/each}
        </div>
    </div>
</div>

<style>
    .carousel-wrap {
        position: relative;
        width: 100%;
        height: 100vh;
        min-height: 500px;
        overflow: hidden;
        /* Master perspective for the 3D scene. 4000px minimizes perspective distortion so side pods look perfectly parallel */
        perspective: 4000px;
    }

    .scene {
        position: absolute;
        left: 50%;
        top: 50%;
        /* Tilt scene down by 10deg to look slightly from above */
        transform: translateY(-50%) rotateX(-10deg);
        width: 0;
        height: 0;
        overflow: visible;
        transform-style: preserve-3d;
    }

    .ring {
        position: absolute;
        top: 0;
        left: 0;
        width: 0;
        height: 0;
        transform-style: preserve-3d;
    }

    .pod {
        position: absolute;
        left: 0;
        /* Origin at Right Edge (100% 50%) for revolution mechanics */
        transform-origin: 100% 50%;
        transform-style: preserve-3d;
        cursor: pointer;
        will-change: transform, opacity;
    }

    .pod-squish {
        position: absolute;
        inset: 0;
        /* Origin at center (50% 50%) for wobble scaling */
        transform-origin: 50% 50%;
        transform-style: preserve-3d;
    }

    /* ── 3D Stacked Border ────────────────────────────────────────────── */
    .stacked-border {
        position: absolute;
        inset: 0;
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-radius: var(--pod-r);
        box-sizing: border-box;
        backface-visibility: visible;
        pointer-events: none;
    }
    
    .border-glass-fill {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: rgba(255, 255, 255, 0.03);
    }

    /* ── Face styles ──────────────────────────────────────────────────── */
    .face {
        position: absolute;
        inset: 0;
        overflow: hidden;
        backface-visibility: hidden;
    }

    .front {
        /* offset +1px to prevent z-fighting with the z=0 border layer */
        transform: rotateY(0deg) translateZ(1px);
        background: rgba(235, 238, 245, 0.5);
    }

    .back {
        /* offset +1px away from center */
        transform: rotateY(180deg) translateZ(1px);
        background: rgba(240, 242, 248, 0.98);
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
    }

    .desc-inner {
        padding: 20px;
        width: 100%;
        box-sizing: border-box;
    }

    .desc-step {
        font-family: monospace;
        font-size: 1.2rem;
        letter-spacing: 0.12em;
        color: #666;
        margin-bottom: 0.8rem;
        text-transform: uppercase;
    }

    .desc-text {
        font-size: 1.8rem;
        font-weight: 500;
        line-height: 1.2;
        color: #000;
        margin: 0;
    }

    /* ── Nav buttons ──────────────────────────────────────────────────── */
    .nav-btn {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        z-index: 200;
        width: 52px;
        height: 52px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.88);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(0, 0, 0, 0.06);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background 0.2s ease, transform 0.2s ease;
    }
    .nav-btn:hover {
        background: #fff;
        transform: translateY(-50%) scale(1.08);
    }
    .nav-btn svg {
        width: 22px;
        height: 22px;
    }
    .prev { left: 16px; }
    .next { right: 16px; }

    @media (max-width: 700px) {
        .prev { left: 6px; }
        .next { right: 6px; }
        .nav-btn {
            width: 40px;
            height: 40px;
        }
    }
</style>
