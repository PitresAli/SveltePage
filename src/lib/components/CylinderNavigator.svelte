<script>
    import LiquidGlass from "./LiquidGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";

    let { onStepChange, onCylinderClick } = $props();

    // ── Data ──────────────────────────────────────────────────────────────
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
            description:
                "Developmental sketches evolving into finalized concepts.",
            images: ["/images/projects/projects/noid/4/step4.webp"],
            bgColor: "#f5f5f0",
        },
        {
            id: 5,
            title: "sculpting",
            shortTitle: "sculpt",
            description:
                "Iterating and developing the design through digital sculpting.",
            images: ["/images/projects/projects/noid/5/step5.webp"],
            bgColor: "#f0e8f5",
        },
        {
            id: 6,
            title: "optimizing",
            shortTitle: "optimize",
            description:
                "Optimizing the model and mechanisms for manufacturing.",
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

    const N = processSteps.length;

    // ── Container sizing ────────────────────────────────────────────────
    let containerWidth = $state(0);
    let containerHeight = $state(0);

    // Cylinder dimensions — more stable scaling using innerWidth
    let CYL_DIAMETER = $derived(
        isMobile
            ? Math.max(120, Math.min(innerWidth * 0.45, 180))
            : Math.max(120, Math.min(innerWidth * 0.35, 400)),
    );
    let CYL_HEIGHT = $derived(CYL_DIAMETER * 1.82);
    let CYL_RADIUS = $derived(CYL_DIAMETER / 2);

    // Minimum radius required to prevent 3D clipping (relaxed on mobile due to stairs)
    let minRadius = $derived((CYL_DIAMETER + 10) / (2 * Math.sin(Math.PI / N)));

    // Ellipse logic — stretch in Z axis on mobile to fit the tall screen better
    // On mobile we pull them in horizontally (smaller RX) to prevent edge clipping
    let CIRCLE_RX = $derived(
        isMobile
            ? Math.max(CYL_DIAMETER / 4, (innerWidth - 60 - CYL_DIAMETER) / 2)
            : Math.max(minRadius, (innerWidth - (isMobile ? 20 : 100) * 2 - CYL_DIAMETER) / 2),
    );
    let CIRCLE_RZ = $derived(
        Math.max(minRadius, CIRCLE_RX * (isMobile ? 2.2 : 0.6) * 0.75),
    );

    // ── Interaction state ───────────────────────────────────────────────
    let hoveredIdx = $state(-1);
    let selectedIdx = $state(-1);
    let isMobile = $state(false);
    let innerWidth = $state(1200);

    $effect(() => {
        if (typeof window !== "undefined") {
            const update = () => {
                innerWidth = window.innerWidth;
                isMobile =
                    "ontouchstart" in window || navigator.maxTouchPoints > 0;
            };
            update();
            window.addEventListener("resize", update);

            // Animation loop for slow rotation - pauses if tab is hidden
            let frame;
            const loop = (t) => {
                if (!document.hidden) {
                    angleOffset = t * 0.00003; // Slowed down by another 60% (was 0.000075)
                }
                frame = requestAnimationFrame(loop);
            };
            frame = requestAnimationFrame(loop);

            return () => {
                window.removeEventListener("resize", update);
                cancelAnimationFrame(frame);
            };
        }
    });

    let angleOffset = $state(0);

    let activeIdx = $derived(
        hoveredIdx !== -1 ? hoveredIdx : selectedIdx === -1 ? 0 : selectedIdx,
    );

    // ── Cylinder positions ──────────────────────────────────────────────
    // Note: We move the heavy rotation-dependent math into the template for better reactivity tracking in Svelte 5
    let baseCylAngles = $derived(
        Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2 - Math.PI / 2)
    );

    // ── Handlers ────────────────────────────────────────────────────────
    function handleCylinderInteraction(i) {
        // Update local state so the central counter changes
        selectedIdx = i;
        
        if (onStepChange) {
            onStepChange(i, processSteps[i]);
        }

        if (isMobile) {
            if (selectedIdx === i) {
                // Second tap → open lightbox
                if (onCylinderClick) {
                    onCylinderClick(i, processSteps[i]);
                }
            }
        } else {
            // Desktop click → open lightbox directly
            if (onCylinderClick) {
                onCylinderClick(i, processSteps[i]);
            }
        }
    }

    function handleHover(i) {
        hoveredIdx = i;
        if (!isMobile && onStepChange) {
            onStepChange(i, processSteps[i]);
        }
    }

    function handleHoverEnd() {
        hoveredIdx = -1;
    }
