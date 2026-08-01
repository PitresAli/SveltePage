<script>
    import { onMount, onDestroy } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import LiquidGlass from "$lib/components/LiquidGlass.svelte";
    import ContactSettingsPanel from "$lib/components/ContactSettingsPanel.svelte";
    import { contactSettings } from "$lib/contactSettings.svelte.js";

    let mounted = $state(false);
    let stage = $state(null);
    let canvas = $state(null);
    let hovered = $state(-1);
    let showSettings = $state(false);

    const cs = contactSettings.values;

    onMount(() => {
        setTimeout(() => (mounted = true), 50);
    });

    const rings = $derived(cs.rings.items);

    function handleStageMove(e) {
        if (!stage) return;
        const rect = stage.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist =
            (Math.hypot(e.clientX - cx, e.clientY - cy) / (rect.width / 2)) * 50;
        hovered = rings.findIndex(
            (ring) => Math.abs(dist - ring.r) < cs.rings.hoverBand,
        );
    }

    function handleStageClick() {
        if (hovered < 0) return;
        const ring = rings[hovered];
        if (ring.external) {
            window.open(ring.href, "_blank", "noopener");
        } else {
            window.location.href = ring.href;
        }
    }

    // Per-ring text layout: glyphs are placed with their REAL proportional
    // widths (measured with measureText, kerning-corrected to the full-string
    // width), so the sentence looks like normal text curved onto the ring
    // instead of evenly-spaced letters.
    const advanceCache = new Map();

    function layoutForRing(ring, fontPx) {
        const key = `${headingFontWeight}|${headingFontFamily}|${fontPx}|${ring.text}`;
        let lay = advanceCache.get(key);
        if (lay) return lay;
        const chars = ring.text.split("");
        const adv = [];
        let sum = 0;
        for (const ch of chars) {
            const w = tlCtx.measureText(ch).width;
            adv.push(w);
            sum += w;
        }
        let total = sum;
        if (chars.length > 1) {
            total = tlCtx.measureText(ring.text).width;
            if (total > 0 && sum > 0) {
                const k = total / sum;
                for (let i = 0; i < adv.length; i++) adv[i] *= k;
            }
        }
        lay = { chars, adv, total };
        if (advanceCache.size > 300) advanceCache.clear();
        advanceCache.set(key, lay);
        return lay;
    }

    let textLayer;
    let tlCtx;
    let ctx;
    let sizePx = 0;
    let srcX;
    let srcY;
    let raf;
    let t0 = 0;
    let resizeObserver;
    // Per-ring hover strength, eased in/out each frame (0 -> 1)
    let hoverStrength = [];
    // Heading font family/weight, read from CSS vars so the rings match the
    // page titles (e.g. "NeueMetana").
    let headingFontFamily = "'NeueMetana', sans-serif";
    let headingFontWeight = "495";
    let lastLens = { center: 0, edge: 0, exponent: 0 };
    // Runtime image blur: the clean photo is re-blurred on a canvas so the
    // background softness is adjustable; the baked webp is only a fallback.
    let cleanImg;
    let imageBlurURL = $state("");
    let blurTimer;

    function readHeadingFont() {
        const h1 = document.querySelector(".contact-header h1");
        if (!h1) return;
        const cs2 = getComputedStyle(h1);
        if (cs2.fontFamily) headingFontFamily = cs2.fontFamily;
        if (cs2.fontWeight) headingFontWeight = cs2.fontWeight;
    }

    function loadCleanImage() {
        cleanImg = new Image();
        cleanImg.onload = () => {
            renderImageBlur();
        };
        cleanImg.src = "/images/contact-sphere-clean.jpg";
    }

    function renderImageBlur() {
        if (!sizePx || !cleanImg || !cleanImg.naturalWidth) return;
        const blur = cs.rings.imageBlur;
        const c = document.createElement("canvas");
        c.width = sizePx;
        c.height = sizePx;
        const g = c.getContext("2d");
        if (blur > 0.05) g.filter = `blur(${blur}px)`;
        const iw = cleanImg.naturalWidth;
        const ih = cleanImg.naturalHeight;
        const sc = Math.max(sizePx / iw, sizePx / ih);
        const w = iw * sc;
        const h = ih * sc;
        g.drawImage(cleanImg, (sizePx - w) / 2, (sizePx - h) / 2, w, h);
        imageBlurURL = c.toDataURL("image/jpeg", 0.85);
    }

    function smoothstep(t) {
        const c = Math.min(1, Math.max(0, t));
        return c * c * (3 - 2 * c);
    }

    // Precompute the per-pixel radial lens mapping (parameterized distortion).
    // Magnification m(r) = center - (center - edge) * (r/R)^exponent.
    // Where the radial scale would collapse or squash glyphs (radial scale
    // below 75% of tangential, or a fold), the mapping falls back to
    // identity so the ring text never gets distorted into unreadable shapes.
    function buildLens(w, h) {
        const cx = w / 2;
        const cy = h / 2;
        const R = Math.min(w, h) / 2;
        const { center, edge, exponent } = cs.rings.lens;
        srcX = new Float32Array(w * h);
        srcY = new Float32Array(w * h);
        for (let y = 0; y < h; y++) {
            const row = y * w;
            for (let x = 0; x < w; x++) {
                const dx = x - cx;
                const dy = y - cy;
                const r = Math.hypot(dx, dy);
                if (r > R) {
                    srcX[row + x] = -1;
                    srcY[row + x] = -1;
                    continue;
                }
                const q = r / R;
                let m = center - (center - edge) * Math.pow(q, exponent);
                let useLens = m > 0.6;
                if (useLens) {
                    const mPrime =
                        (-(center - edge) * exponent * Math.pow(q, exponent - 1)) / R;
                    const denom = m - r * mPrime;
                    if (denom <= 0 || m / denom < 0.75) useLens = false;
                }
                if (useLens) {
                    srcX[row + x] = cx + dx / m;
                    srcY[row + x] = cy + dy / m;
                } else {
                    srcX[row + x] = cx + dx;
                    srcY[row + x] = cy + dy;
                }
            }
        }
        lastLens = { center, edge, exponent };
    }

    // Sentence-as-a-unit flip.
    // The text is tangent everywhere except an upright zone around the bottom
    // of the sphere (|b| <= uprightArc). There the WHOLE sentence is rotated
    // 180° about the sphere center (positions + glyphs), so it reads
    // left-to-right instead of upside-down. At each zone boundary the swap
    // happens as a quick curtain sweep (left -> right), with per-letter
    // alphas summing to 1 at all times, so the text never goes blank.
    // Entering/exiting is derived from the ring's rotation direction.
    function textAlphas(b, dbdt, p, W, H) {
        const ab = Math.abs(b);
        if (ab < H) return [0, 1];
        if (ab > H + W) return [1, 0];
        const entering = dbdt * b < 0;
        const q = entering ? (H + W - ab) / W : (ab - H) / W;
        const sw = smoothstep((1.24 * q - p) / 0.24);
        return entering ? [1 - sw, sw] : [sw, 1 - sw];
    }

    function drawTextLayer(t) {
        const s = sizePx / 100;
        tlCtx.clearRect(0, 0, sizePx, sizePx);
        tlCtx.fillStyle = "#ffffff";
        tlCtx.textAlign = "center";
        tlCtx.textBaseline = "middle";
        const W = Math.max(1, cs.rings.flipWindow);
        const H = cs.rings.uprightArc;
        rings.forEach((ring, ri) => {
            const dir = ring.reverse ? -1 : 1;
            const rot = (360 / ring.duration) * t * dir;
            const a = ring.arc + rot;
            const b = ((a - 180 + 540) % 360) - 180;
            const dbdt = (360 / ring.duration) * dir;
            const font = ring.font ?? cs.rings.font;
            const fontPx = font * s;
            const hov = hoverStrength[ri] || 0;
            const hv = cs.rings.hover;
            tlCtx.font = `${headingFontWeight} ${fontPx}px ${headingFontFamily}`;
            const { chars, adv, total } = layoutForRing(ring, fontPx);
            const L = chars.length;
            const radPerPx = cs.rings.spacing / (ring.r * s);
            let cum = 0;
            tlCtx.save();
            if (hov > 0.01) {
                tlCtx.shadowColor = `rgba(255,255,255,${hv.opacity})`;
                tlCtx.shadowBlur = hv.glow * s * hov;
            }
            chars.forEach((ch, i) => {
                const p = L > 1 ? i / (L - 1) : 0.5;
                const [aT, aU] = textAlphas(b, dbdt, p, W, H);
                const center = cum + adv[i] / 2;
                const off = (center - total / 2) * radPerPx;
                const d = total > 0 ? Math.abs(center - total / 2) / (total / 2) : 0;
                const bright = 1 - (1 - cs.rings.brightEdge) * d * d;
                const phi = a + (off * 180) / Math.PI;
                const x = (50 + ring.r * Math.sin((phi * Math.PI) / 180)) * s;
                const y = (50 - ring.r * Math.cos((phi * Math.PI) / 180)) * s;
                const baseA = Math.min(1, bright * (1 + hv.boost * hov));
                if (aT > 0.001) {
                    tlCtx.globalAlpha = baseA * aT;
                    tlCtx.save();
                    tlCtx.translate(x, y);
                    tlCtx.rotate((phi * Math.PI) / 180);
                    tlCtx.fillText(ch, 0, 0);
                    tlCtx.restore();
                }
                if (aU > 0.001) {
                    // Upright variant: mirror the arc offset about the ring's
                    // center angle and flip glyphs 180 degrees in place, so
                    // the sentence reads left-to-right at the bottom.
                    const phiU = 2 * a - phi;
                    const xU = (50 + ring.r * Math.sin((phiU * Math.PI) / 180)) * s;
                    const yU = (50 - ring.r * Math.cos((phiU * Math.PI) / 180)) * s;
                    tlCtx.globalAlpha = baseA * aU;
                    tlCtx.save();
                    tlCtx.translate(xU, yU);
                    tlCtx.rotate(((phiU + 180) * Math.PI) / 180);
                    tlCtx.fillText(ch, 0, 0);
                    tlCtx.restore();
                }
                cum += adv[i];
            });
            tlCtx.restore();
        });
        tlCtx.globalAlpha = 1;
    }

    function applyLens() {
        const w = sizePx;
        const src = tlCtx.getImageData(0, 0, w, w);
        const out = ctx.createImageData(w, w);
        const d = src.data;
        const o = out.data;
        for (let y = 0; y < w; y++) {
            const row = y * w;
            for (let x = 0; x < w; x++) {
                const sx = srcX[row + x];
                if (sx < 0) continue;
                const sy = srcY[row + x];
                const x0 = Math.floor(sx);
                const y0 = Math.floor(sy);
                const fx = sx - x0;
                const fy = sy - y0;
                const x1 = Math.min(x0 + 1, w - 1);
                const y1 = Math.min(y0 + 1, w - 1);
                const i00 = (y0 * w + x0) * 4;
                const i10 = (y0 * w + x1) * 4;
                const i01 = (y1 * w + x0) * 4;
                const i11 = (y1 * w + x1) * 4;
                const oi = (row + x) * 4;
                for (let ch = 0; ch < 4; ch++) {
                    const top = d[i00 + ch] * (1 - fx) + d[i10 + ch] * fx;
                    const bot = d[i01 + ch] * (1 - fx) + d[i11 + ch] * fx;
                    o[oi + ch] = top * (1 - fy) + bot * fy;
                }
            }
        }
        ctx.putImageData(out, 0, 0);
    }

    function frame(now) {
        const t = (now - t0) / 1000;
        if (hoverStrength.length !== rings.length) {
            hoverStrength = rings.map(() => 0);
        }
        rings.forEach((ring, ri) => {
            const tgt = hovered === ri ? 1 : 0;
            hoverStrength[ri] += (tgt - hoverStrength[ri]) * cs.rings.hover.speed;
        });
        const lens = cs.rings.lens;
        if (
            lens.center !== lastLens.center ||
            lens.edge !== lastLens.edge ||
            lens.exponent !== lastLens.exponent
        ) {
            buildLens(sizePx, sizePx);
        }
        drawTextLayer(t);
        applyLens();
        raf = requestAnimationFrame(frame);
    }

    function handleResize() {
        if (!stage || !canvas) return;
        const px = Math.round(stage.getBoundingClientRect().width);
        if (px <= 0 || px === sizePx) return;
        sizePx = px;
        canvas.width = px;
        canvas.height = px;
        textLayer = document.createElement("canvas");
        textLayer.width = px;
        textLayer.height = px;
        tlCtx = textLayer.getContext("2d");
        ctx = canvas.getContext("2d");
        readHeadingFont();
        buildLens(px, px);
        renderImageBlur();
    }

    onMount(() => {
        t0 = performance.now();
        readHeadingFont();
        handleResize();
        loadCleanImage();
        resizeObserver = new ResizeObserver(handleResize);
        if (stage) resizeObserver.observe(stage);
        raf = requestAnimationFrame(frame);
    });

    onDestroy(() => {
        if (raf) cancelAnimationFrame(raf);
        if (resizeObserver) resizeObserver.disconnect();
    });

    // Re-blur the background image when the setting changes (debounced)
    $effect(() => {
        const blur = cs.rings.imageBlur;
        blurTimer = setTimeout(() => renderImageBlur(), 150);
        return () => clearTimeout(blurTimer);
    });
