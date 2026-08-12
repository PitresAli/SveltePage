<script>
    import CylinderGlassStack from "./CylinderGlassStack.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { fade } from "svelte/transition";
    import { Spring } from "svelte/motion";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { ticker } from "$lib/ticker.js";

    let { onStepChange, onCylinderClick, logoSrc = "/assets/projects/noid/Logo.svg", isCellEntered = false, expandedCellIdx = -1 } = $props();

    // ── Data ──────────────────────────────────────────────────────────────
    // ── Data ──────────────────────────────────────────────────────────────
    const baseSteps = [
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
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            imageGroups: [
                {
                    title: "initial gestures",
                    description: "The first marks on paper — loose, exploratory, searching for the humanoid's essential gesture. These sketches prioritize feeling over precision, capturing emotional intent before rational structure is imposed.",
                    images: ["/images/gallery_2.png", "/images/gallery_3.png"]
                },
                {
                    title: "form studies",
                    description: "Secondary studies pushing proportions further, testing where the inhuman meets the elegant. Each line argues for a particular relationship between mass and movement — a conversation between constraint and freedom.",
                    images: ["/images/gallery_4.png"]
                }
            ]
        },
        {
            id: 2,
            title: "research",
            shortTitle: "research",
            description: "Deep-dive into humanoid robotics and designs.",
            images: ["/images/projects/projects/noid/2/step2.webp"],
            bgColor: "#e8f0f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8" stroke-linecap="round" stroke-linejoin="round"/><path d="m21 21-4.3-4.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            imageGroups: [
                {
                    title: "reference mapping",
                    description: "A systematic survey of existing humanoid platforms — Atlas, Phoenix, Tesla Optimus — deconstructed into constituent design decisions. Understanding what exists is prerequisite to understanding what is possible.",
                    images: ["/images/gallery_5.png", "/images/gallery_6.png"]
                },
                {
                    title: "precedent analysis",
                    description: "Beyond robotics, this research pulled from automotive design philosophy, prosthetics, and high-performance equipment. Form following function, but function redefined by aesthetic ambition and material truth.",
                    images: ["/images/gallery_7.png"]
                }
            ]
        },
        {
            id: 3,
            title: "requirements",
            shortTitle: "specs",
            description: "Defining functional specifications and targets.",
            images: ["/images/projects/projects/noid/3/step3.webp"],
            bgColor: "#f0f5e8",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect width="18" height="18" x="3" y="3" rx="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 12h6M9 16h6M9 8h6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            imageGroups: [
                {
                    title: "technical constraints",
                    description: "Translating ambition into specification — load-bearing limits, joint actuation ranges, sensor placement windows. The creative brief becomes an engineering boundary condition to design within, not around.",
                    images: ["/images/gallery_8.png", "/images/gallery_9.png"]
                },
                {
                    title: "performance targets",
                    description: "Defined by the gap between current humanoid benchmarks and the aspirational use-cases that make NOID relevant. Each metric chosen for its downstream design implications and material consequences.",
                    images: ["/images/gallery_10.png"]
                }
            ]
        },
        {
            id: 4,
            title: "final sketches",
            shortTitle: "refine",
            description: "Developmental sketches evolving into finalized concepts.",
            images: ["/images/projects/projects/noid/4/step4.webp"],
            bgColor: "#f5f5f0",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275Z" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            imageGroups: [
                {
                    title: "convergent sketches",
                    description: "Decisions crystallize. The loose exploration of stage one becomes a disciplined refinement — every line now accountable to both aesthetic intent and mechanical logic simultaneously, with no compromise between them.",
                    images: ["/images/gallery_11.png", "/images/gallery_12.png"]
                },
                {
                    title: "presentation views",
                    description: "Three-quarter, profile, and frontal studies that lock the silhouette. The character of NOID — synthetic nature made tangible — begins to resolve fully across every viewing angle and distance.",
                    images: ["/images/gallery_13.png"]
                }
            ]
        },
        {
            id: 5,
            title: "sculpting",
            shortTitle: "sculpt",
            description: "Iterating and developing the design through digital sculpting.",
            images: ["/images/projects/projects/noid/5/step5.webp"],
            bgColor: "#f0e8f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            imageGroups: [
                {
                    title: "digital clay",
                    description: "Moving from flat sketches into volumetric form — ZBrush iterations where the surface logic of each body segment is worked out in three dimensions before any mechanical constraint is applied.",
                    images: ["/images/gallery_14.png", "/images/gallery_15.png"]
                },
                {
                    title: "surface articulation",
                    description: "The boundary between panels, the depth of recesses, the character of edges — each decision carries an aesthetic argument about what premium robotics should feel like to perceive and interact with.",
                    images: ["/images/gallery_2.png"]
                }
            ]
        },
        {
            id: 6,
            title: "materializing",
            shortTitle: "build",
            description: "Bringing the digital model into physical reality.",
            images: ["/images/projects/projects/noid/7/step7.webp"],
            bgColor: "#f5e8e8",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4.5 16.5c-1.5 1.26-2.5 3.19-2.5 5.5h20c0-2.31-1-4.24-2.5-5.5M12 2v12M12 14l4-4M12 14l-4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            imageGroups: [
                {
                    title: "material selection",
                    description: "Carbon fibre composite shells over aluminium subframes — the choice that enables NOID's signature slenderness without compromising the structural requirements demanded of a fully functional humanoid platform.",
                    images: ["/images/gallery_6.png", "/images/gallery_7.png"]
                },
                {
                    title: "assembly logic",
                    description: "How physical components fit together — snap-fit panels, recessed fasteners, accessible maintenance points. The product must be serviceable as well as beautiful; durability is a core design value, not a footnote.",
                    images: ["/images/gallery_8.png"]
                }
            ]
        },
        {
            id: 7,
            title: "rendering",
            shortTitle: "render",
            description: "Animating and rendering the final humanoid.",
            images: [
                "/images/projects/projects/noid/8/step8.webp",
                "/images/projects/projects/noid/8/Obrázek1.webp",
                "/images/projects/projects/noid/8/Obrázek2.webp",
            ],
            bgColor: "#f0f0f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3v1M12 20v1M3 12h1M20 12h1M18.364 5.636l-.707.707M6.343 17.657l-.707.707M5.636 5.636l.707.707M17.657 17.657l.707-.707" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            imageGroups: [
                {
                    title: "lighting & environment",
                    description: "Studio lighting carefully tuned to reveal surface quality — the subtle curvatures, micro-texture of matte surfaces, and chrome accents that only become fully legible under calibrated, intentional illumination.",
                    images: ["/images/gallery_9.png", "/images/gallery_10.png"]
                },
                {
                    title: "final composition",
                    description: "The rendered frames that represent NOID to the world — each camera angle selected for its ability to communicate the project's central argument: that utility and beauty are not in opposition but in dialogue.",
                    images: ["/images/gallery_11.png"]
                }
            ]
        },
    ];

    const processSteps = [...baseSteps];
    const N = processSteps.length;

    // ── Interaction state ───────────────────────────────────────────────
    let itemRefs = $state(Array(N).fill(null));
    let selectedIdx = $state(-1);
    let hoveredIdx = $state(-1);
    let innerWidth = $state(0);
    let isMobile = $state(false);
    let showBottomGradient = $state(true);
    let pendingOpenIdx = $state(-1);
    let parallaxY = $state(0);
    let cellScaleYArr = $state(Array(N).fill(1));
    let scaleAnimRef = null;
    const SCROLL_MULTIPLIER = 1.6;

    $effect(() => {
        if (typeof window !== "undefined") {
            const update = () => {
                innerWidth = window.innerWidth;
                isMobile =
                    "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 850;
            };
            update();
            window.addEventListener("resize", update);

            // Cache DOM references once instead of querying every rAF tick
            let container = document.querySelector('.stack-container');
            let navWrap = document.querySelector('.rect-nav-wrap');

            let ticking = false;
            const handleScroll = () => {
                if (!ticking) {
                    requestAnimationFrame(() => {
                        if (!container || !container.isConnected) container = document.querySelector('.stack-container');
                        if (!navWrap || !navWrap.isConnected) navWrap = document.querySelector('.rect-nav-wrap');
                        if (!container || !navWrap) {
                            ticking = false;
                            return;
                        }

                        const wrapRect = navWrap.getBoundingClientRect();
                        const windowH = window.innerHeight;
                        const containerW = Math.min(window.innerWidth, 1600);
                        const containerH = containerW * (maxVirtualH / 1600);
                        const scrollableDistance = maxVirtualH * SCROLL_MULTIPLIER;

                        let stickyProgress = -wrapRect.top / scrollableDistance;
                        stickyProgress = Math.max(0, Math.min(1, stickyProgress));

                        const targetVirtualY = scrollTargets[0] + stickyProgress * (scrollTargets[N-1] - scrollTargets[0]);

                        const scale = containerH / maxVirtualH;
                        const centerRatio = mobilePerformance.isMobile ? 0.40 : 0.58;
                        const centerY = windowH * centerRatio;
                        const simulatedTop = centerY - targetVirtualY * scale;
                        parallaxY = simulatedTop - (windowH / 2) + (containerH / 2);

                        showBottomGradient = wrapRect.top < windowH && wrapRect.bottom > 0;

                        let floatIdx = 0;
                        if (targetVirtualY <= scrollTargets[0]) {
                            floatIdx = 0;
                        } else if (targetVirtualY >= scrollTargets[N-1]) {
                            floatIdx = N - 1;
                        } else {
                            for (let i = 0; i < N - 1; i++) {
                                if (targetVirtualY >= scrollTargets[i] && targetVirtualY <= scrollTargets[i+1]) {
                                    let t = (targetVirtualY - scrollTargets[i]) / (scrollTargets[i+1] - scrollTargets[i]);
                                    floatIdx = i + t;
                                    break;
                                }
                            }
                        }

                        // Staircase plateau using cubic instead of quintic — visually identical, fewer ops
                        function getStaircaseFloat(x) {
                            let i = Math.round(x);
                            let r = x - i;
                            let newR = Math.pow(Math.abs(r) * 2, 3) * 0.5 * Math.sign(r);
                            return i + newR;
                        }
                        floatIdxSpring.target = getStaircaseFloat(floatIdx);
                        ticking = false;
                    });
                    ticking = true;
                }
            };

            // The Noid page scrolls an inner .page-container. Scroll events do
            // not bubble, so listen in the capture phase or the navigator never
            // receives them and its focus/parallax state appears frozen.
            window.addEventListener("scroll", handleScroll, { capture: true, passive: true });
            setTimeout(handleScroll, 100);

            return () => {
                window.removeEventListener("resize", update);
                window.removeEventListener("scroll", handleScroll, { capture: true });
            };
        }
    });

    let activeIdx = $derived(
        hoveredIdx !== -1 ? hoveredIdx : selectedIdx
    );

    function scrollToCell(i) {
        const navWrap = document.querySelector('.rect-nav-wrap');
        const scrollEl = document.querySelector('.page-container') || window;
        if (navWrap && scrollEl) {
            const scrollableDistance = maxVirtualH * SCROLL_MULTIPLIER;
            const targetStickyProgress = (scrollTargets[i] - scrollTargets[0]) / (scrollTargets[N-1] - scrollTargets[0]);
            const targetWrapTop = -targetStickyProgress * scrollableDistance;

            const wrapRect = navWrap.getBoundingClientRect();
            const scrollTop = scrollEl.scrollTop !== undefined ? scrollEl.scrollTop : window.scrollY;
            const targetScrollTop = (scrollTop + wrapRect.top) - targetWrapTop;
            
            scrollEl.scrollTo({ top: targetScrollTop, behavior: "smooth" });
        }
    }

    // ── Handlers ────────────────────────────────────────────────────────
    function handleInteraction(i) {
        if (i !== selectedIdx) {
            pendingOpenIdx = i;
            scrollToCell(i);
        } else {
            if (onStepChange) onStepChange(i, processSteps[i]);
            if (onCylinderClick) onCylinderClick(i, processSteps[i]);
        }
    }

    function handleHover(i) {
        hoveredIdx = i;
        if (!isMobile && onStepChange) onStepChange(i, processSteps[i]);
    }

    function handleHoverEnd() {
        hoveredIdx = -1;
    }

    // ── Physics & Organic Shape Generator ────────────────────────────────
    let floatIdxSpring = new Spring(0, { stiffness: 0.12, damping: 1.0, precision: 0.005 });

    $effect(() => {
        if (mobilePerformance.isMobile) {
            floatIdxSpring.stiffness = 0.4;
            floatIdxSpring.damping = 1.0;
            floatIdxSpring.precision = 0.02;
        }
    });

    // Single hover activation Spring (only for the hovered cell)
    const hoverSpring = new Spring(0, { stiffness: 0.15, damping: 1.0, precision: 0.01 });
    const decay = 0.55;
    let hoverSpringIdx = $state(-1);

    $effect(() => {
        if (hoveredIdx !== -1) {
            hoverSpringIdx = hoveredIdx;
            hoverSpring.target = 1.0;
        } else {
            hoverSpring.target = 0.0;
        }
    });

    // Pre-compute decay powers array to avoid repeated Math.pow calls
    let decayPowers = $derived.by(() => {
        const arr = new Array(N);
        const cf = floatIdxSpring.current;
        for (let i = 0; i < N; i++) arr[i] = Math.pow(decay, Math.abs(i - cf));
        return arr;
    });
    // Hover activation per cell — 0 for all but hovered cell
    let hoverActArr = $derived.by(() => {
        const arr = new Array(N).fill(0);
        const hi = hoverSpringIdx;
        if (hi !== -1) arr[hi] = hoverSpring.current;
        return arr;
    });

    $effect(() => {
        const currentFloat = floatIdxSpring.current;
        if (pendingOpenIdx !== -1) {
            if (Math.abs(currentFloat - pendingOpenIdx) < 0.08) {
                const idx = pendingOpenIdx;
                pendingOpenIdx = -1;
                selectedIdx = idx;
                if (onStepChange) onStepChange(idx, processSteps[idx]);
                if (onCylinderClick) onCylinderClick(idx, processSteps[idx]);
            }
        }
    });

    $effect(() => {
        const currentFloat = floatIdxSpring.current;
        if (pendingOpenIdx === -1) {
            const nearestIdx = Math.round(currentFloat);
            if (selectedIdx !== nearestIdx && nearestIdx >= 0 && nearestIdx < N) {
                selectedIdx = nearestIdx;
                if (onStepChange) onStepChange(nearestIdx, processSteps[nearestIdx]);
            }
        }
    });

    // ── Cell Height Expansion (for lightbox open/close) ───────────────────
    function animateCellScale(idx, from, to, duration) {
        ticker.remove("cylinder-cell-scale");
        const start = performance.now();
        const fromVal = from;
        ticker.add("cylinder-cell-scale", (timeInfo) => {
            const elapsed = timeInfo.timestamp - start;
            const t = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - t, 3);
            cellScaleYArr[idx] = fromVal + (to - fromVal) * ease;
            if (t >= 1) {
                return false;
            }
        });
    }

    $effect(() => {
        const target = expandedCellIdx;
        if (target !== -1 && target >= 0 && target < N) {
            animateCellScale(target, 1, EXPAND, 440);
        } else {
            // Animate any expanded cell back to 1
            for (let i = 0; i < N; i++) {
                if (Math.abs(cellScaleYArr[i] - 1) > 0.02) {
                    animateCellScale(i, cellScaleYArr[i], 1, 380);
                    break;
                }
            }
        }
    });

    const SLANT = 1600;
    const minHeight = $derived(mobilePerformance.isMobile ? 125 : 50); // 2.5x on mobile
    const maxHeight = $derived(mobilePerformance.isMobile ? 1500 : 600); // 2.5x on mobile
    // How far a cell opens up when its lightbox is entered.
    const EXPAND = 2;

    // The box a cell's image is framed within: tall enough for the slant plus a
    // fully opened cell.
    const sceneH = $derived(maxHeight * EXPAND + SLANT);

    function getCellHeightWhenFocused(j, k) {
        let d = Math.abs(j - k);
        let target = Math.pow(decay, d);
        return minHeight + target * (maxHeight - minHeight);
    }

    function getExpectedY(i, k) {
        let y = 0;
        for (let j = 0; j < i; j++) {
            y += getCellHeightWhenFocused(j, k);
        }
        return y;
    }

    // Pre-calculate uniformly-spaced scroll targets so every cell transition
    // requires the same amount of scrolling. We anchor the first and last
    // targets at their natural layout positions and linearly interpolate.
    const scrollTargets = $derived.by(() => {
        const rawTargets = processSteps.map((_, k) => {
            const y = getExpectedY(k, k);
            const h = getCellHeightWhenFocused(k, k); // Exactly maxHeight
            return y + (h + SLANT) / 2;
        });
        const first = rawTargets[0];
        const last = rawTargets[rawTargets.length - 1];
        const step = (last - first) / (N - 1);
        return rawTargets.map((_, i) => first + i * step);
    });

    // The total virtual height of the container must encompass the largest possible layout configuration
    const maxVirtualH = $derived.by(() => {
        return Math.max(...processSteps.map((_, k) => getExpectedY(N-1, k) + getCellHeightWhenFocused(N-1, k))) + SLANT;
    });

    let H = $derived.by(() => {
        const dp = decayPowers;
        const ha = hoverActArr;
        return processSteps.map((_, i) => {
            let act = Math.max(dp[i], ha[i]);
            return minHeight + act * (maxHeight - minHeight);
        });
    });

    // Heights including a cell that has been opened up. Layout runs off these,
    // so opening a cell pushes the ones after it along instead of growing over
    // the top of them.
    let Hexp = $derived(H.map((h, i) => h * cellScaleYArr[i]));

    // Half the total growth, used to slide the whole stack back so the opening
    // is shared evenly: cells above move up, cells below move down, and the
    // cell being opened stays put.
    let growthShift = $derived(
        Hexp.reduce((sum, h, i) => sum + (h - H[i]), 0) / 2
    );

    let Y = $derived.by(() => {
        let yArr = [];
        let currentY = -growthShift;
        for (let i = 0; i < N; i++) {
            yArr.push(currentY);
            currentY += Hexp[i];
        }
        return yArr;
    });

    function getRoundedPolygonPath(points, r) {
        if (points.length < 3) return "";
        const n = points.length;
        let path = "";
        const tangentPoints = [];

        for (let i = 0; i < n; i++) {
            const B = points[i];
            const A = points[(i - 1 + n) % n];
            const C = points[(i + 1) % n];

            const v1 = { x: A.x - B.x, y: A.y - B.y };
            const v2 = { x: C.x - B.x, y: C.y - B.y };

            const len1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
            const len2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);

            const u1 = { x: v1.x / (len1 || 1), y: v1.y / (len1 || 1) };
            const u2 = { x: v2.x / (len2 || 1), y: v2.y / (len2 || 1) };

            const dot = u1.x * u2.x + u1.y * u2.y;
            const theta = Math.acos(Math.max(-1, Math.min(1, dot)));

            let d = r / Math.tan(theta / 2);
            const maxD = Math.min(len1, len2) / 2;
            if (d > maxD) {
                d = maxD;
            }

            const T1 = { x: B.x + d * u1.x, y: B.y + d * u1.y };
            const T2 = { x: B.x + d * u2.x, y: B.y + d * u2.y };

            tangentPoints.push({ T1, T2, B });
        }

        path += `M ${tangentPoints[0].T2.x},${tangentPoints[0].T2.y}`;

        for (let i = 0; i < n; i++) {
            const nextIdx = (i + 1) % n;
            path += ` L ${tangentPoints[nextIdx].T1.x},${tangentPoints[nextIdx].T1.y}`;
            path += ` Q ${tangentPoints[nextIdx].B.x},${tangentPoints[nextIdx].B.y} ${tangentPoints[nextIdx].T2.x},${tangentPoints[nextIdx].T2.y}`;
        }

        path += " Z";
        return path;
    }

    // ── SVG Path Cache ──────────────────────────────────────────────────
    // Cache parallelogram paths keyed by rounded (cellH, radius) to avoid
    // expensive trig recomputation every frame. Paths only change when cell
    // height or radius changes beyond 1px granularity.
    const pathCache = new Map();
    function getParallelogramPathCached(cellH, r) {
        const kH = Math.round(cellH);
        const kR = Math.round(r);
        const key = `${kH}:${kR}`;
        let cached = pathCache.get(key);
        if (cached) return cached;
        if (pathCache.size > 200) pathCache.clear();
        const points = [
            { x: 0, y: 0 },
            { x: 1600, y: SLANT },
            { x: 1600, y: cellH + SLANT },
            { x: 0, y: cellH }
        ];
        // Square corners: skip the tangent/arc solve entirely.
        cached = r > 0
            ? getRoundedPolygonPath(points, r)
            : `M ${points.map((p) => `${p.x},${p.y}`).join(" L ")} Z`;
        pathCache.set(key, cached);
        return cached;
    }

    // ── Visibility / Quality Tiering ───────────────────────────────────
    // Determine which cells are near the viewport to control WebGL mounting
    // and quality. Active cell gets full quality, ±1 cells get low, others unmount.
    function getCellQuality(i, activeI) {
        const dist = Math.abs(i - activeI);
        if (dist === 0) return 'auto'; // Full quality for active
        if (dist <= 2) return 'low';   // Low quality for nearby (skips blur passes)
        return 'low';                   // Also low for far cells (7 cells max, all usually visible)
    }

    // ── Shared-canvas geometry ──────────────────────────────────────────
    // Every cell draws into one canvas, so their boxes are expressed in a
    // single stack-wide coordinate space instead of each cell having its own.
    // Padding top and bottom leaves room for a cell that has opened up.
    const STACK_PAD = $derived(maxHeight * (EXPAND - 1));
    const stackH = $derived(maxVirtualH + STACK_PAD * 2);

    // One canvas means one pixel budget for the whole navigator rather than one
    // per cell, and the overlapping shear costs nothing extra.
    const stackPixelBudget = $derived(mobilePerformance.maxGlassPixels);

    const glassParams = $derived({
        quality: 'auto',
        blurRadius: glassSettings.values.blurRadius * 2.8,
        baseDispersion: glassSettings.values.baseDispersion * 2.8,
        hoverDispersion: glassSettings.values.hoverDispersion * 2.8,
        refThickness: glassSettings.values.refThickness * 5.25,
        refFactor: glassSettings.values.refFactor,
        dispersionR: glassSettings.values.dispersionR,
        dispersionG: glassSettings.values.dispersionG,
        dispersionB: glassSettings.values.dispersionB,
        fresnelRange: glassSettings.values.fresnelRange,
        fresnelHardness: glassSettings.values.fresnelHardness,
        fresnelFactor: glassSettings.values.fresnelFactor,
        glareAngle: glassSettings.values.glareAngle,
        glareFactor: glassSettings.values.glareFactor,
        glareConvergence: glassSettings.values.glareConvergence,
        glareRange: glassSettings.values.glareRange,
        glareHardness: glassSettings.values.glareHardness,
        shineStrength: glassSettings.values.shineStrength,
        lightingIntensity: 0,
        highlightBias: 1
    });

    /** Geometry for one cell, in stack space, with the focus scale baked in. */
    function cellGeometry(i) {
        const cellH = Hexp[i];
        const yTop = Y[i] + STACK_PAD;

        const act = Math.max(decayPowers[i], hoverActArr[i]);
        const clampedAct = Math.max(0, act);
        // Previously a CSS transform on the cell element; now baked into the
        // geometry because all the cells share one element.
        const s = 0.95 + clampedAct * 0.05;

        const cx = 800;
        const cy = (SLANT + cellH) / 2;
        const local = [0, 0, 1600, SLANT, 1600, cellH + SLANT, 0, cellH];
        const vertices = new Array(8);
        for (let k = 0; k < 8; k += 2) {
            vertices[k] = cx + (local[k] - cx) * s;
            vertices[k + 1] = yTop + cy + (local[k + 1] - cy) * s;
        }

        return {
            index: i,
            cellH,
            clampedAct,
            vertices,
            // The box the image fills — the cell's own scene box, scaled the
            // same way, so the framing matches what a per-cell canvas gave.
            box: [
                cx - cx * s,
                yTop + cy - cy * s,
                1600 * s,
                sceneH * s
            ],
            center: [cx, yTop + cy],
            maxDepth: (cellH / 2) * s,
            tint: [1, 1, 1, (1 - clampedAct) * 0.55],
            hovered: activeIdx === i,
            quality:
                getCellQuality(i, selectedIdx) === 'auto'
                    ? mobilePerformance.recommendedQuality
                    : 'low'
        };
    }

    const stackCells = $derived.by(() => {
        const all = processSteps.map((step, i) => ({
            ...cellGeometry(i),
            imageSrc: step.images[0]
        }));
        // The active cell used to win on z-index; with one canvas that becomes
        // draw order, so it goes last.
        const active = activeIdx;
        return all
            .filter((c) => c.index !== active)
            .concat(all.filter((c) => c.index === active));
    });

    /** Border outlines, drawn as one SVG over the shared canvas. */
    const stackPaths = $derived(
        stackCells.map((c) => ({
            index: c.index,
            active: c.hovered,
            d:
                'M ' +
                [0, 1, 2, 3]
                    .map((k) => `${c.vertices[k * 2]},${c.vertices[k * 2 + 1]}`)
                    .join(' L ') +
                ' Z'
        }))
    );
