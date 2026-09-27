<script>
    import { onMount, onDestroy } from "svelte";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { MultiPassRenderer } from "$lib/webgl/MultiPassRenderer.js";
    import { computeGaussianKernel } from "$lib/webgl/gaussianKernel.js";
    import {
        vertexShader,
        blurVShader,
        blurHShader,
        mainFragmentShaderPolygon
    } from "$lib/webgl/shaders.js";
    import { ticker } from "$lib/ticker.js";

    /**
     * Draws every navigator cell into a single canvas with a single WebGL
     * context.
     *
     * Each cell is a parallelogram sheared across a 1600-wide box, so on its own
     * it needs a canvas tall enough for the shear (~2800 rows) even when the
     * visible band is 50 rows. Seven separate canvases therefore cost ~19,600
     * rows of backing store; sharing one canvas lets the boxes overlap into the
     * stack's own height (~3,600 rows) for the same pixels on screen. Measured
     * on this page that is 32ms/frame down to 11ms, and 17.8M backing pixels
     * down to 2.0M, at unchanged resolution.
     */

    let {
        // Draw order, back to front. Each entry:
        //   { imageSrc, vertices[8], box[4], center[2], maxDepth, tint[4], quality }
        // all in the stack's logical coordinate space.
        cells = [],
        logicalWidth = 1600,
        logicalHeight = 3620,
        // Glass parameters, same names and meanings as LiquidGlass.
        params = {},
        pixelBudget = null
    } = $props();

    let container;
    let canvas;
    /** @type {MultiPassRenderer|null} */
    let renderer = null;
    let gl = null;
    let isInitialized = false;
    let isVisible = true;
    let isAnimating = false;
    let animationId = null;
    let startTime = 0;
    let renderScale = 1;
    let lastCanvasW = 0;
    let lastCanvasH = 0;
    let resizeObserver;
    let intersectionObserver;
    // Dirty checking: skip re-render if cells haven't meaningfully changed
    let lastCellSnapshot = '';

    // Per-cell GPU resources, keyed by image URL so cells can share an image
    // and reordering never reloads anything.
    /** @type {Map<string, {tex: WebGLTexture, w: number, h: number, ready: boolean, blur: WebGLTexture|null, blurKey: string}>} */
    const images = new Map();

    const MAX_VERTS = 8;
    const polyData = new Float32Array(MAX_VERTS * 2);
    const shaderPoly = new Float32Array(8);
    const clipStrip = new Float32Array(8);
    const grownPoly = new Float32Array(8);
    const RASTER_MARGIN_PX = 3;
    const SEAM_OVERLAP_PX = 1.25;

    // Resolution the frosted copy of each image is blurred at. The blur only
    // shows through near a cell's edge, so it does not need canvas resolution.
    const BLUR_W = 384;
    let blurWeights = null;
    let blurFboSize = 0;

    const resolvedQuality = $derived(
        params.quality === "auto" || params.quality == null
            ? mobilePerformance.recommendedQuality
            : params.quality
    );

    const effectiveBlurRadius = $derived.by(() => {
        const r = params.blurRadius ?? 20;
        if (resolvedQuality === "low") return Math.min(r, 8);
        if (resolvedQuality === "medium") return Math.min(r, 16);
        return r;
    });

    function num(v, fallback) {
        return typeof v === "number" && Number.isFinite(v) ? v : fallback;
    }

    // ── Geometry helpers ────────────────────────────────────────────────
    const nPrev = [0, 0];
    const nNext = [0, 0];

    function edgeNormal(x0, y0, x1, y1, cx, cy, out) {
        let nx = -(y1 - y0);
        let ny = x1 - x0;
        const len = Math.hypot(nx, ny) || 1;
        nx /= len;
        ny /= len;
        if (nx * ((x0 + x1) / 2 - cx) + ny * ((y0 + y1) / 2 - cy) < 0) {
            nx = -nx;
            ny = -ny;
        }
        out[0] = nx;
        out[1] = ny;
    }

    /** Offset a 4-vertex convex polygon outward along each corner's miter. */
    function growPolygon(poly, margin, out) {
        let cx = 0;
        let cy = 0;
        for (let i = 0; i < 8; i += 2) {
            cx += poly[i];
            cy += poly[i + 1];
        }
        cx /= 4;
        cy /= 4;

        for (let i = 0; i < 4; i++) {
            const p = i * 2;
            const a = ((i + 3) % 4) * 2;
            const b = ((i + 1) % 4) * 2;
            edgeNormal(poly[a], poly[a + 1], poly[p], poly[p + 1], cx, cy, nPrev);
            edgeNormal(poly[p], poly[p + 1], poly[b], poly[b + 1], cx, cy, nNext);

            let mx = nPrev[0] + nNext[0];
            let my = nPrev[1] + nNext[1];
            const len = Math.hypot(mx, my) || 1;
            mx /= len;
            my /= len;

            const reach = margin / Math.max(mx * nNext[0] + my * nNext[1], 0.2);
            out[p] = poly[p] + mx * reach;
            out[p + 1] = poly[p + 1] + my * reach;
        }
    }

    // ── Textures ────────────────────────────────────────────────────────
    function getImage(src) {
        if (!src) return null;
        let entry = images.get(src);
        if (entry) return entry;

        entry = { tex: gl.createTexture(), w: 1, h: 1, ready: false, blur: null, blurKey: "", blurValid: false };
        images.set(src, entry);

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            if (!gl || !images.has(src)) return;
            entry.w = img.naturalWidth || img.width || 1;
            entry.h = img.naturalHeight || img.height || 1;
            gl.bindTexture(gl.TEXTURE_2D, entry.tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            entry.ready = true;
            entry.blurKey = "";
            // The first frame can run before any image textures are ready. It
            // must not remain cached as a completed frame, or the navigator
            // stays transparent even though the textures later load.
            lastCellSnapshot = "";
            wake();
        };
        img.src = src;
        return entry;
    }

    /**
     * Render the frosted copy of an image. Only the source image and the blur
     * radius affect it, so this runs on load rather than every frame.
     * Skipped entirely on low quality to save GPU time.
     */
    function ensureBlur(entry, boxAspect) {
        if (!entry.ready || resolvedQuality === "low") return null;

        // Return cached blur texture if available and still valid
        const bw = BLUR_W;
        const bh = Math.max(1, Math.round(BLUR_W / Math.max(boxAspect, 0.01)));
        const radius = Math.max(
            1,
            Math.round(Math.min(effectiveBlurRadius, 64) * (bw / Math.max(lastCanvasW, 1)))
        );
        const key = `${bw}x${bh}:${radius}`;
        if (entry.blur && entry.blurKey === key && entry.blurValid) return entry.blur;

        const vBlur = renderer.getPass("vBlur");
        const hBlur = renderer.getPass("hBlur");
        if (!vBlur || !hBlur) return null;

        if (blurFboSize !== bw * 100000 + bh) {
            vBlur.resize(bw, bh);
            hBlur.resize(bw, bh);
            blurFboSize = bw * 100000 + bh;
        }
        if (!blurWeights || blurWeights.length !== radius + 1) {
            blurWeights = computeGaussianKernel(radius);
        }

        const res = [bw, bh];
        gl.useProgram(vBlur.program);
        vBlur.setUniform("u_source", entry.tex, 0);
        vBlur.setUniform("u_resolution", res);
        vBlur.setUniformInt("u_blurRadius", radius);
        gl.uniform1fv(vBlur.uniforms["u_blurWeights"], blurWeights);
        vBlur.render();

        gl.useProgram(hBlur.program);
        hBlur.setUniform("u_source", vBlur.getOutputTexture(), 0);
        hBlur.setUniform("u_resolution", res);
        hBlur.setUniformInt("u_blurRadius", radius);
        gl.uniform1fv(hBlur.uniforms["u_blurWeights"], blurWeights);
        hBlur.render();

        if (!entry.blur) entry.blur = gl.createTexture();
        gl.bindFramebuffer(gl.FRAMEBUFFER, hBlur.fbo.fbo);
        gl.bindTexture(gl.TEXTURE_2D, entry.blur);
        gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, bw, bh, 0);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        entry.blurKey = key;
        entry.blurValid = true;
        return entry.blur;
    }

    // ── Setup ───────────────────────────────────────────────────────────
    function initWebGL() {
        if (!canvas) return;
        renderer = new MultiPassRenderer(canvas);
        gl = renderer.context;
        if (!gl) {
            console.error("WebGL2 not supported");
            return;
        }

        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(
            gl.SRC_ALPHA,
            gl.ONE_MINUS_SRC_ALPHA,
            gl.ONE,
            gl.ONE_MINUS_SRC_ALPHA
        );

        renderer.addPass("vBlur", vertexShader, blurVShader, false);
        renderer.addPass("hBlur", vertexShader, blurHShader, false);
        renderer.addPass("main", vertexShader, mainFragmentShaderPolygon, true);

        // The blur passes work at their own small resolution, never the canvas.
        renderer.getPass("vBlur").resize(1, 1);
        renderer.getPass("hBlur").resize(1, 1);
        blurFboSize = 0;

        startTime = performance.now();
        isInitialized = true;
    }

    function handleResize() {
        if (!container || !canvas) return;
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        if (cw <= 0 || ch <= 0) return;

        const dpr = Math.min(window.devicePixelRatio, mobilePerformance.maxDPR);
        const budget = pixelBudget ?? mobilePerformance.maxGlassPixels;
        const wanted = cw * dpr * ch * dpr;
        renderScale = wanted > budget ? Math.sqrt(budget / wanted) : 1;

        const pw = Math.round(cw * dpr * renderScale);
        const ph = Math.round(ch * dpr * renderScale);
        if (pw === lastCanvasW && ph === lastCanvasH) return;

        canvas.width = pw;
        canvas.height = ph;
        lastCanvasW = pw;
        lastCanvasH = ph;
        lastCellSnapshot = "";
        // Blur copies are sized against the canvas, so they need regenerating.
        for (const entry of images.values()) entry.blurKey = "";
        wake();
    }

    const instanceId = Math.random().toString(36).substring(2, 9);
    const tickerId = `glass-stack-${instanceId}`;

    function wake() {
        if (!isAnimating && isVisible && isInitialized) {
            isAnimating = true;
            ticker.add(tickerId, render);
        }
    }

    // ── Draw ────────────────────────────────────────────────────────────
    function render() {
        isAnimating = false;
        if (!gl || !renderer || !isInitialized) return false;

        const w = canvas.width;
        const h = canvas.height;
        if (w <= 0 || h <= 0) return false;

        // Geometry can move without changing a rounded cell height. Include the
        // actual raster positions and shader inputs so a cached frame never
        // leaves the glass behind its SVG outline or ignores toolbox changes.
        const scale = w / logicalWidth;
        const px = (value) => Math.round(value * scale * 2) / 2;
        const snapshot = JSON.stringify([
            w, h, resolvedQuality, effectiveBlurRadius, params,
            cells.map((c) => [
                c.index, c.imageSrc, c.quality, c.hovered,
                c.vertices.map(px), c.box.map(px), c.center.map(px),
                px(c.maxDepth), c.tint, c.cornerRadius,
                c.scale, c.offsetX, c.offsetY, c.rotation,
                c.brightness, c.contrast, c.vibrance, c.saturation
            ])
        ]);
        if (snapshot === lastCellSnapshot) return false;
        lastCellSnapshot = snapshot;

        const main = renderer.getPass("main");
        if (!main) return;

        const currentTime = (performance.now() - startTime) / 1000;

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(main.program);
        main.setUniform("u_resolution", [w, h]);
        main.setUniform("u_time", currentTime);
        main.setUniform("u_transition", 1.0);
        main.setUniform("u_imageMix", 1.0);
        main.setUniform("u_hasOld", 0.0);
        main.setUniform("u_highlight", num(params.highlightBias, 1));
        main.setUniform("u_refFactor", num(params.refFactor, 1.4));
        main.setUniform("u_dispersionR", num(params.dispersionR, -0.02));
        main.setUniform("u_dispersionG", num(params.dispersionG, 0));
        main.setUniform("u_dispersionB", num(params.dispersionB, 0.02));
        main.setUniform("u_baseDispersion", num(params.baseDispersion, 2.7));
        main.setUniform("u_hoverDispersion", num(params.hoverDispersion, 0));
        main.setUniform("u_fresnelRange", num(params.fresnelRange, 30));
        main.setUniform("u_fresnelHardness", num(params.fresnelHardness, 0.2));
        main.setUniform("u_fresnelFactor", num(params.fresnelFactor, 0.5));
        main.setUniform("u_glareAngle", num(params.glareAngle, 0));
        main.setUniform("u_glareFactor", num(params.glareFactor, 0.3));
        main.setUniform("u_glareConvergence", num(params.glareConvergence, 0.5));
        main.setUniform(
            "u_glareRange",
            num(params.glareRange, 40) * Math.sqrt(renderScale)
        );
        main.setUniform("u_glareHardness", num(params.glareHardness, 0.15));
        main.setUniform("u_shineStrength", num(params.shineStrength, 0.28));
        main.setUniform("u_lightingIntensity", num(params.lightingIntensity, 0));
        main.setUniform(
            "u_refThickness",
            num(params.refThickness, 60) * renderScale
        );

        for (const cell of cells) {
            const entry = getImage(cell.imageSrc);
            if (!entry || !entry.ready) continue;

            const box = cell.box;
            const boxPx = [
                box[0] * scale,
                box[1] * scale,
                box[2] * scale,
                box[3] * scale
            ];

            const quality = cell.quality ?? resolvedQuality;
            const qualityValue =
                quality === "high" ? 3.0 : quality === "medium" ? 2.0 : 1.0;
            const blurTex =
                quality === "low" ? null : ensureBlur(entry, box[2] / box[3]);
            // A newly generated blur changes the active WebGL program. Restore
            // the polygon program before uploading its cell uniforms and draw.
            gl.useProgram(main.program);

            main.setUniform("u_texture", entry.tex, 0);
            main.setUniform("u_textureOld", entry.tex, 1);
            main.setUniform("u_blurred", blurTex ?? entry.tex, 2);
            main.setUniform("u_textureSize", [entry.w, entry.h]);
            main.setUniform("u_textureSizeOld", [entry.w, entry.h]);
            main.setUniform("u_cellBox", boxPx);
            main.setUniform("u_quality", qualityValue);
            main.setUniform("u_hovered", cell.hovered ? 1.0 : 0.0);
            main.setUniform("u_tint", cell.tint ?? [1, 1, 1, 0]);
            main.setUniform("u_cornerRadius", num(cell.cornerRadius, 0) * scale);
            main.setUniform("u_cellCenter", [
                cell.center[0] * scale,
                cell.center[1] * scale
            ]);
            main.setUniform("u_maxDepth", cell.maxDepth * scale);
            main.setUniform("u_imageTransform", [
                num(cell.scale, 1.0),
                num(cell.offsetX, 0.0),
                num(cell.offsetY, 0.0)
            ]);
            main.setUniform("u_imageTransformOld", [
                num(cell.scale, 1.0),
                num(cell.offsetX, 0.0),
                num(cell.offsetY, 0.0)
            ]);
            main.setUniform("u_imageRotation", num(cell.rotation, 0.0));
            main.setUniform("u_brightness", num(cell.brightness, 1.0));
            main.setUniform("u_contrast", num(cell.contrast, 1.0));
            main.setUniform("u_vibrance", num(cell.vibrance, 0.0));
            main.setUniform("u_saturation", num(cell.saturation, 1.0));

            for (let i = 0; i < 8; i++) polyData[i] = cell.vertices[i] * scale;
            // Adjacent cells meet at the same mathematical line. A tiny shared
            // overlap prevents downsampled canvases from exposing a white seam
            // where both antialiased edges otherwise have partial coverage.
            growPolygon(polyData, SEAM_OVERLAP_PX, shaderPoly);
            main.setUniform2fv("u_polyVertices", shaderPoly);
            main.setUniformInt("u_polyCount", 4);

            // Rasterise only this cell's silhouette. With every cell sharing the
            // canvas this is what keeps them from each shading the full frame.
            growPolygon(polyData, RASTER_MARGIN_PX + SEAM_OVERLAP_PX, grownPoly);
            const order = [0, 1, 3, 2];
            for (let k = 0; k < 4; k++) {
                const src = order[k] * 2;
                clipStrip[k * 2] = (grownPoly[src] / w) * 2 - 1;
                clipStrip[k * 2 + 1] = 1 - (grownPoly[src + 1] / h) * 2;
            }
            main.setGeometry(clipStrip);

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, w, h);
            gl.bindVertexArray(main.vao);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.bindVertexArray(null);
        }
    }

    onMount(() => {
        if (!container || !canvas) return;

        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);

        intersectionObserver = new IntersectionObserver(
            (entries) => {
                isVisible = entries[0].isIntersecting;
                if (isVisible) wake();
            },
            { rootMargin: "200px" }
        );
        intersectionObserver.observe(container);

        initWebGL();
        handleResize();
        wake();
    });

    onDestroy(() => {
        ticker.remove(tickerId);
        if (animationId) cancelAnimationFrame(animationId);
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        if (gl) {
            for (const entry of images.values()) {
                gl.deleteTexture(entry.tex);
                if (entry.blur) gl.deleteTexture(entry.blur);
            }
        }
        images.clear();
        renderer?.dispose();
        renderer = null;
        gl = null;
    });

    // Redraw whenever the cell descriptions change. They are rebuilt every
    // spring tick while the wave animates, which is exactly when a frame is due.
    $effect(() => {
        const _ = cells;
        const __ = resolvedQuality;
        const ___ = params;
        wake();
    });
</script>

<div class="glass-stack" bind:this={container}>
    <canvas bind:this={canvas} class="glass-stack-canvas"></canvas>
</div>

<style>
    .glass-stack {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .glass-stack-canvas {
        display: block;
        width: 100%;
        height: 100%;
    }
</style>