</script>

<div class="contact-page">
    <ContactSettingsPanel bind:open={showSettings} />

    <header
        class="contact-header transition-opacity duration-1000"
        class:opacity-0={!mounted}
    >
        <div class="mb-10">
            <BackButton />
        </div>
        <h1
            class="text-[3.5rem] sm:text-[4.5rem] md:text-[6rem] lg:text-[7rem] xl:text-[8rem] leading-none bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent"
            style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            contacts
        </h1>
    </header>

    <div
        class="sphere-stage transition-opacity duration-1000 delay-150"
        class:opacity-0={!mounted}
        class:interactive={hovered >= 0}
        style="width: min({cs.rings.stageSize}vmin, 510px, calc(100vh - 280px)); height: min({cs.rings.stageSize}vmin, 510px, calc(100vh - 280px));"
        bind:this={stage}
        onmousemove={handleStageMove}
        onmouseleave={() => (hovered = -1)}
        onclick={handleStageClick}
        role="group"
        aria-label="Contact links"
    >
        <div class="sphere-glass">
            <LiquidGlass
                imageSrc={imageBlurURL || "/images/contact-sphere-bg.webp"}
                quality="high"
                refThickness={cs.glass.refThickness}
                refFactor={cs.glass.refFactor}
                dispersionR={cs.glass.dispersionR}
                dispersionG={cs.glass.dispersionG}
                dispersionB={cs.glass.dispersionB}
                baseDispersion={cs.glass.baseDispersion}
                hoverDispersion={cs.glass.hoverDispersion}
                blurRadius={cs.glass.blurRadius}
                fresnelRange={cs.glass.fresnelRange}
                fresnelHardness={cs.glass.fresnelHardness}
                fresnelFactor={cs.glass.fresnelFactor}
                glareAngle={cs.glass.glareAngle}
                glareFactor={cs.glass.glareFactor}
                glareConvergence={cs.glass.glareConvergence}
                glareRange={cs.glass.glareRange}
                glareHardness={cs.glass.glareHardness}
                shineStrength={cs.glass.shineStrength}
                lightingIntensity={cs.glass.lightingIntensity}
                tintColor={[
                    cs.glass.tintR,
                    cs.glass.tintG,
                    cs.glass.tintB,
                    cs.glass.tintA,
                ]}
            />
            <div
                class="edge-highlight"
                style="opacity: {cs.edge.opacity}; padding: {cs.edge.padding}px;"
            ></div>
        </div>

        <canvas class="rings-canvas" bind:this={canvas}></canvas>
    </div>