</script>

<!-- Global SVG definitions for gradients and masks -->
<svg style="position: absolute; width: 0; height: 0; overflow: hidden;" aria-hidden="true">
    <defs>
        <linearGradient id="white-border-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
            <stop offset="25%" stop-color="#ffffff" stop-opacity="0.30" />
            <stop offset="50%" stop-color="#ffffff" stop-opacity="0.80" />
            <stop offset="75%" stop-color="#ffffff" stop-opacity="0.20" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.95" />
        </linearGradient>
    </defs>
</svg>

<!--
  Pointer target only. The glass and the border are drawn once for the whole
  stack, so this element carries no content — it just keeps click and hover
  behaving exactly as they did when each cell was its own box.
-->
{#snippet rectScene(step, i)}
    {@const isActive = activeIdx === i}
    {@const cellH = Hexp[i]}
    {@const clampedAct = Math.max(0, Math.max(decayPowers[i], hoverActArr[i]))}
    {@const pathD = getParallelogramPathCached(cellH, 0)}

    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="rect-scene-wrapper"
        class:active={isActive}
        bind:this={itemRefs[i]}
        onclick={() => handleInteraction(i)}
        style:top="{(Y[i] / maxVirtualH) * 100}%"
        style:height="{(sceneH / maxVirtualH) * 100}%"
        style:transform="scale({0.95 + clampedAct * 0.05})"
        style:transform-origin="center {((cellH + SLANT) / 2 / sceneH) * 100}%"
        style:z-index={isActive ? 10 : 1}
    >
        <div class="rect-container-outer">
            {#if mobilePerformance.isMobile}
                <!-- Zero-cost CSS fallback for mobile -->
                <img
                    src={step.images[0]}
                    alt={step.title}
                    class="mobile-fallback-img"
                    style:clip-path="path('{pathD}')"
                    style:opacity={0.3 + clampedAct * 0.7}
                />
            {/if}
        </div>
    </div>
{/snippet}

<svelte:head>
    {#if mobilePerformance.isMobile}
        <style>
            html, body {
                scroll-snap-type: y mandatory;
            }
        </style>
    {/if}
</svelte:head>

<div class="rect-nav-wrap" class:is-mobile={mobilePerformance.isMobile} style="height: calc({maxVirtualH * SCROLL_MULTIPLIER}px + 100vh);">
    {#if mobilePerformance.isMobile}
        <div class="scroll-snap-targets" style="position: absolute; top: 0; left: 0; width: 10px; height: 100%; pointer-events: none; z-index: 0;">
            {#each scrollTargets as target, idx}
                {@const scrollPosition = (target - scrollTargets[0]) / (scrollTargets[N-1] - scrollTargets[0]) * (maxVirtualH * SCROLL_MULTIPLIER)}
                <div style="position: absolute; top: {scrollPosition}px; height: 100vh; width: 10px; scroll-snap-align: start; scroll-snap-stop: always;"></div>
            {/each}
        </div>
    {/if}
    <div class="sticky-viewport">
        <div class="stack-container" style:aspect-ratio="1600 / {maxVirtualH}" style:transform="translateY({parallaxY}px)">
            {#if !mobilePerformance.isMobile}
                <!-- One canvas and one SVG for the whole stack. The padded box
                     extends past the container so an opened cell is not clipped. -->
                <div
                    class="stack-layer"
                    style:top="{(-STACK_PAD / maxVirtualH) * 100}%"
                    style:bottom="{(-STACK_PAD / maxVirtualH) * 100}%"
                >
                    <CylinderGlassStack
                        cells={stackCells}
                        logicalWidth={1600}
                        logicalHeight={stackH}
                        params={glassParams}
                        pixelBudget={stackPixelBudget}
                    />
                    <svg
                        class="stack-svg-overlay"
                        viewBox="0 0 1600 {stackH}"
                        preserveAspectRatio="none"
                    >
                        {#each stackPaths as p (p.index)}
                            <path
                                class="border-path"
                                class:active={p.active}
                                d={p.d}
                                fill="none"
                                stroke="url(#white-border-grad)"
                                stroke-width="3"
                                stroke-linejoin="round"
                            />
                        {/each}
                    </svg>
                </div>
            {/if}
            {#each processSteps as step, idx}
                {@render rectScene(step, idx)}
            {/each}
        </div>
    </div>
    
    <!-- Left and Right Edge Fade/Blur Overlays -->
    <div class="edge-fade edge-fade-left"></div>
    <div class="edge-fade edge-fade-right"></div>

    <!-- Triangular Info Box -->
    {#if selectedIdx !== -1 && pendingOpenIdx === -1 && showBottomGradient && !isCellEntered}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="triangle-info-wrapper" class:is-mobile={mobilePerformance.isMobile} transition:fade={{ duration: 400 }}>
            <!-- Background remains persistent -->
            <div class="triangle-bg"></div>

            <!-- Content fades on step change -->
            {#key selectedIdx}
                {@const activeStep = processSteps[selectedIdx]}
                <div class="triangle-content" in:fade={{ duration: 300, delay: 300 }} out:fade={{ duration: 300 }}>
                    <div class="triangle-shape-float"></div>
                    <div class="info-header">
                        <span class="inline-icon info-logo">{@html activeStep.icon}</span>
                        <h3 class="info-title" style="view-transition-name: noid-cell-title;">
                            {activeStep.title}
                        </h3>
                    </div>
                    <p class="info-description">{activeStep.description}</p>
                </div>
            {/key}
        </div>
    {/if}
</div>

<style>
    .rect-nav-wrap {
        position: relative;
        width: 100%;
        overflow: visible;
        display: block;
    }

    .sticky-viewport {
        position: sticky;
        top: 0;
        height: 100vh;
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
    }


    .stack-container {
        position: relative;
        width: 100%;
        max-width: 1600px;
        margin: 0 auto;
    }

    .rect-scene-wrapper {
        position: absolute;
        left: 0;
        width: 100%;
        cursor: pointer;
        pointer-events: none;
        z-index: 30;
    }

    /* Shared glass canvas + border outlines for every cell. One element each
       instead of one per cell, so the browser composites a single layer and
       rasterises a single SVG per frame rather than seven of each. */
    .stack-layer {
        position: absolute;
        left: 0;
        right: 0;
        pointer-events: none;
        z-index: 1;
    }

    .stack-svg-overlay {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        overflow: visible;
        z-index: 5;
    }

    /* ── Shared Text Styles (Used by Mobile) ── */
    .mobile-text-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: 40px;
        z-index: 10;
        pointer-events: none;
        opacity: 0.85;
        text-align: center;
        transition: opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        text-shadow: 0 2px 10px rgba(255, 255, 255, 0.8);
    }
    
    .mobile-text-overlay.active {
        opacity: 1;
        transform: scale(1.05);
    }

    .mobile-header {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
    }

    .step-number-glow {
        font-family: "NeueMetanaNext", sans-serif;
        font-size: 3.2rem;
        font-weight: 900;
        color: rgba(0, 0, 0, 0.4);
        line-height: 1;
    }
    
    .title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    .step-title {
        font-family: "Italiana", serif;
        font-size: 1.6rem;
        font-weight: 600;
        color: #111;
        margin: 0;
        text-transform: lowercase;
    }
    
    .inline-icon {
        display: inline-flex;
        align-items: center;
        color: rgba(0, 0, 0, 0.6);
        transform: scale(1.3);
    }
    .inline-icon :global(.step-icon) {
        width: 20px;
        height: 20px;
        stroke: currentColor;
    }
    
    .step-desc {
        font-family: "Ranade", sans-serif;
        font-size: 1rem;
        font-weight: 600;
        line-height: 1.5;
        color: rgba(0, 0, 0, 0.7);
        margin: 0;
        max-width: 90%;
    }

    .rect-container-outer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        pointer-events: auto;
    }

    .rect-container-outer :global(.liquid-glass-container) {
        width: 100% !important;
        height: 100% !important;
        aspect-ratio: auto !important;
    }

    .rect-svg-overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 5;
        overflow: visible;
    }

    .border-path {
        vector-effect: non-scaling-stroke;
        opacity: 0.15;
        transition: opacity 0.3s ease;
    }

    .border-path.active {
        opacity: 0.6;
    }
    
    .mobile-fallback-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        /* clip-path set via inline style */
        transition: opacity 0.4s ease;
    }

    /* ── Edge Fade/Blur Overlays ── */
    .edge-fade {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 30%;
        pointer-events: none;
        z-index: 20;
    }
    .rect-nav-wrap.is-mobile .edge-fade {
        opacity: 0.5;
    }
    .edge-fade-left {
        left: 0;
        background: linear-gradient(to right, rgba(255, 255, 255, 1.0) 0%, rgba(255, 255, 255, 0) 100%);
    }
    .edge-fade-right {
        right: 0;
        background: linear-gradient(to left, rgba(255, 255, 255, 1.0) 0%, rgba(255, 255, 255, 0) 100%);
    }

    /* Adjust for dark mode compatibility if needed */
    :global(.dark-mode) .edge-fade-left {
        background: linear-gradient(to right, rgba(15, 15, 15, 1) 0%, rgba(15, 15, 15, 0.8) 50%, transparent 100%);
    }
    :global(.dark-mode) .edge-fade-right {
        background: linear-gradient(to left, rgba(15, 15, 15, 1) 0%, rgba(15, 15, 15, 0.8) 50%, transparent 100%);
    }

    /* ── Triangular Info Box ── */
    .triangle-info-wrapper {
        position: fixed;
        top: var(--header-height, 80px);
        /* The artwork (.stack-container) caps at max-width:1600px and centers
           inside this full-bleed wrapper, so on wide viewports its right edge
           sits inboard of the viewport edge. Shift left by that same gap so
           this panel's edge lines up with the artwork's edge instead of
           floating past it. */
        right: max(0px, calc((100vw - 1600px) / 2));
        /* Sized off the actual remaining viewport height below the header
           (not vw) so the box's bottom edge reaches the bottom of the
           viewport on (nearly) any window size — previously it was sized off
           vw alone, so on tall/narrow windows its diagonal fade ran out well
           before the last parallelogram cell did. Still scales down on
           viewports narrower than the 1600px artwork cap so it doesn't
           swallow the whole width. */
        width: clamp(420px, 66vw, 900px);
        height: clamp(420px, calc(100vh - var(--header-height, 80px)), 1100px);
        z-index: 2000;
        pointer-events: none;
    }

    .triangle-info-wrapper.is-mobile {
        top: auto;
        bottom: 0;
        right: auto;
        left: 0;
        width: 100vw;
        height: 180px;
    }

    .triangle-bg {
        position: absolute;
        inset: 0;
        /* Fade band runs 38%-58%. The curve is a smooth zero-derivative
           blend-in (38%-50%, half a smoothstep so it leaves the opaque zone
           with no kink) that hands off — at matching slope, so no kink at the
           join either — to a dead-straight linear ramp (50%-58%) that commits
           to fully transparent instead of tapering off with a long, soft,
           "rounded" tail. The band sits 13 points further along the diagonal
           than it used to, which pushes the solid part of the triangle further
           left and further down so the title has real backing behind it. */
        mask-image: linear-gradient(225deg,
            rgba(0,0,0,1) 0%, rgba(0,0,0,1) 38%,
            rgba(0,0,0,0.98) 40%, rgba(0,0,0,0.926) 42%,
            rgba(0,0,0,0.844) 44%, rgba(0,0,0,0.741) 46%,
            rgba(0,0,0,0.624) 48%, rgba(0,0,0,0.5) 50%,
            rgba(0,0,0,0.375) 52%, rgba(0,0,0,0.25) 54%,
            rgba(0,0,0,0.125) 56%, rgba(0,0,0,0) 58%);
        -webkit-mask-image: linear-gradient(225deg,
            rgba(0,0,0,1) 0%, rgba(0,0,0,1) 38%,
            rgba(0,0,0,0.98) 40%, rgba(0,0,0,0.926) 42%,
            rgba(0,0,0,0.844) 44%, rgba(0,0,0,0.741) 46%,
            rgba(0,0,0,0.624) 48%, rgba(0,0,0,0.5) 50%,
            rgba(0,0,0,0.375) 52%, rgba(0,0,0,0.25) 54%,
            rgba(0,0,0,0.125) 56%, rgba(0,0,0,0) 58%);
        background: linear-gradient(to top, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.72) 100%);
        backdrop-filter: blur(9px);
        -webkit-backdrop-filter: blur(9px);
    }

    .triangle-info-wrapper.is-mobile .triangle-bg {
        /* Remove the diagonal triangle cut-out on mobile */
        mask-image: none;
        -webkit-mask-image: none;
        /* 50% more opaque background */
        background: linear-gradient(to top, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 0.8) 50%, rgba(255, 255, 255, 0) 100%);
    }

    :global(.dark-mode) .triangle-bg {
        background: linear-gradient(to top, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0.3) 100%);
    }

    :global(.dark-mode) .triangle-info-wrapper.is-mobile .triangle-bg {
        background: linear-gradient(to top, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0.8) 50%, rgba(0, 0, 0, 0) 100%);
    }

    .triangle-content {
        position: absolute;
        inset: 0;
        box-sizing: border-box;
        padding-top: 60px;
        padding-right: 120px;
        text-align: right;
    }

    .triangle-info-wrapper.is-mobile .triangle-content {
        position: absolute;
        top: auto;
        bottom: 40px;
        left: 20px;
        width: calc(100% - 40px);
        padding: 0;
        text-align: left;
    }

    .triangle-shape-float {
        float: left;
        /* Fills the padded content box so it scales with the now-responsive
           .triangle-info-wrapper instead of assuming a fixed 800px parent. */
        width: 100%;
        height: 100%;
        shape-outside: polygon(0 0, 100% 100%, 0 100%);
        margin-right: 30px;
    }

    .triangle-info-wrapper.is-mobile .triangle-shape-float {
        display: none;
    }

    .info-header {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 16px;
        margin-bottom: 12px;
    }

    .triangle-info-wrapper.is-mobile .info-header {
        justify-content: flex-start;
    }

    .info-logo {
        display: inline-flex;
        align-items: center;
        color: rgba(0,0,0,0.8);
        filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));
    }

    .info-logo :global(svg) {
        width: 48px;
        height: 48px;
        stroke: currentColor;
    }

    :global(.dark-mode) .info-logo {
        color: #eee;
    }

    .info-title {
        font-family: "Italiana", serif;
        font-size: 2.7rem;
        font-weight: 600;
        color: #111;
        margin: 0;
        text-transform: lowercase;
    }

    :global(.dark-mode) .info-title {
        color: #eee;
    }

    .info-description {
        font-family: "Inter", system-ui, sans-serif;
        font-size: 1.35rem;
        line-height: 1.4;
        color: #444;
        margin: 0;
    }

    :global(.dark-mode) .info-description {
        color: #aaa;
    }
</style>
