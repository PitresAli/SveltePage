<script>
    import { onMount, onDestroy } from "svelte";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { MultiPassRenderer } from "$lib/webgl/MultiPassRenderer.js";
    import { computeGaussianKernel } from "$lib/webgl/gaussianKernel.js";
    import {
        vertexShader,
        blurVShader,
        blurHShader,
        mainFragmentShaderOrganicVoronoi,
    } from "$lib/webgl/shaders.js";

    let {
        imageSrc = "",
        isHovered = false,
        highlightBias = 1,
        transitionDelay = 0,
        onReady = () => {},
        onError = () => {},
        initiallyVisible = false,
        loadTimeoutMs = 5000,
        // Organic Voronoi parameters
        allCenters = [], // Flat array of all cell centers [x1,y1, x2,y2, ...]
        cellCount = 0, // Number of cells
        thisCellIndex = 0, // Index of this cell
        boundsOffset = [0, 0], // Offset of this cell's bounding box
        gap = 20, // Gap between cells
        smoothness = 40, // Smooth-min blending factor
        // Refraction (Snell's law)
        refThickness = 60.0,
        refFactor = 1.4,
        // Chromatic dispersion per-channel offsets
        dispersionR = -0.02,
        dispersionG = 0.0,
        dispersionB = 0.02,
        // Blur dispersion
        baseDispersion = 2.7,
        hoverDispersion = 0.0,
        blurRadius = 20,
        // Fresnel reflection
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
        // Tint (RGBA, A controls opacity)
        tintColor = [1, 1, 1, 0],
        // Performance: 'high' | 'medium' | 'low' | 'auto'
        quality = "auto",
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
    let currentTint = $state([1, 1, 1, 0]); // Smooth transition state

    let hoverValue = 0;
    let transitionValue = 0;
    let transitionTarget = 0;
    let imageMix = 0;
    let hasOldTexture = false;
    let canvasOpacity = $state(0);
    let isVisible = true;
    let blurWeights = null;
    let blurDirty = true;
    let lastCanvasW = 0;
    let lastCanvasH = 0;
    let isAnimating = false;
    let destroyed = false;
    let initTimeoutId = null;
    let loadTimeoutId = null;
    let activeLoadToken = 0;
    let useFallback = $state(false);
    let fallbackLoaded = $state(false);

    // Resolve quality level
    const resolvedQuality = $derived.by(() => {
        if (quality === "auto") return mobilePerformance.recommendedQuality;
        return quality;
    });

    // Blur radius scales with quality
    const effectiveBlurRadius = $derived.by(() => {
        if (resolvedQuality === "low") return Math.min(blurRadius, 8);
        if (resolvedQuality === "medium") return Math.min(blurRadius, 16);
        return blurRadius;
    });

    // Use value-based signatures so equivalent array props don't wake all cells.
    const allCentersSig = $derived(allCenters.join(","));
    const boundsOffsetSig = $derived(
        `${boundsOffset?.[0] ?? 0}:${boundsOffset?.[1] ?? 0}`,
    );
    const tintSig = $derived(
        `${tintColor?.[0] ?? 0}:${tintColor?.[1] ?? 0}:${tintColor?.[2] ?? 0}:${tintColor?.[3] ?? 0}`,
    );

    // Track all visual parameters to wake up the renderer
    const renderingDeps = $derived({
        isHovered, // Wake on hover change
        refThickness,
        refFactor,
        dispersionR,
        dispersionG,
        dispersionB,
        baseDispersion,
        hoverDispersion,
        effectiveBlurRadius,
        fresnelRange,
        fresnelHardness,
        fresnelFactor,
        glareAngle,
        glareFactor,
        glareConvergence,
        glareRange,
        glareHardness,
        shineStrength,
        lightingIntensity,
        tintSig,
        resolvedQuality,
        highlightBias,
        allCentersSig,
        cellCount,
        thisCellIndex,
        boundsOffsetSig,
        gap,
        smoothness,
    });

    // Wake up when ANY visual parameter changes
    $effect(() => {
        const _ = renderingDeps;
        wake();
    });

    function initWebGL() {
        if (!canvas) return;

        renderer = new MultiPassRenderer(canvas);
        gl = renderer.context;

        if (!gl) {
            useFallback = true;
            return;
        }

        loseContextExt = gl.getExtension("WEBGL_lose_context");

        // Enable alpha blending
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        // Add render passes: vBlur → hBlur → main (to screen)
        renderer.addPass("vBlur", vertexShader, blurVShader, false);
        renderer.addPass("hBlur", vertexShader, blurHShader, false);
        renderer.addPass(
            "main",
            vertexShader,
            mainFragmentShaderOrganicVoronoi,
            true,
        );

        // Create image textures
        texture = gl.createTexture();
        textureOld = gl.createTexture();

        // Pre-compute blur kernel
        blurWeights = computeGaussianKernel(effectiveBlurRadius);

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

        // Swap textures for crossfade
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
            gl.texParameteri(
                gl.TEXTURE_2D,
                gl.TEXTURE_WRAP_S,
                gl.CLAMP_TO_EDGE,
            );
            gl.texParameteri(
                gl.TEXTURE_2D,
                gl.TEXTURE_WRAP_T,
                gl.CLAMP_TO_EDGE,
            );

            blurDirty = true;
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
        // Skip waking hidden, non-transitioning, non-hovered cells.
        if (canvasOpacity === 0 && transitionTarget === 0 && !isHovered) {
            return;
        }

        if (!isAnimating && isVisible && isInitialized) {
            isAnimating = true;
            render();
        }
    }

    function handleMouseMove(e) {
        wake();
    }

    function render() {
        if (!gl || !isInitialized || !renderer) {
            isAnimating = false;
            return;
        }

        const currentTime = (performance.now() - startTime) / 1000;

        // Smooth hover transition
        const targetHover = isHovered ? 1.0 : 0.0;
        hoverValue += (targetHover - hoverValue) * 0.08; // Approx 500ms transition

        // Smooth transition in
        transitionValue += (transitionTarget - transitionValue) * 0.06;

        // Smooth image crossfade
        imageMix += (1.0 - imageMix) * 0.08;

        // Smooth tint transition (approx 100ms duration at 60fps -> factor ~0.3)
        let maxDeltaTint = 0;
        for (let i = 0; i < 4; i++) {
            const diff = tintColor[i] - currentTint[i];
            currentTint[i] += diff * 0.3;
            maxDeltaTint = Math.max(maxDeltaTint, Math.abs(diff));
        }

        if (!isVisible) {
            isAnimating = false;
            return;
        }

        // Recompute blur weights if radius changed
        const curBlurRadius = Math.min(effectiveBlurRadius, 64);
        if (!blurWeights || blurWeights.length !== curBlurRadius + 1) {
            blurWeights = computeGaussianKernel(curBlurRadius);
            blurDirty = true;
        }

        const w = canvas.width;
        const h = canvas.height;
        const resolution = [w, h];

        // ──── Pass 1: Vertical blur ────
        const vBlur = renderer.getPass("vBlur");
        const hBlur = renderer.getPass("hBlur");
        if (blurDirty) {
            gl.useProgram(vBlur.program);
            vBlur.setUniform("u_source", texture, 0);
            vBlur.setUniform("u_resolution", resolution);
            vBlur.setUniformInt("u_blurRadius", curBlurRadius);
            gl.uniform1fv(vBlur.uniforms["u_blurWeights"], blurWeights);
            vBlur.render();

        // ──── Pass 2: Horizontal blur ────
            gl.useProgram(hBlur.program);
            hBlur.setUniform("u_source", vBlur.getOutputTexture(), 0);
            hBlur.setUniform("u_resolution", resolution);
            hBlur.setUniformInt("u_blurRadius", curBlurRadius);
            gl.uniform1fv(hBlur.uniforms["u_blurWeights"], blurWeights);
            hBlur.render();
            blurDirty = false;
        }

        // ──── Pass 3: Main compositing ────
        const main = renderer.getPass("main");
        gl.useProgram(main.program);

        // Textures
        main.setUniformInt("u_texture", 0); // Explicit int for sampler
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);

        if (hasOldTexture) {
            main.setUniformInt("u_textureOld", 1);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, textureOld);
        }

        if (hBlur.getOutputTexture()) {
            main.setUniformInt("u_blurred", 2);
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, hBlur.getOutputTexture());
        }

        // Resolution & time
        main.setUniform("u_resolution", resolution);
        main.setUniform("u_time", currentTime);

        // Hover & transition
        main.setUniform("u_hovered", hoverValue);
        main.setUniform("u_highlight", highlightBias);
        main.setUniform("u_transition", transitionValue);
        main.setUniform("u_imageMix", imageMix);
        main.setUniform("u_hasOld", hasOldTexture ? 1.0 : 0.0);

        // Texture sizes
        main.setUniform("u_textureSize", [
            textureSize.width,
            textureSize.height,
        ]);
        main.setUniform("u_textureSizeOld", [
            textureSizeOld.width,
            textureSizeOld.height,
        ]);
        // The shader always applies an image transform. WebGL initializes
        // unset uniforms to zero, which made applyTransform divide by zero
        // and clamp every quadrant to a texture edge. OrganicGlass currently
        // has no per-cell transform controls, so use the identity transform.
        const identityImageTransform = [1.0, 0.0, 0.0];
        main.setUniform("u_imageTransform", identityImageTransform);
        main.setUniform("u_imageTransformOld", identityImageTransform);

        // Snell's law refraction
        main.setUniform("u_refThickness", refThickness);
        main.setUniform("u_refFactor", refFactor);

        // Chromatic dispersion
        main.setUniform("u_dispersionR", dispersionR);
        main.setUniform("u_dispersionG", dispersionG);
        main.setUniform("u_dispersionB", dispersionB);

        // Blur dispersion
        main.setUniform("u_baseDispersion", baseDispersion);
        main.setUniform("u_hoverDispersion", hoverDispersion);

        // Fresnel
        main.setUniform("u_fresnelRange", fresnelRange);
        main.setUniform("u_fresnelHardness", fresnelHardness);
        main.setUniform("u_fresnelFactor", fresnelFactor);

        // Glare
        main.setUniform("u_glareAngle", glareAngle);
        main.setUniform("u_glareFactor", glareFactor);
        main.setUniform("u_glareConvergence", glareConvergence);
        main.setUniform("u_glareRange", glareRange);
        main.setUniform("u_glareHardness", glareHardness);

        // Shine & lighting
        main.setUniform("u_shineStrength", shineStrength);
        main.setUniform("u_lightingIntensity", lightingIntensity);

        // Tint
        main.setUniform("u_tint", currentTint);

        // Quality
        const qualityValue =
            resolvedQuality === "high"
                ? 3.0
                : resolvedQuality === "medium"
                  ? 2.0
                  : resolvedQuality === "low"
                    ? 1.0
                    : 0.0;
        main.setUniform("u_quality", qualityValue);

        // Voronoi uniforms (vec2 array needs setUniform2fv)
        main.setUniform2fv("u_allCenters", allCenters);
        main.setUniformInt("u_cellCount", cellCount);
        main.setUniformInt("u_thisCellIndex", thisCellIndex);
        main.setUniform("u_boundsOffset", boundsOffset);
        main.setUniform("u_gap", gap);
        main.setUniform("u_smoothness", smoothness);

        // Bind textures and use setUniformInt for samplers
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        main.setUniformInt("u_texture", 0);

        if (hasOldTexture) {
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, textureOld);
            main.setUniformInt("u_textureOld", 1);
        }

        // Use blurred texture from pass (fix undefined access)
        const hBlurPass = renderer.getPass("hBlur");
        if (hBlurPass && hBlurPass.getOutputTexture()) {
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, hBlurPass.getOutputTexture());
            main.setUniformInt("u_blurred", 2);
        } else {
            // Fallback if pass not ready
            main.setUniformInt("u_blurred", 0);
        }

        // Clear screen framebuffer
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        main.render();

        // Convergence check
        const deltaHover = Math.abs(hoverValue - targetHover);
        const deltaTransition = Math.abs(transitionValue - transitionTarget);
        const deltaImageMix = Math.abs(imageMix - 1.0);

        if (
            deltaHover < 0.001 &&
            deltaTransition < 0.001 &&
            deltaImageMix < 0.001 &&
            maxDeltaTint < 0.001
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
        const dpr = Math.min(window.devicePixelRatio, mobilePerformance.maxDPR);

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
                blurDirty = true;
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

            // Compiling three programs in every gallery cell at once causes a
            // severe main-thread/GPU spike. The gallery already supplies a
            // staggered delay, so use it for initialisation as well as the
            // entrance animation. Final rendering is unchanged.
            initTimeoutId = setTimeout(() => {
                initTimeoutId = null;
                if (destroyed) return;
                initWebGL();
                loadTexture();
            }, transitionDelay);
        }
    });

    onDestroy(() => {
        destroyed = true;

        if (loadTimeoutId) {
            clearTimeout(loadTimeoutId);
            loadTimeoutId = null;
        }

        if (initTimeoutId) {
            clearTimeout(initTimeoutId);
            initTimeoutId = null;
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
        if (resizeObserver) {
            resizeObserver.disconnect();
        }
        if (intersectionObserver) {
            intersectionObserver.disconnect();
        }
    });

    // Wake up if image source changes
    $effect(() => {
        if (imageSrc && isInitialized) {
            transitionValue = 0;
            transitionTarget = 0;
            setTimeout(() => {
                loadTexture();
            }, transitionDelay);
        }
    });

    // Wake up if hovered
    $effect(() => {
        const _ = isHovered;
        wake();
    });

</script>

<div class="organic-glass-container" bind:this={container}>
    {#if useFallback}
        <img
            src={imageSrc}
            alt=""
            class="organic-glass-fallback"
            class:is-loaded={fallbackLoaded}
            draggable="false"
        />
    {/if}

    <canvas
        bind:this={canvas}
        class="organic-glass-canvas"
        onmousemove={handleMouseMove}
        style="opacity: {canvasOpacity};"
    ></canvas>
</div>

<style>
    .organic-glass-container {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        overflow: hidden;
        contain: layout paint size;
    }

    .organic-glass-canvas {
        display: block;
        overflow: hidden;
        transition: opacity 1200ms cubic-bezier(0.1, 0.7, 0.2, 0.95);
        width: 100%;
        height: 100%;
    }

    .organic-glass-fallback {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0;
        transition: opacity 520ms cubic-bezier(0.22, 0.61, 0.36, 1);
        pointer-events: none;
    }

    .organic-glass-fallback.is-loaded {
        opacity: 1;
    }
</style>