</div>

<style>
    .contact-page {
        position: relative;
        min-height: 100vh;
        background: #000;
        display: flex;
        flex-direction: column;
        align-items: center;
        overflow: hidden;
        padding: 2.5rem 1rem 4rem;
    }

    .contact-header {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        width: 100%;
        z-index: 2;
    }

    .sphere-stage {
        position: relative;
        margin-top: clamp(0.5rem, 3vmin, 2.5rem);
        z-index: 1;
    }

    .sphere-stage.interactive {
        cursor: pointer;
    }

    .sphere-glass {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        overflow: hidden;
        box-shadow:
            0 18px 45px rgba(0, 0, 0, 0.8),
            0 0 35px rgba(0, 0, 0, 0.6),
            inset 0 12px 24px rgba(0, 0, 0, 0.35);
    }

    .edge-highlight {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background: radial-gradient(
                circle at 50% 50%,
                transparent 97%,
                rgba(255, 255, 255, 0.15) 98%,
                rgba(255, 255, 255, 0.5) 100%
            ),
            conic-gradient(
                from 225deg at 50% 50%,
                rgba(255, 255, 255, 0.3) 0deg,
                rgba(255, 255, 255, 0.2) 45deg,
                rgba(255, 255, 255, 0) 90deg,
                rgba(255, 255, 255, 0) 135deg,
                rgba(255, 255, 255, 0.2) 180deg,
                rgba(255, 255, 255, 0.3) 225deg,
                rgba(255, 255, 255, 0.2) 270deg,
                rgba(255, 255, 255, 0) 315deg,
                rgba(255, 255, 255, 0.3) 360deg
            );
        -webkit-mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
        mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        pointer-events: none;
        z-index: 100;
    }

    .rings-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }

    @media (max-width: 640px) {
        .contact-page {
            padding-top: 1.5rem;
        }
    }
</style>
