<script>
    import { fade } from "svelte/transition";
    import { onMount } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import StarField from "$lib/components/StarField.svelte";

    let mounted = $state(false);
    let canvasEl = $state(null);

    const textParagraphs = [
        "I'm a designer and developer working across the full creative pipeline — from concept through design, prototype, engineer, and iterate. Every project is an exploration rooted in the belief that craft and concept are inseparable. I build things that aim to feel as considered as they are useful.",
        "My work spans from humanoid robotics design to interactive digital experiences, always pursuing the intersection of aesthetic precision and functional clarity. The goal is not to add or subtract, but to arrive at the shape that the problem itself demands — whether that's a physical object, an interface, or a system."
    ];

    onMount(() => {
        setTimeout(() => (mounted = true), 50);
    });

    let containerEl = $state(null);

    function renderFisheye() {
        if (!canvasEl || !containerEl) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = containerEl.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        if (w < 1 || h < 1) return;

        canvasEl.width = w * dpr;
        canvasEl.height = h * dpr;
        canvasEl.style.width = w + "px";
        canvasEl.style.height = h + "px";

        const ctx = canvasEl.getContext("2d");
        ctx.scale(dpr, dpr);

        ctx.clearRect(0, 0, w, h);
        const fontSize = Math.min(16, w / 30);
        ctx.font = `${fontSize}px "Ubuntu", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        const lineHeight = fontSize * 1.7;
        const maxWidth = Math.min(w * 0.8, 580);
        const startY = h / 2 * 0.8 - lineHeight * 0.5;

        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";

        let currentY = startY - (textParagraphs.length - 1) * lineHeight * 0.5;
        for (const para of textParagraphs) {
            const words = para.split(" ");
            let lines = [];
            let currentLine = "";
            for (const word of words) {
                const test = currentLine ? currentLine + " " + word : word;
                if (ctx.measureText(test).width > maxWidth && currentLine) {
                    lines.push(currentLine);
                    currentLine = word;
                } else {
                    currentLine = test;
                }
            }
            if (currentLine) lines.push(currentLine);
            for (const line of lines) {
                ctx.fillText(line, w / 2, currentY);
                currentY += lineHeight;
            }
            currentY += lineHeight * 0.5;
        }

        const imageData = ctx.getImageData(0, 0, w * dpr, h * dpr);
        const data = imageData.data;
        const output = new ImageData(w * dpr, h * dpr);
        const outData = output.data;

        const cx = (w * dpr) / 2;
        const cy = (h * dpr) / 2 * 0.9;
        const radius = Math.sqrt(cx * cx + cy * cy);
        const strength = 0.5;

        for (let py = 0; py < h * dpr; py++) {
            for (let px = 0; px < w * dpr; px++) {
                const dx = px - cx;
                const dy = py - cy;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const normDist = dist / radius;

                let srcX, srcY;
                if (normDist <= 1) {
                    const theta = Math.atan2(dy, dx);
                    const r2 = normDist * normDist;
                    const distortedR = normDist + strength * r2 * r2 * normDist;
                    const finalR = Math.min(distortedR, 1.0) * radius;
                    srcX = Math.round(cx + finalR * Math.cos(theta));
                    srcY = Math.round(cy + finalR * Math.sin(theta));
                } else {
                    srcX = px;
                    srcY = py;
                }

                srcX = Math.max(0, Math.min(w * dpr - 1, srcX));
                srcY = Math.max(0, Math.min(h * dpr - 1, srcY));

                const srcIdx = (srcY * (w * dpr) + srcX) * 4;
                const dstIdx = (py * (w * dpr) + px) * 4;
                outData[dstIdx] = data[srcIdx];
                outData[dstIdx + 1] = data[srcIdx + 1];
                outData[dstIdx + 2] = data[srcIdx + 2];
                outData[dstIdx + 3] = data[srcIdx + 3];
            }
        }

        ctx.putImageData(output, 0, 0);
    }

    $effect(() => {
        if (!mounted) return;
        const el = containerEl;
        if (!el) return;

        renderFisheye();
        const ro = new ResizeObserver(() => renderFisheye());
        ro.observe(el);
        return () => ro.disconnect();
    });
</script>

<div class="about-page">
    <StarField active={true} />

    <div class="glass-overlay">
        <div class="glass-edge top-edge"></div>
        <div class="glass-edge bottom-edge"></div>
        <div class="glass-edge left-edge"></div>
        <div class="glass-edge right-edge"></div>
        <div class="glass-glare"></div>
    </div>

    <main class="about-main">
        <header class="text-center" class:opacity-0={!mounted}>
            <div class="mb-12">
                <BackButton />
            </div>
            <h1
                class="text-[3.5rem] sm:text-[4.5rem] md:text-[6rem] lg:text-[8rem] xl:text-[10rem] leading-none bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
                style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
            >
                about
            </h1>
        </header>

        {#if mounted}
            <div class="fisheye-stage" bind:this={containerEl}>
                <canvas bind:this={canvasEl} class="fisheye-canvas" />
            </div>
        {/if}
    </main>
</div>

<style>
    .about-page {
        background: #000;
        min-height: 100vh;
    }

    .glass-overlay {
        position: fixed;
        inset: 0;
        z-index: 3001;
        pointer-events: none;
        backdrop-filter: blur(8px) saturate(140%);
        -webkit-backdrop-filter: blur(8px) saturate(140%);
        background: rgba(245, 235, 225, 0.03);
        overflow: hidden;
    }

    .glass-edge {
        position: absolute;
        pointer-events: none;
    }

    .top-edge {
        top: 0;
        left: 0;
        right: 0;
        height: 120px;
        background: linear-gradient(to bottom,
            rgba(255, 255, 255, 0.08) 0%,
            rgba(255, 255, 255, 0.04) 40%,
            transparent 100%
        );
    }

    .bottom-edge {
        bottom: 0;
        left: 0;
        right: 0;
        height: 120px;
        background: linear-gradient(to top,
            rgba(255, 255, 255, 0.08) 0%,
            rgba(255, 255, 255, 0.04) 40%,
            transparent 100%
        );
    }

    .left-edge {
        top: 0;
        bottom: 0;
        left: 0;
        width: 100px;
        background: linear-gradient(to right,
            rgba(255, 255, 255, 0.06) 0%,
            rgba(255, 255, 255, 0.03) 40%,
            transparent 100%
        );
    }

    .right-edge {
        top: 0;
        bottom: 0;
        right: 0;
        width: 100px;
        background: linear-gradient(to left,
            rgba(255, 255, 255, 0.06) 0%,
            rgba(255, 255, 255, 0.03) 40%,
            transparent 100%
        );
    }

    .glass-glare {
        position: absolute;
        top: -50%;
        left: -50%;
        width: 200%;
        height: 200%;
        pointer-events: none;
        background: conic-gradient(
            from 0deg at 50% 50%,
            transparent 0deg,
            rgba(255, 255, 255, 0.02) 30deg,
            rgba(255, 255, 255, 0.06) 45deg,
            rgba(255, 255, 255, 0.02) 60deg,
            transparent 90deg,
            transparent 180deg,
            rgba(255, 255, 255, 0.02) 210deg,
            rgba(255, 255, 255, 0.06) 225deg,
            rgba(255, 255, 255, 0.02) 240deg,
            transparent 270deg,
            transparent 360deg
        );
        animation: glare-rotate 12s linear infinite;
    }

    @keyframes glare-rotate {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }

    .about-main {
        position: relative;
        z-index: 3002;
        min-height: 100vh;
        padding: 3rem 1.5rem 6rem;
        max-width: 48rem;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
    }

    .fisheye-stage {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .fisheye-canvas {
        width: 100%;
        height: 100%;
        display: block;
    }
</style>
