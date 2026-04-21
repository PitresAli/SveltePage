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
        polygonVertices = [],   // flat [x0,y0,…] in canvas-local pixel coords
        cellCenter = [0, 0],    // centroid in canvas pixels
        maxDepth = 80,          // half the petal's inscribed depth (pixels)
        isActive = false,
        boundsMin = [0, 0],     // axis-aligned bbox of polygon [minX, minY]
        boundsMax = [1, 1],     // axis-aligned bbox of polygon [maxX, maxY]
    } = $props();

    // ── Glass parameters ───────────────────────────────────────────────────────
    // Only effects the user wants: Snell refraction, chromatic dispersion,
    // blur mix at edge, Fresnel, glare, hover highlight (interior only), transition.
    const CORNER_RADIUS_REST  = 4;   // subtle physical rounding at petal tips
    const CORNER_RADIUS_HOVER = 18;  // softer glass "liquid radius" on hover
    const REF_THICKNESS       = 38;  // px band at edge where Snell bending applies
    const REF_FACTOR          = 1.32; // IOR — higher = more bending
    const DISPERSION_R        = -0.10;
    const DISPERSION_G        = -0.06;
    const DISPERSION_B        = -0.02; // blue bends less → warm rainbow at edge
    const BASE_DISPERSION     = 0.0;   // no blur at rest
    const HOVER_DISPERSION    = 1.0;   // mild blur mix on hover
    // Blur radius: just 2px — only needed so the edge refraction has a soft sample
    const BLUR_RADIUS         = 2;
    const FRESNEL_HARDNESS    = 0.70;
    const FRESNEL_FACTOR      = 0.50;
    const GLARE_ANGLE         = -0.79;
    const GLARE_FACTOR        = 1.8;
    const GLARE_CONVERGENCE   = 0.55;
    const GLARE_RANGE         = 80.0;
    const GLARE_HARDNESS      = 0.06;
    const SHINE_STRENGTH      = 0.22;  // interior edge shine only — no exterior glow
    const LIGHTING_INTENSITY  = 0.20;

    // Tint: subtle warm white glass tint — brightens on hover (interior shine only)
    let currentTint    = [1.0, 0.98, 0.95, 0.04];
    let currentCR      = CORNER_RADIUS_REST;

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
    let textureSize    = { width: 1, height: 1 };
    let textureSizeOld = { width: 1, height: 1 };
    let isInitialized  = false;
    let resizeObserver;
    let intersectionObserver;

    let hoverValue      = 0;
    let transitionValue = 0;
    let transitionTarget = 0;
    let imageMix        = 0;
    let hasOldTexture   = false;
    let canvasOpacity   = $state(0);
    let isVisible       = false;
    let blurWeights     = null;
    let lastCanvasW     = 0;
    let lastCanvasH     = 0;
    let isAnimating     = false;

    const resolvedQuality = $derived.by(() => mobilePerformance.recommendedQuality);
    const effectiveBlurRadius = $derived.by(() => BLUR_RADIUS); // always 2

    // Re-render when props change
    $effect(() => {
        const _ = { isHovered, polygonVertices, isActive, boundsMin, boundsMax };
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
            console.warn(`PetalGlass[${petalIndex}]: WebGL2 not available`);
            return;
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        renderer.addPass("vBlur", vertexShader, blurVShader, false);
        renderer.addPass("hBlur", vertexShader, blurHShader, false);
        renderer.addPass("main",  vertexShader, mainFragmentShaderPetalGlass, true);

        texture    = gl.createTexture();
        textureOld = gl.createTexture();
        blurWeights = computeGaussianKernel(BLUR_RADIUS);
        startTime = performance.now();
        isInitialized = true;
    }

    function loadTexture() {
        if (!gl || !texture || !imageSrc) return;
        if (img && img.complete) {
            hasOldTexture   = true;
            textureSizeOld  = { ...textureSize };
            const tmp = textureOld;
            textureOld = texture;
            texture    = tmp;
            imageMix   = 0;
        }
        img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            textureSize = {
                width:  img.naturalWidth  || img.width  || 1,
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
            transitionValue  = 0;
            transitionTarget = 1;
            canvasOpacity    = 1;
            wake();
        };
        img.onerror = () => { canvasOpacity = 1; };
        img.src = imageSrc;
    }

    function wake() {
        if (!isAnimating && isVisible && isInitialized) {
            isAnimating = true;
            render();
        }
    }

    function render() {
        if (!gl || !isInitialized || !renderer) { isAnimating = false; return; }

        const t = (performance.now() - startTime) / 1000;
        const targetHover = (isHovered || isActive) ? 1.0 : 0.0;
        hoverValue      += (targetHover     - hoverValue)      * 0.09;
        transitionValue += (transitionTarget - transitionValue) * 0.06;
        imageMix        += (1.0 - imageMix)                    * 0.08;

        const targetCR    = (isHovered || isActive) ? CORNER_RADIUS_HOVER : CORNER_RADIUS_REST;
        currentCR        += (targetCR    - currentCR)    * 0.12;

        const targetTintA = (isHovered || isActive) ? 0.12 : 0.04;
        currentTint[3]   += (targetTintA - currentTint[3]) * 0.12;

        if (!isVisible) { isAnimating = false; return; }

        const w = canvas.width;
        const h = canvas.height;
        const resolution = [w, h];

        // Polygon uniform — flat Float32Array for 32-vertex shader
        const MAX_VERTS = 32;
        const polyData  = new Float32Array(MAX_VERTS * 2);
        const vertCount = Math.min(Math.floor(polygonVertices.length / 2), MAX_VERTS);
        for (let i = 0; i < vertCount * 2; i++) polyData[i] = polygonVertices[i];

        // ── Pass 1: V blur ──
        const vB = renderer.getPass("vBlur");
        gl.useProgram(vB.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        vB.setUniformInt("u_source",    0);
        vB.setUniform("u_resolution",   resolution);
        vB.setUniformInt("u_blurRadius", BLUR_RADIUS);
        gl.uniform1fv(vB.uniforms["u_blurWeights"], blurWeights);
        vB.render();

        // ── Pass 2: H blur ──
        const hB = renderer.getPass("hBlur");
        gl.useProgram(hB.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, vB.getOutputTexture());
        hB.setUniformInt("u_source",    0);
        hB.setUniform("u_resolution",   resolution);
        hB.setUniformInt("u_blurRadius", BLUR_RADIUS);
        gl.uniform1fv(hB.uniforms["u_blurWeights"], blurWeights);
        hB.render();

        // ── Pass 3: main glass ──
        const main = renderer.getPass("main");
        gl.useProgram(main.program);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        main.setUniformInt("u_texture", 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, hasOldTexture ? textureOld : texture);
        main.setUniformInt("u_textureOld", 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, hB.getOutputTexture());
        main.setUniformInt("u_blurred", 2);

        main.setUniform("u_resolution",      resolution);
        main.setUniform("u_time",            t);
        main.setUniform("u_hovered",         hoverValue);
        main.setUniform("u_highlight",       0.65);
        main.setUniform("u_transition",      transitionValue);
        main.setUniform("u_imageMix",        imageMix);
        main.setUniform("u_hasOld",          hasOldTexture ? 1.0 : 0.0);
        main.setUniform("u_textureSize",     [textureSize.width,    textureSize.height]);
        main.setUniform("u_textureSizeOld",  [textureSizeOld.width, textureSizeOld.height]);

        // Shape
        main.setUniform2fv("u_polyVertices", polyData);
        main.setUniformInt("u_polyCount",    vertCount);
        main.setUniform("u_cornerRadius",    currentCR);
        main.setUniform("u_cellCenter",      cellCenter);
        main.setUniform("u_maxDepth",        maxDepth);

        // Petal bounding box (for image UV mapping)
        main.setUniform("u_boundsMin",  boundsMin);
        main.setUniform("u_boundsMax",  boundsMax);

        // Refraction
        main.setUniform("u_refThickness",  REF_THICKNESS);
        main.setUniform("u_refFactor",     REF_FACTOR);

        // Dispersion
        main.setUniform("u_dispersionR",    DISPERSION_R);
        main.setUniform("u_dispersionG",    DISPERSION_G);
        main.setUniform("u_dispersionB",    DISPERSION_B);
        main.setUniform("u_baseDispersion", BASE_DISPERSION);
        main.setUniform("u_hoverDispersion",HOVER_DISPERSION);

        // Fresnel
        main.setUniform("u_fresnelHardness", FRESNEL_HARDNESS);
        main.setUniform("u_fresnelFactor",   FRESNEL_FACTOR);

        // Glare
        main.setUniform("u_glareAngle",      GLARE_ANGLE);
        main.setUniform("u_glareFactor",     GLARE_FACTOR);
        main.setUniform("u_glareConvergence",GLARE_CONVERGENCE);
        main.setUniform("u_glareRange",      GLARE_RANGE);
        main.setUniform("u_glareHardness",   GLARE_HARDNESS);

        // Shine & lighting
        main.setUniform("u_shineStrength",    SHINE_STRENGTH);
        main.setUniform("u_lightingIntensity",LIGHTING_INTENSITY);

        // Tint
        main.setUniform("u_tint", currentTint);

        const qv = resolvedQuality === "high" ? 3.0 : resolvedQuality === "medium" ? 2.0 : 1.0;
        main.setUniform("u_quality", qv);

        // Screen-write
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        main.render();

        // Convergence check
        const settled =
            Math.abs(hoverValue - targetHover)            < 0.002 &&
            Math.abs(transitionValue - transitionTarget)  < 0.002 &&
            Math.abs(imageMix - 1.0)                      < 0.002 &&
            Math.abs(currentCR - targetCR)                < 0.25  &&
            Math.abs(currentTint[3] - targetTintA)        < 0.002;

        if (settled) {
            hoverValue = targetHover; transitionValue = transitionTarget; imageMix = 1.0;
            isAnimating = false;
        } else {
            animationId = requestAnimationFrame(render);
        }
    }

    function handleResize() {
        if (!container || !canvas) return;
        const rect = container.getBoundingClientRect();
        const dpr  = Math.min(window.devicePixelRatio, mobilePerformance.maxDPR ?? 2);
        const pw   = Math.round(rect.width  * dpr);
        const ph   = Math.round(rect.height * dpr);
        if ((pw !== lastCanvasW || ph !== lastCanvasH) && pw > 0 && ph > 0) {
            canvas.width  = pw;
            canvas.height = ph;
            canvas.style.width  = rect.width  + "px";
            canvas.style.height = rect.height + "px";
            lastCanvasW = pw; lastCanvasH = ph;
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
                const e = entries[0];
                if (e.isIntersecting) { isVisible = true;  wake(); }
                else {
                    isVisible = false; isAnimating = false;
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

<div class="petal-glass-wrap" bind:this={container}>
    <canvas
        bind:this={canvas}
        class="petal-glass-canvas"
        style="opacity: {canvasOpacity};"
    ></canvas>
</div>

<style>
    .petal-glass-wrap {
        position: absolute;
        inset: 0;
        pointer-events: none;
        /* Below the SVG hit-test layer (z:3) but above the pie-wrap (z:0) */
        z-index: 2;
    }

    .petal-glass-canvas {
        display: block;
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        /* Only fade-in transition — no brightness/scale on hover (shader handles it) */
        transition: opacity 600ms cubic-bezier(0.1, 0.7, 0.2, 0.95);
    }
</style>
