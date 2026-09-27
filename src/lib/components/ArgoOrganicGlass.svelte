<script>
    import { onMount, onDestroy } from "svelte";
    import { MultiPassRenderer } from "$lib/webgl/MultiPassRenderer.js";
    import { computeGaussianKernel } from "$lib/webgl/gaussianKernel.js";
    import {
        vertexShader,
        blurVShader,
        blurHShader,
    } from "$lib/webgl/shaders.js";
    import { argoOrganicVoronoiShader } from "$lib/argo/argoShaders.js";

    let {
        imageSrc = "",
        isHovered = false,
        highlightBias = 0.7,
        transitionDelay = 0,
        onReady = () => {},
        onError = () => {},
        initiallyVisible = false,
        loadTimeoutMs = 5000,
        // Organic Voronoi parameters
        allCenters = [],
        cellCount = 6,
        thisCellIndex = 0,
        boundsOffset = [0, 0],
        gap = 18,
        smoothness = 50,
        maxRadius = 175,
        // Refraction & dispersion
        refThickness = 50.0,
        refFactor = 1.35,
        dispersionR = -0.02,
        dispersionG = 0.0,
        dispersionB = 0.02,
        baseDispersion = 2.4,
        hoverDispersion = 0.0,
        blurRadius = 16,
        // Fresnel
        fresnelRange = 30.0,
        fresnelHardness = 0.2,
        fresnelFactor = 0.5,
        // Glare
        glareAngle = 0.0,
        glareFactor = 0.3,
        glareConvergence = 0.5,
        glareRange = 40.0,
        glareHardness = 0.15,
        // Shine & lighting
        shineStrength = 0.28,
        lightingIntensity = 0.42,
        // Tint
        tintColor = [1, 1, 1, 0],
    } = $props();

    let container;
    let canvas;
    /** @type {MultiPassRenderer|null} */
    let renderer = null;
    let gl;
    let loseContextExt = null;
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
    let currentTint = $state([1, 1, 1, 0]);

    let hoverValue = 0;
    let transitionValue = 0;
    let transitionTarget = 0;
    let imageMix = 0;
    let hasOldTexture = false;
    let canvasOpacity = $state(0);
    let isVisible = true;
    let blurWeights = null;
    let lastCanvasW = 0;
    let lastCanvasH = 0;
    let isAnimating = false;
    let destroyed = false;
    let loadTimeoutId = null;
    let activeLoadToken = 0;
    let useFallback = $state(false);
    let fallbackLoaded = $state(false);

    // Pre-allocated float array for uniforms (MAX_CELLS = 16)
    const centersData = new Float32Array(32);

    function initWebGL() {
        if (!canvas) return;

        renderer = new MultiPassRenderer(canvas);
        gl = renderer.context;

        if (!gl) {
            useFallback = true;
            return;
        }

        loseContextExt = gl.getExtension("WEBGL_lose_context");

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        renderer.addPass("vBlur", vertexShader, blurVShader, false);
        renderer.addPass("hBlur", vertexShader, blurHShader, false);
        renderer.addPass(
            "main",
            vertexShader,
            argoOrganicVoronoiShader,
            true,
        );

        texture = gl.createTexture();
        textureOld = gl.createTexture();

        const curBlur = Math.min(blurRadius, 32);
        blurWeights = computeGaussianKernel(curBlur);

        startTime = performance.now();
        isInitialized = true;
    }

    function loadTexture() {
        if (!imageSrc) return;

        if (useFallback || !gl || !texture) {
            activeLoadToken += 1;
            const loadToken = activeLoadToken;

            fallbackLoaded = false;
            canvasOpacity = initiallyVisible ? 1 : 0;

            const fallbackImage = new Image();
            fallbackImage.crossOrigin = "anonymous";
            fallbackImage.onload = () => {
                if (destroyed || loadToken !== activeLoadToken) return;
                fallbackLoaded = true;
                canvasOpacity = 1;
                onReady({ src: imageSrc, loadToken });
            };
            fallbackImage.onerror = () => {
                if (destroyed || loadToken !== activeLoadToken) return;
                onError({ src: imageSrc, reason: "error", loadToken });
            };
            fallbackImage.src = imageSrc;
            return;
        }

        activeLoadToken += 1;
        const loadToken = activeLoadToken;

        if (loadTimeoutId) {
            clearTimeout(loadTimeoutId);
            loadTimeoutId = null;
        }

        canvasOpacity = initiallyVisible ? 1 : 0;

        if (img && img.complete) {
            hasOldTexture = true;
            textureSizeOld = { ...textureSize };
            const temp = textureOld;
            textureOld = texture;
            texture = temp;
            imageMix = 0;
        }

        img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            if (destroyed || loadToken !== activeLoadToken || !gl) return;

            if (loadTimeoutId) {
                clearTimeout(loadTimeoutId);
                loadTimeoutId = null;
            }

            textureSize = {
                width: img.naturalWidth || img.width || 1,
                height: img.naturalHeight || img.height || 1,
            };
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                img,
            );
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

            transitionValue = 0;
            const startAnim = () => {
                if (destroyed || loadToken !== activeLoadToken) return;
                transitionTarget = 1;
                canvasOpacity = 1;
                onReady({ src: imageSrc, loadToken });
                wake();
            };
            if (transitionDelay > 0) {
                setTimeout(startAnim, transitionDelay);
            } else {
                startAnim();
            }
        };
        img.onerror = () => {
            if (destroyed || loadToken !== activeLoadToken) return;

            if (loadTimeoutId) {
                clearTimeout(loadTimeoutId);
                loadTimeoutId = null;
            }

            canvasOpacity = 0;
            onError({ src: imageSrc, reason: "error", loadToken });
        };

        if (loadTimeoutMs > 0) {
            loadTimeoutId = setTimeout(() => {
                if (destroyed || loadToken !== activeLoadToken) return;
                onError({ src: imageSrc, reason: "timeout", loadToken });
            }, loadTimeoutMs);
        }

        img.src = imageSrc;
    }

    function wake() {
        if (!isAnimating && isVisible && isInitialized && gl) {
            isAnimating = true;
            render();
        }
    }

    function render() {
        if (!gl || !isInitialized || !renderer || !isVisible) {
            isAnimating = false;
            return;
        }

        const currentTime = (performance.now() - startTime) / 1000;

        const targetHover = isHovered ? 1.0 : 0.0;
        hoverValue += (targetHover - hoverValue) * 0.12;
        transitionValue += (transitionTarget - transitionValue) * 0.1;
        imageMix += (1.0 - imageMix) * 0.12;

        let maxDeltaTint = 0;
        for (let i = 0; i < 4; i++) {
            const diff = tintColor[i] - currentTint[i];
            currentTint[i] += diff * 0.35;
            maxDeltaTint = Math.max(maxDeltaTint, Math.abs(diff));
        }

        const curBlurRadius = Math.min(blurRadius, 24);
        if (!blurWeights || blurWeights.length !== curBlurRadius + 1) {
            blurWeights = computeGaussianKernel(curBlurRadius);
        }

        const w = canvas.width;
        const h = canvas.height;
        const resolution = [w, h];

        // ──── Pass 1: Vertical blur ────
        const vBlur = renderer.getPass("vBlur");
        gl.useProgram(vBlur.program);
        vBlur.setUniform("u_source", texture, 0);
        vBlur.setUniform("u_resolution", resolution);
        vBlur.setUniformInt("u_blurRadius", curBlurRadius);
        gl.uniform1fv(vBlur.uniforms["u_blurWeights"], blurWeights);
        vBlur.render();

        // ──── Pass 2: Horizontal blur ────
        const hBlur = renderer.getPass("hBlur");
        gl.useProgram(hBlur.program);
        hBlur.setUniform("u_source", vBlur.getOutputTexture(), 0);
        hBlur.setUniform("u_resolution", resolution);
        hBlur.setUniformInt("u_blurRadius", curBlurRadius);
        gl.uniform1fv(hBlur.uniforms["u_blurWeights"], blurWeights);
        hBlur.render();

        // ──── Pass 3: Main compositing ────
        const main = renderer.getPass("main");
        gl.useProgram(main.program);

        main.setUniformInt("u_texture", 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);

        if (hasOldTexture) {
            main.setUniformInt("u_textureOld", 1);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, textureOld);
        }

        const hBlurPass = renderer.getPass("hBlur");
        if (hBlurPass && hBlurPass.getOutputTexture()) {
            main.setUniformInt("u_blurred", 2);
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, hBlurPass.getOutputTexture());
        } else {
            main.setUniformInt("u_blurred", 0);
        }

        main.setUniform("u_imageTransform", [1, 0, 0]);
        main.setUniform("u_imageTransformOld", [1, 0, 0]);
        main.setUniform("u_resolution", resolution);
        main.setUniform("u_time", currentTime);
        main.setUniform("u_hovered", hoverValue);
        main.setUniform("u_highlight", highlightBias);
        main.setUniform("u_transition", transitionValue);
        main.setUniform("u_imageMix", imageMix);
        main.setUniform("u_hasOld", hasOldTexture ? 1.0 : 0.0);

        main.setUniform("u_textureSize", [textureSize.width, textureSize.height]);
        main.setUniform("u_textureSizeOld", [textureSizeOld.width, textureSizeOld.height]);

        // Uniforms for Voronoi
        const count = Math.min(Math.floor(allCenters.length / 2), 16);
        for (let i = 0; i < count * 2; i++) {
            centersData[i] = allCenters[i];
        }
        main.setUniform2fv("u_allCenters", centersData);
        main.setUniformInt("u_cellCount", count);
        main.setUniformInt("u_thisCellIndex", thisCellIndex);
        main.setUniform("u_boundsOffset", boundsOffset);
        main.setUniform("u_gap", gap);
        main.setUniform("u_smoothness", smoothness);
        main.setUniform("u_maxRadius", maxRadius);

        // Snell's refraction
        main.setUniform("u_refThickness", refThickness);
        main.setUniform("u_refFactor", refFactor);

        // Dispersion
        main.setUniform("u_dispersionR", dispersionR);
        main.setUniform("u_dispersionG", dispersionG);
        main.setUniform("u_dispersionB", dispersionB);
        main.setUniform("u_baseDispersion", baseDispersion);
        main.setUniform("u_hoverDispersion", hoverDispersion);

        // Fresnel & Glare
        main.setUniform("u_fresnelRange", fresnelRange);
        main.setUniform("u_fresnelHardness", fresnelHardness);
        main.setUniform("u_fresnelFactor", fresnelFactor);
        main.setUniform("u_glareAngle", glareAngle);
        main.setUniform("u_glareFactor", glareFactor);
        main.setUniform("u_glareConvergence", glareConvergence);
        main.setUniform("u_glareRange", glareRange);
        main.setUniform("u_glareHardness", glareHardness);
        main.setUniform("u_shineStrength", shineStrength);
        main.setUniform("u_lightingIntensity", lightingIntensity);
        main.setUniform("u_tint", currentTint);
        main.setUniform("u_quality", 2.0);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        main.render();

        const deltaHover = Math.abs(hoverValue - targetHover);
        const deltaTransition = Math.abs(transitionValue - transitionTarget);
        const deltaImageMix = Math.abs(imageMix - 1.0);

        if (
            deltaHover < 0.002 &&
            deltaTransition < 0.002 &&
            deltaImageMix < 0.002 &&
            maxDeltaTint < 0.002
        ) {
            hoverValue = targetHover;
            transitionValue = transitionTarget;
            imageMix = 1.0;
            currentTint = [...tintColor];
            isAnimating = false;
        } else {
            animationId = requestAnimationFrame(render);
        }
    }

    function handleResize() {
        if (!container || !canvas) return;
        const rect = container.getBoundingClientRect();
        // Cap DPR to 1.25 for buttery 60fps and light GPU memory
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);

        const pw = Math.round(rect.width * dpr);
        const ph = Math.round(rect.height * dpr);

        if ((pw !== lastCanvasW || ph !== lastCanvasH) && pw > 0 && ph > 0) {
            canvas.width = pw;
            canvas.height = ph;
            canvas.style.width = rect.width + "px";
            canvas.style.height = rect.height + "px";
            lastCanvasW = pw;
            lastCanvasH = ph;

            if (renderer) {
                renderer.resize(pw, ph);
            }
            wake();
        }
    }

    onMount(() => {
        if (container && canvas) {
            currentTint = [...tintColor];
            canvasOpacity = initiallyVisible ? 1 : 0;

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
        }
    });

    onDestroy(() => {
        destroyed = true;

        if (loadTimeoutId) {
            clearTimeout(loadTimeoutId);
            loadTimeoutId = null;
        }

        if (animationId) {
            cancelAnimationFrame(animationId);
        }

        if (loseContextExt) {
            loseContextExt.loseContext();
            loseContextExt = null;
        }

        if (renderer) {
            renderer.dispose();
            renderer = null;
        }

        gl = null;
        if (resizeObserver) resizeObserver.disconnect();
        if (intersectionObserver) intersectionObserver.disconnect();
    });

    let prevHover = false;
    $effect(() => {
        if (isHovered !== prevHover) {
            prevHover = isHovered;
            wake();
        }
    });

    let prevSrc = "";
    $effect(() => {
        if (imageSrc && imageSrc !== prevSrc && isInitialized) {
            prevSrc = imageSrc;
            transitionValue = 0;
            transitionTarget = 0;
            loadTexture();
        }
    });
</script>

<div class="argo-organic-glass-container" bind:this={container}>
    {#if useFallback}
        <img
            src={imageSrc}
            alt=""
            class="argo-organic-glass-fallback"
            class:is-loaded={fallbackLoaded}
            draggable="false"
        />
    {/if}

    <canvas
        bind:this={canvas}
        class="argo-organic-glass-canvas"
        style="opacity: {canvasOpacity};"
    ></canvas>
</div>

<style>
    .argo-organic-glass-container {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        overflow: hidden;
    }

    .argo-organic-glass-canvas {
        display: block;
        overflow: hidden;
        transition: opacity 800ms cubic-bezier(0.1, 0.7, 0.2, 0.95);
        width: 100%;
        height: 100%;
    }

    .argo-organic-glass-fallback {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0;
        transition: opacity 400ms ease;
        pointer-events: none;
    }

    .argo-organic-glass-fallback.is-loaded {
        opacity: 1;
    }
</style>