</script>

<div
    class="cyl-nav-wrap"
    bind:clientWidth={containerWidth}
    bind:clientHeight={containerHeight}
>
    <div class="scene">
        <div class="ring">
            {#each processSteps as step, i}
                {@const angle = baseCylAngles[i] + angleOffset}
                {@const x = Math.cos(angle) * CIRCLE_RX}
                {@const z = Math.sin(angle) * CIRCLE_RZ}
                
                {@const dist = Math.sqrt(x * x + z * z) || 1}
                {@const dirX = -x / dist}
                {@const dirZ = -z / dist}
                
                {@const lightPct = 50 + dirX * 50}
                {@const lightOp = Math.max(0, Math.min(1, dirZ + 0.3))}
                {@const finalLightOp = lightOp * 0.4}
                
                {@const isHov = hoveredIdx === i}
                {@const isSel = selectedIdx === i}
                {@const yOffset = (isHov ? 15 : 0) + (isSel ? 10 : 0)}

                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                    class="cylinder"
                    class:hovered={isHov}
                    class:selected={isSel}
                    style:transform="translate3d({x}px, {yOffset}px, {z}px)"
                    onclick={() => handleCylinderInteraction(i)}
                    onmouseenter={() => handleHover(i)}
                    onmouseleave={handleHoverEnd}
                >
                    <!-- TOP FACE: disc with blurred image + PetalGlass -->
                    <!-- THE CYLINDER BODY -->
                    <div class="cyl-body" style:transform-style="preserve-3d">
                        <!-- TOP FACE -->
                        <div
                            class="cyl-top"
                            style:width="{CYL_DIAMETER}px"
                            style:height="{CYL_DIAMETER}px"
                            style:left="{-CYL_RADIUS}px"
                            style:top="{-CYL_RADIUS}px"
                            style:transform="rotateX(90deg) translateZ({CYL_HEIGHT /
                                2}px)"
                        >
                            <div class="top-glass">
                                <LiquidGlass
                                    imageSrc={step.images[0]}
                                    isHovered={isHov || isSel}
                                    shapeMode="circle"
                                    maskRadius={0.5}
                                    baseStrength={glassSettings.values
                                        .baseStrength}
                                    hoverBoost={glassSettings.values.hoverBoost}
                                    innerRadius={glassSettings.values
                                        .innerRadius}
                                    outerRadius={glassSettings.values
                                        .outerRadius}
                                    baseDispersion={glassSettings.values
                                        .baseDispersion}
                                    hoverDispersion={glassSettings.values
                                        .hoverDispersion}
                                    refractionIOR_R={glassSettings.values
                                        .refractionIOR_R}
                                    refractionIOR_G={glassSettings.values
                                        .refractionIOR_G}
                                    refractionIOR_B={glassSettings.values
                                        .refractionIOR_B}
                                    shineStrength={glassSettings.values
                                        .shineStrength}
                                    lightingIntensity={glassSettings.values
                                        .lightingIntensity}
                                    refThickness={glassSettings.values
                                        .refThickness}
                                    refFactor={glassSettings.values.refFactor}
                                    dispersionR={glassSettings.values
                                        .dispersionR}
                                    dispersionG={glassSettings.values
                                        .dispersionG}
                                    dispersionB={glassSettings.values
                                        .dispersionB}
                                    blurRadius={glassSettings.values.blurRadius}
                                    fresnelRange={glassSettings.values
                                        .fresnelRange}
                                    fresnelHardness={glassSettings.values
                                        .fresnelHardness}
                                    fresnelFactor={glassSettings.values
                                        .fresnelFactor}
                                    glareAngle={glassSettings.values.glareAngle}
                                    glareFactor={glassSettings.values
                                        .glareFactor}
                                    glareConvergence={glassSettings.values
                                        .glareConvergence}
                                    glareRange={glassSettings.values.glareRange}
                                    glareHardness={glassSettings.values
                                        .glareHardness}
                                />
                            </div>
                            <div class="top-orange-glow" class:active={isHov}></div>
                            <span 
                                class="top-step-number" 
                                class:active={isHov}
                                style:color={[6, 7].includes(step.id) ? "white" : "black"}
                            >0{step.id}</span>
                        </div>

                        <!-- FAKE CYLINDER BODY (Orthographic Billboard) -->
                        <div
                            class="cyl-fake-body"
                            style:width="{CYL_DIAMETER}px"
                            style:height="{CYL_HEIGHT + CYL_RADIUS}px"
                            style:left="{-CYL_RADIUS}px"
                            style:top="{-CYL_HEIGHT / 2}px"
                            style:border-bottom-left-radius="{CYL_RADIUS}px"
                            style:border-bottom-right-radius="{CYL_RADIUS}px"
                        >
                            <!-- Blurred background image -->
                            <div
                                class="fake-body-bg"
                                style:background-image="url({step.images[0]})"
                            ></div>
                            <!-- Light gray base overlay -->
                            <div class="fake-body-overlay"></div>
                            <!-- Dynamic Central Axis Light -->
                            <div
                                class="fake-body-center-light"
                                style:--light-pos="{lightPct}%"
                                style:--light-op={finalLightOp}
                            ></div>
                            <!-- Glass reflection and blue edges -->
                            <div class="fake-body-glass"></div>
                            <!-- White bottom-to-top gradient (on top in Z) -->
                            <div class="fake-body-color"></div>
                        </div>
                    </div>
                </div>
            {/each}

            <!-- Central Description Square -->
            <div class="central-info-square" style:transform="translate3d(-50%, {-CYL_HEIGHT / 2}px, 0)">
                <div class="info-content">
                    <p class="step-desc" style:font-size="{isMobile ? '1.1rem' : '2.2rem'}">
                        {processSteps[activeIdx].description}
                    </p>
                </div>
            </div>
        </div>
    </div>
