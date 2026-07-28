<script>
    import { onMount, onDestroy } from "svelte";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { MultiPassRenderer } from "$lib/webgl/MultiPassRenderer.js";
    import { computeGaussianKernel } from "$lib/webgl/gaussianKernel.js";
    import {
        vertexShader,
        blurVShader,
        blurHShader,
        mainFragmentShaderPetalGlass,
    } from "$lib/webgl/shaders.js";

    // ── Props ──────────────────────────────────────────────────────────────────
    let {
        imageSrc = "",
        isHovered = false,
        petalIndex = 0,
        // Petal polygon in canvas-local pixel coords [x0,y0, x1,y1, ...]
        polygonVertices = [],
        // Centroid in canvas-local pixel coords
        cellCenter = [0, 0],
        // Max inscribed depth for SDF normalization (approx half the petal width)
        maxDepth = 80,
        // Active state (selected petal in navigator)
        isActive = false,
        cornerRadius = 5,
        isCarousel = false,
        forceVisible = false,
    } = $props();

    // ── Glass parameters (tuned for petals) ───────────────────────────────────
    const REF_THICKNESS        = 34;
    const REF_FACTOR           = 1.30;
    const DISPERSION_R         = -0.10;
    const DISPERSION_G         = -0.10;
    const DISPERSION_B         = -0.10;
    const BASE_DISPERSION      = 0.0;
    const HOVER_DISPERSION     = 0.8;
    const BLUR_RADIUS          = 5;   // small — only subtle edge blur
    const FRESNEL_HARDNESS     = 0.70;
    const FRESNEL_FACTOR       = 0.60;
    const GLARE_ANGLE          = -0.79;
    const GLARE_FACTOR         = 1.8;
    const GLARE_CONVERGENCE    = 0.50;
    const GLARE_RANGE          = 80.0;
    const GLARE_HARDNESS       = 0.06;
    const SHINE_STRENGTH       = 0.22;
    const LIGHTING_INTENSITY   = 0.30;

    // Tint: barely visible at rest, warm glow on hover
    let currentTint = [1.0, 0.98, 0.95, 0.04];

    // ── WebGL state ───────────────────────────────────────────────────────────
    let canvas;
    let container;
    /** @type {MultiPassRenderer|null} */
    let renderer = null;
    let gl;
    let texture;
    let textureOld;
    let animationId;
    let startTime;
    let img;
    let textureSize = { width: 1, height: 1 };
    let textureSizeOld = { width: 1, height: 1 };
    let isInitialized = false;
    let resizeObserver;
    let intersectionObserver;

    // Animation state
    let hoverValue = 0;
    let transitionValue = 0;
    let transitionTarget = 0;
    let imageMix = 0;
    let hasOldTexture = false;
    let canvasOpacity = $state(0); // start invisible, fade in on load
    let isVisible = false;
    let blurWeights = null;
    let lastCanvasW = 0;
    let lastCanvasH = 0;
    let isAnimating = false;

    // Current tint alpha (lerped for smooth hover animation)
    let currentTintA = 0.04;

    const resolvedQuality = $derived.by(() => mobilePerformance.recommendedQuality);
    const effectiveBlurRadius = $derived.by(() => {
        if (resolvedQuality === "low") return Math.min(BLUR_RADIUS, 6);
        if (resolvedQuality === "medium") return Math.min(BLUR_RADIUS, 12);
        return BLUR_RADIUS;
    });

    // ── Wake-up triggers ──────────────────────────────────────────────────────
    $effect(() => {
        const _ = { isHovered, polygonVertices, isActive };
        wake();
    });

    $effect(() => {
        if (imageSrc && isInitialized) {
            transitionValue = 0;
            transitionTarget = 0;
            setTimeout(() => loadTexture(), 0);
        }
    });

    // ── WebGL init ────────────────────────────────────────────────────────────
    function initWebGL() {
        if (!canvas) return;
        renderer = new MultiPassRenderer(canvas);
        gl = renderer.context;
        if (!gl) {
            console.warn(`PetalGlass[${petalIndex}]: WebGL2 not supported`);
            return;
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        renderer.addPass("vBlur", vertexShader, blurVShader, false);
        renderer.addPass("hBlur", vertexShader, blurHShader, false);
        renderer.addPass("main", vertexShader, mainFragmentShaderPetalGlass, true);

        texture = gl.createTexture();
        textureOld = gl.createTexture();
        blurWeights = computeGaussianKernel(effectiveBlurRadius);
        startTime = performance.now();
        isInitialized = true;
    }

    function loadTexture() {
        if (!gl || !texture || !imageSrc) return;
        if (img && img.complete) {
            hasOldTexture = true;
            textureSizeOld = { ...textureSize };
            const tmp = textureOld;
            textureOld = texture;
            texture = tmp;
            imageMix = 0;
        }
        img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            textureSize = {
                width: img.naturalWidth || img.width || 1,
                height: img.naturalHeight || img.height || 1,
            };
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            transitionValue = 0;
            transitionTarget = 1;
            canvasOpacity = 1;
            wake();
        };
        img.onerror = () => { canvasOpacity = 1; };
        img.src = imageSrc;
    }

    function wake() {
        if (!isAnimating && (isVisible || forceVisible) && isInitialized) {
            isAnimating = true;
            render();
        }
    }

    function render() {
        if (!gl || !isInitialized || !renderer) {
            isAnimating = false;
            return;
        }

        const t = (performance.now() - startTime) / 1000;
        const targetHover = (isHovered || isActive) ? 1.0 : 0.0;
        hoverValue += (targetHover - hoverValue) * 0.09;
        transitionValue += (transitionTarget - transitionValue) * 0.06;
        imageMix += (1.0 - imageMix) * 0.08;

        // Lerp tint alpha for smooth hover feedback
        const targetTintA = (isHovered || isActive) ? 0.16 : 0.04;
        currentTintA += (targetTintA - currentTintA) * 0.10;
        currentTint[3] = currentTintA;

        if (!isVisible && !forceVisible) { isAnimating = false; return; }

        const curBlurRadius = Math.min(effectiveBlurRadius, 64);
        if (!blurWeights || blurWeights.length !== curBlurRadius + 1) {
            blurWeights = computeGaussianKernel(curBlurRadius);
        }

        const w = canvas.width;
        const h = canvas.height;
        const resolution = [w, h];

        // Prepare polygon data — flat array for 32-vertex shader
        const MAX_VERTS = 32;
        const polyData = new Float32Array(MAX_VERTS * 2);
        const vertCount = Math.min(Math.floor(polygonVertices.length / 2), MAX_VERTS);
        for (let i = 0; i < vertCount * 2; i++) {
            polyData[i] = polygonVertices[i];
        }

        // Pass 1: vertical blur
        const vBlur = renderer.getPass("vBlur");
        gl.useProgram(vBlur.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        vBlur.setUniformInt("u_source", 0);
        vBlur.setUniform("u_resolution", resolution);
        vBlur.setUniformInt("u_blurRadius", curBlurRadius);
        gl.uniform1fv(vBlur.uniforms["u_blurWeights"], blurWeights);
        vBlur.render();

        // Pass 2: horizontal blur
        const hBlur = renderer.getPass("hBlur");
        gl.useProgram(hBlur.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, vBlur.getOutputTexture());
        hBlur.setUniformInt("u_source", 0);
        hBlur.setUniform("u_resolution", resolution);
        hBlur.setUniformInt("u_blurRadius", curBlurRadius);
        gl.uniform1fv(hBlur.uniforms["u_blurWeights"], blurWeights);
        hBlur.render();

        // Pass 3: main glass composite
        const main = renderer.getPass("main");
        gl.useProgram(main.program);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        main.setUniformInt("u_texture", 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, hasOldTexture ? textureOld : texture);
        main.setUniformInt("u_textureOld", 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, hBlur.getOutputTexture());
        main.setUniformInt("u_blurred", 2);

        main.setUniform("u_resolution", resolution);
        main.setUniform("u_time", t);
        main.setUniform("u_hovered", hoverValue);
        main.setUniform("u_highlight", 0.6);
        main.setUniform("u_transition", transitionValue);
        main.setUniform("u_imageMix", imageMix);
        main.setUniform("u_hasOld", hasOldTexture ? 1.0 : 0.0);
        main.setUniform("u_textureSize", [textureSize.width, textureSize.height]);
        main.setUniform("u_textureSizeOld", [textureSizeOld.width, textureSizeOld.height]);

        // Polygon shape — uses passed cornerRadius
        main.setUniform2fv("u_polyVertices", polyData);
        main.setUniformInt("u_polyCount", vertCount);
        main.setUniform("u_cornerRadius", cornerRadius);
        main.setUniform("u_cellCenter", cellCenter);
        main.setUniform("u_maxDepth", maxDepth);
        main.setUniform("u_isCarousel", isCarousel ? 1.0 : 0.0);

        main.setUniform("u_refThickness", REF_THICKNESS);
        main.setUniform("u_refFactor", REF_FACTOR);

        // Dispersion
        main.setUniform("u_dispersionR", DISPERSION_R);
        main.setUniform("u_dispersionG", DISPERSION_G);
        main.setUniform("u_dispersionB", DISPERSION_B);
        main.setUniform("u_baseDispersion", BASE_DISPERSION);
        main.setUniform("u_hoverDispersion", HOVER_DISPERSION);

        // Fresnel (no fresnelRange needed in petal shader)
        main.setUniform("u_fresnelHardness", FRESNEL_HARDNESS);
        main.setUniform("u_fresnelFactor", FRESNEL_FACTOR);

        // Glare
        main.setUniform("u_glareAngle", GLARE_ANGLE);
        main.setUniform("u_glareFactor", GLARE_FACTOR);
        main.setUniform("u_glareConvergence", GLARE_CONVERGENCE);
        main.setUniform("u_glareRange", GLARE_RANGE);
        main.setUniform("u_glareHardness", GLARE_HARDNESS);

        // Shine & lighting
        main.setUniform("u_shineStrength", SHINE_STRENGTH);
        main.setUniform("u_lightingIntensity", LIGHTING_INTENSITY);

        // Tint
        main.setUniform("u_tint", currentTint);

        // Quality
        const qv = resolvedQuality === "high" ? 3.0 : resolvedQuality === "medium" ? 2.0 : 1.0;
        main.setUniform("u_quality", qv);

        // Clear and render to screen
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        main.render();

        // Convergence check — stop loop when everything has settled
        const dHover      = Math.abs(hoverValue - targetHover);
        const dTransition = Math.abs(transitionValue - transitionTarget);
        const dImageMix   = Math.abs(imageMix - 1.0);
        const dTint       = Math.abs(currentTintA - targetTintA);

        if (dHover < 0.002 && dTransition < 0.002 && dImageMix < 0.002 && dTint < 0.002) {
            hoverValue = targetHover;
            transitionValue = transitionTarget;
            imageMix = 1.0;
            isAnimating = false;
        } else {
            animationId = requestAnimationFrame(render);
        }
    }

    function handleResize() {
        if (!container || !canvas) return;
        const dpr = Math.min(window.devicePixelRatio, mobilePerformance.maxDPR);
        // Use offsetWidth/offsetHeight to get local un-transformed size
        // so WebGL resolution doesn't break during CSS 3D rotations
        const cw = container.offsetWidth;
        const ch = container.offsetHeight;
        const pw = Math.round(cw * dpr);
        const ph = Math.round(ch * dpr);
        if ((pw !== lastCanvasW || ph !== lastCanvasH) && pw > 0 && ph > 0) {
            canvas.width = pw;
            canvas.height = ph;
            canvas.style.width = cw + "px";
            canvas.style.height = ch + "px";
            lastCanvasW = pw;
            lastCanvasH = ph;
            if (renderer) renderer.resize(pw, ph);
            wake();
        }
    }

    onMount(() => {
        if (!container || !canvas) return;

        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);

        intersectionObserver = new IntersectionObserver(
            (entries) => {
                const entry = entries[0];
                if (entry.isIntersecting) {
                    isVisible = true;
                    wake();
                } else {
                    isVisible = false;
                    isAnimating = false;
                    if (animationId) cancelAnimationFrame(animationId);
                }
            },
            { threshold: 0 },
        );
        intersectionObserver.observe(container);

        handleResize();
        initWebGL();
        loadTexture();
        wake();
    });

    onDestroy(() => {
        if (animationId) cancelAnimationFrame(animationId);
        if (renderer) { renderer.dispose(); renderer = null; }
        if (resizeObserver) resizeObserver.disconnect();
        if (intersectionObserver) intersectionObserver.disconnect();
    });
</script>

<div class="petal-glass-wrap" bind:this={container} style="--hover: {isHovered || isActive ? 1 : 0}">
    <canvas
        bind:this={canvas}
        class="petal-glass-canvas"
        class:is-hovered={isHovered || isActive}
        style="opacity: {canvasOpacity};"
    ></canvas>
</div>

<style>
    .petal-glass-wrap {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 2;
    }

    .petal-glass-canvas {
        display: block;
        width: 100%;
        height: 100%;
        position: absolute;
        inset: 0;
        pointer-events: none;
        transition: opacity 800ms cubic-bezier(0.1, 0.7, 0.2, 0.95);
    }
    /* No CSS hover filter — all hover effects are in the WebGL shader */
</style>