</div>

<style>
    .cyl-nav-wrap {
        position: relative;
        width: 100%;
        height: 80vh;
        min-height: 500px;
        padding-top: 120px; /* Prevent clipping into text above */
        overflow: visible;
        /* Removed perspective for orthographic projection */
    }

    .scene {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 0;
        height: 0;
        transform-style: preserve-3d;
        /* Camera looking 50 degrees down as requested */
        transform: rotateX(-50deg);
    }

    .ring {
        position: relative;
        width: 100%;
        height: 100%;
        transform-style: preserve-3d;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    /* Removed Central Step Indicator styles */
    .central-info-square {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 320px; /* Larger square for larger text */
        height: 320px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(0, 0, 0, 0.05);
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        user-select: none;
        z-index: 0;
        padding: 40px;
        box-sizing: border-box;
        text-align: center;
    }

    .info-content {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
    }

    .step-desc {
        font-family: "Ranade", sans-serif;
        font-weight: 500;
        line-height: 1.4;
        color: rgba(0, 0, 0, 0.6);
        margin: 0;
    }

    @media (max-width: 768px) {
        .central-info-square {
            width: 140px;
            height: 140px;
            padding: 15px;
        }
    }

    /* ── Cylinder container ────────────────────────────────────────── */
    .cylinder {
        position: absolute;
        width: 0;
        height: 0;
        transform-style: preserve-3d;
        cursor: pointer;
        /* Damped ease: fast start, very long smooth deceleration — cubic-bezier(0.16, 1, 0.3, 1) */
        transition:
            filter 0.35s ease,
            transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        /* Disable pointer events on the container so only the top cap catches events */
        pointer-events: none;
    }

    /* ── Top face ─────────────────────────────────────────────────── */
    .cyl-body {
        position: absolute;
        top: 0;
        left: 0;
        width: 0;
        height: 0;
        transform-style: preserve-3d;
    }

    .cyl-top {
        position: absolute;
        border-radius: 50%;
        /* Center on the Z-axis and rotate to horizontal */
        transform-origin: 50% 50%;
        backface-visibility: hidden;
        z-index: 5;
        /* Re-enable pointer events for the top cap */
        pointer-events: auto;
        /* Border to clearly separate cylinders */
        border: 2px solid rgba(255, 255, 255, 0.4);
        box-sizing: border-box;
    }

    .top-glass {
        position: absolute;
        inset: 0;
        /* Scale matched perfectly to body width */
        transform: scale(1);
        z-index: 2;
    }

    .top-orange-glow {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        /* Stronger orange radial edge glow */
        background: radial-gradient(
            circle at center,
            transparent 60%,
            rgba(255, 140, 0, 0.45) 100%
        );
        z-index: 4;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.35s ease;
    }

    .top-orange-glow.active {
        opacity: 1;
    }

    .top-step-number {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-family: 'NeueMetanaNext', sans-serif;
        font-size: 6rem; /* Larger */
        font-weight: 900;
        color: #000000; /* Base color black */
        opacity: 0;
        transition: opacity 0.4s ease, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        pointer-events: none;
        z-index: 10;
        letter-spacing: -0.05em;
    }

    .top-step-number.active {
        opacity: 0.42; /* Less transparent (more visible) */
        transform: translate(-50%, -50%) scale(1.05);
    }

    /* ── Fake Cylinder Body ───────────────────────────────────────── */
    .cyl-fake-body {
        position: absolute;
        overflow: hidden;
        /* Ensure stacking context for z-index to work on children */
        isolation: isolate;
        /* Light blue border to clearly separate and define cylinders */
        border-left: 2px solid rgba(200, 230, 255, 0.6);
        border-right: 2px solid rgba(200, 230, 255, 0.6);
        border-bottom: 2px solid rgba(200, 230, 255, 0.6);
        box-sizing: border-box;
    }

    .fake-body-bg {
        position: absolute;
        inset: 0;
        z-index: 0;
        background-size: cover;
        background-position: center;
        /* Blur decreased by 40% (was 60px), increased saturation */
        filter: blur(36px) brightness(1.1) saturate(1.8);
        opacity: 0.7;
        /* Light blue edge bloom */
        box-shadow:
            inset 40px 0 60px rgba(200, 230, 255, 1),
            inset -40px 0 60px rgba(200, 230, 255, 1);
        transition: box-shadow 0.5s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .fake-body-overlay {
        position: absolute;
        inset: 0;
        /* z-index: 1 = above background, below reflections */
        z-index: 1;
        /* 50% darker gray */
        background-color: rgba(162, 161, 161, 0.6);
    }

    .fake-body-center-light {
        position: absolute;
        inset: 0;
        /* z-index: 4 = Above even the white fade to ensure visibility */
        z-index: 4; 
        background: linear-gradient(
            90deg,
            transparent calc(var(--light-pos) - 30%),
            rgba(255, 245, 230, var(--light-op)) var(--light-pos),
            transparent calc(var(--light-pos) + 30%)
        );
        mix-blend-mode: screen;
        pointer-events: none;
    }

    .fake-body-color {
        position: absolute;
        inset: 0;
        /* z-index: 3 = top-most layer in the fake body stack */
        z-index: 3;
        /* Static white bottom-to-top gradient - shortened to end at 60% */
        background: linear-gradient(
            to top,
            rgba(255, 255, 255, 1) 0%,
            rgba(255, 255, 255, 0.8) 30%,
            rgba(255, 255, 255, 0) 75%
        );
        transition: background 0.5s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .fake-body-glass {
        position: absolute;
        inset: 0;
        z-index: 2;
        background: 
            /* Defining blue edges for the cylinder silhouette - reduced opacity by 60% */
            linear-gradient(
                90deg,
                rgba(110, 134, 155, 0.2) 0%,
                rgba(180, 220, 255, 0) 8%,
                rgba(180, 220, 255, 0) 92%,
                rgba(110, 134, 155, 0.2) 100%
            ),
            /* Existing horizontal snell reflection */
                linear-gradient(
                    90deg,
                    rgba(255, 255, 255, 0.45) 0%,
                    rgba(255, 255, 255, 0.05) 15%,
                    rgba(255, 255, 255, 0) 50%,
                    rgba(255, 255, 255, 0.1) 85%,
                    rgba(255, 255, 255, 0.5) 100%
                );
    }

    /* ── Responsive ───────────────────────────────────────────────── */
    @media (max-width: 768px) {
        .cyl-nav-wrap {
            height: 55vh;
            min-height: 320px;
        }
    }
</style>
