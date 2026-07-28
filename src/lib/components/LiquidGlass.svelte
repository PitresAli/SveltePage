<script>
    import { onMount, onDestroy } from "svelte";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { MultiPassRenderer } from "$lib/webgl/MultiPassRenderer.js";
    import { computeGaussianKernel } from "$lib/webgl/gaussianKernel.js";
    import { vertexShader, blurVShader, blurHShader, mainFragmentShader, mainFragmentShaderPolygon } from "$lib/webgl/shaders.js";

    let {
        imageSrc = "",
        isHovered = false,
        highlightBias = 1,
        transitionDelay = 0,
        // Shape mode: 'circle' (default) or 'polygon' (Voronoi cells)
        shapeMode = 'circle',
        // Polygon mode props
        polygonVertices = [],   // flat [x1,y1, x2,y2, ...] in pixel space relative to canvas
        cornerRadius = 15,      // rounding radius in pixels
        cellCenter = [0, 0],    // centroid in pixel space
        maxDepth = 100,         // max inscribed distance for normalization
        // Glass shape control
        maskRadius = 0.5,
        maskRadiusPxOffset = 0,
        logicalWidth = 1600, // The baseline width the polygon vertices were calculated against
        // Legacy props (still accepted for backward compat, mapped internally)
        innerRadius = 0.15,
        outerRadius = null,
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
        // Legacy IOR props (accepted but mapped to dispersion offsets)
        refractionIOR_R = null,
        refractionIOR_G = null,
        refractionIOR_B = null,
        // Legacy strength props (mapped to refThickness/refFactor)
        baseStrength = null,
        hoverBoost = null,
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
        // Shine & lighting (kept for compatibility)
        shineStrength = 0.28,
        lightingIntensity = 0.42,
        // Tint (RGBA, A controls opacity)
        tintColor = [1, 1, 1, 0],
        // Image transform: [scale, offsetX, offsetY] — 1=100%, 0=no offset
        imageTransform = [1.0, 0.0, 0.0],
        // Performance: 'high' | 'medium' | 'low' | 'auto'
        quality = 'auto',
    } = $props();

    // Map legacy IOR props to dispersion offsets if provided
    const effectiveDispR = $derived(dispersionR);
    const effectiveDispG = $derived(dispersionG);
    const effectiveDispB = $derived(dispersionB);

    // Map legacy baseStrength/hoverBoost to refThickness if provided
    const effectiveRefThickness = $derived(refThickness);
    const effectiveRefFactor = $derived(refFactor);

    let container;
    let canvas;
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
    let hoverValue = 0;
    let transitionValue = 0;
    let transitionTarget = 0;
    let imageMix = 0; // 0 = old, 1 = new
    let hasOldTexture = false;
    let canvasOpacity = $state(1);
    let isVisible = true;
    let blurWeights = null;
    let lastCanvasSize = 0;
    let lastCanvasW = 0;
    let lastCanvasH = 0;
    let isAnimating = false;
    // Backing-store downscale applied by the pixel budget (1 = none). Several
    // uniforms are expressed in canvas pixels, so they must be scaled by this
    // to keep the effect looking identical at a lower render resolution.
    let renderScale = 1;

    // Pre-allocate WebGL mask buffer to prevent heavy memory GC thrashing.
    // Must stay in sync with MAX_POLY_VERTS in mainFragmentShaderPolygon.
    // All callers use 4 vertices; 8 leaves headroom without reserving 200
    // uniform vectors that weak drivers may spill.
    const MAX_VERTS = 8;
    const polyData = new Float32Array(MAX_VERTS * 2);

    // Resolve quality level using centralized performance detection
    const resolvedQuality = $derived.by(() => {
        if (quality === 'auto') return mobilePerformance.recommendedQuality;
        return quality;
    });

    // Blur radius scales with quality
    const effectiveBlurRadius = $derived.by(() => {
        if (resolvedQuality === 'low') return Math.min(blurRadius, 8);
        if (resolvedQuality === 'medium') return Math.min(blurRadius, 16);
        return blurRadius;
    });

    // Track all visual parameters to wake up the renderer
    const renderingDeps = $derived({
        maskRadius, maskRadiusPxOffset,
        effectiveRefThickness, effectiveRefFactor,
        effectiveDispR, effectiveDispG, effectiveDispB,
        baseDispersion, hoverDispersion, effectiveBlurRadius,
        fresnelRange, fresnelHardness, fresnelFactor,
        glareAngle, glareFactor, glareConvergence, glareRange, glareHardness,
        shineStrength, lightingIntensity, tintColor, resolvedQuality, highlightBias,
        // Polygon mode deps
        shapeMode, polygonVertices, cornerRadius, cellCenter, maxDepth,
        // Image transform dep
        imageTransform
    });

    function initWebGL() {
        if (!canvas) return;

        renderer = new MultiPassRenderer(canvas);
        gl = renderer.context;

        if (!gl) {
            console.error("WebGL2 not supported");
            return;
        }

        // Enable alpha blending
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        // Add render passes: vBlur → hBlur → main (to screen)
        renderer.addPass('vBlur', vertexShader, blurVShader, false);
        renderer.addPass('hBlur', vertexShader, blurHShader, false);
        // Choose shader based on shape mode
        const fragShader = (shapeMode === 'polygon' || shapeMode === 'rectangle') ? mainFragmentShaderPolygon : mainFragmentShader;
        renderer.addPass('main', vertexShader, fragShader, true);

        // Create image textures
        texture = gl.createTexture();
        textureOld = gl.createTexture();

        // Pre-compute blur kernel
        blurWeights = computeGaussianKernel(effectiveBlurRadius);

        startTime = performance.now();
        isInitialized = true;
    }

    function loadTexture() {
        if (!gl || !texture || !imageSrc) return;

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
        img.src = imageSrc;
    }

    function wake() {
        // Only start if not already running, visible, and initialized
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
            // Stop loop if things are broken/not ready
            isAnimating = false;
            return;
        }

        const currentTime = (performance.now() - startTime) / 1000;

        // Smooth hover transition (lerp toward target)
        const targetHover = isHovered ? 1.0 : 0.0;
        hoverValue += (targetHover - hoverValue) * 0.05;

        // Smooth transition in for glass morphing
        transitionValue += (transitionTarget - transitionValue) * 0.06;

        // Smooth image crossfade
        imageMix += (1.0 - imageMix) * 0.08;

        // Recompute blur weights if radius changed (clamp to shader max).
        // Radius is in canvas pixels, so it tracks the backing-store downscale.
        const curBlurRadius = Math.max(
            1,
            Math.round(Math.min(effectiveBlurRadius, 64) * renderScale)
        );
        if (!blurWeights || blurWeights.length !== curBlurRadius + 1) {
            blurWeights = computeGaussianKernel(curBlurRadius);
        }

        const w = canvas.width;
        const h = canvas.height;
        const minDim = Math.min(w, h) || 1;
        const maskOffset = maskRadiusPxOffset / minDim;
        const effectiveMaskRadius = Math.min(0.5, maskRadius + maskOffset);
        const qualityValue = resolvedQuality === 'high' ? 3.0 : resolvedQuality === 'medium' ? 2.0 : resolvedQuality === 'low' ? 1.0 : 0.0;
        const resolution = [w, h];

        let blurredTex = texture;
        
        if (resolvedQuality !== 'low') {
            // ──── Pass 1: Vertical blur ────
            const vBlur = renderer.getPass('vBlur');
            gl.useProgram(vBlur.program);
            vBlur.setUniform('u_source', texture, 0);
            vBlur.setUniform('u_resolution', resolution);
            vBlur.setUniformInt('u_blurRadius', curBlurRadius);
            gl.uniform1fv(vBlur.uniforms['u_blurWeights'], blurWeights);
            vBlur.render();

            // ──── Pass 2: Horizontal blur ────
            const hBlur = renderer.getPass('hBlur');
            gl.useProgram(hBlur.program);
            hBlur.setUniform('u_source', vBlur.getOutputTexture(), 0);
            hBlur.setUniform('u_resolution', resolution);
            hBlur.setUniformInt('u_blurRadius', curBlurRadius);
            gl.uniform1fv(hBlur.uniforms['u_blurWeights'], blurWeights);
            hBlur.render();
            
            blurredTex = hBlur.getOutputTexture();
        }

        // ──── Pass 3: Main compositing ────
        const main = renderer.getPass('main');
        gl.useProgram(main.program);

        // Textures
        let texUnit = 0;
        main.setUniform('u_texture', texture, texUnit++);
        main.setUniform('u_textureOld', textureOld, texUnit++);
        main.setUniform('u_blurred', blurredTex, texUnit++);

        // Resolution & time
        main.setUniform('u_resolution', resolution);
        main.setUniform('u_time', currentTime);

        // Hover & transition
        main.setUniform('u_hovered', hoverValue);
        main.setUniform('u_highlight', highlightBias);
        main.setUniform('u_transition', transitionValue);
        main.setUniform('u_imageMix', imageMix);
        main.setUniform('u_hasOld', hasOldTexture ? 1.0 : 0.0);

        // Texture sizes
        main.setUniform('u_textureSize', [textureSize.width, textureSize.height]);
        main.setUniform('u_textureSizeOld', [textureSizeOld.width, textureSizeOld.height]);

        // Glass shape
        if (shapeMode === 'polygon') {
            // Calculate the uniform scale factor from logical coordinates to physical canvas pixels
            const scale = canvas.width / logicalWidth;
            
            // Polygon mode: set polygon uniforms
            const vertCount = Math.min(polygonVertices.length / 2, MAX_VERTS);
            for (let i = 0; i < vertCount * 2; i += 2) {
                // We use scale (which already includes dpr via canvas.width)
                polyData[i] = polygonVertices[i] * scale;
                polyData[i+1] = polygonVertices[i+1] * scale;
            }
            main.setUniform2fv('u_polyVertices', polyData);
            main.setUniformInt('u_polyCount', vertCount);
            main.setUniform('u_cornerRadius', cornerRadius * scale);
            main.setUniform('u_cellCenter', [cellCenter[0] * scale, cellCenter[1] * scale]);
            main.setUniform('u_maxDepth', maxDepth * scale);
        } else if (shapeMode === 'rectangle') {
            // Rectangle mode: automatically construct standard rectangle vertices
            const w = canvas.width;
            const h = canvas.height;
            const polyVertices = [0, 0, w, 0, w, h, 0, h];
            const centerPt = [w / 2, h / 2];
            const maxD = Math.min(w, h) / 2;

            // Reuse the pre-allocated buffer — this runs every frame
            for (let i = 0; i < 8; i++) {
                polyData[i] = polyVertices[i];
            }
            
            // Adjust corner radius relative to DPR scaling
            const dpr = Math.min(window.devicePixelRatio, mobilePerformance.maxDPR);
            const scaledRadius = cornerRadius * dpr;

            main.setUniform2fv('u_polyVertices', polyData);
            main.setUniformInt('u_polyCount', 4);
            main.setUniform('u_cornerRadius', scaledRadius);
            main.setUniform('u_cellCenter', centerPt);
            main.setUniform('u_maxDepth', maxD);
        } else {
            main.setUniform('u_maskRadius', effectiveMaskRadius);
        }

        // Snell's law refraction — thickness is compared against `depth`, which
        // is in canvas pixels, so scale it with the backing store.
        main.setUniform('u_refThickness', effectiveRefThickness * renderScale);
        main.setUniform('u_refFactor', effectiveRefFactor);

        // Chromatic dispersion
        main.setUniform('u_dispersionR', effectiveDispR);
        main.setUniform('u_dispersionG', effectiveDispG);
        main.setUniform('u_dispersionB', effectiveDispB);

        // Blur dispersion
        main.setUniform('u_baseDispersion', baseDispersion);
        main.setUniform('u_hoverDispersion', hoverDispersion);

        // Fresnel
        main.setUniform('u_fresnelRange', fresnelRange);
        main.setUniform('u_fresnelHardness', fresnelHardness);
        main.setUniform('u_fresnelFactor', fresnelFactor);

        // Glare
        main.setUniform('u_glareAngle', glareAngle);
        main.setUniform('u_glareFactor', glareFactor);
        main.setUniform('u_glareConvergence', glareConvergence);
        // Glare geometry is `sdf/1500 * (500/range)^2`, so keeping it invariant
        // under a linear scale of sdf needs range * sqrt(renderScale).
        main.setUniform('u_glareRange', glareRange * Math.sqrt(renderScale));
        main.setUniform('u_glareHardness', glareHardness);

        // Shine & lighting
        main.setUniform('u_shineStrength', shineStrength);
        main.setUniform('u_lightingIntensity', lightingIntensity);

        // Tint
        main.setUniform('u_tint', tintColor);

        // Image transform
        main.setUniform('u_imageTransform', imageTransform);
        main.setUniform('u_imageTransformOld', imageTransform); // same for old during crossfade

        // Quality
        main.setUniform('u_quality', qualityValue);

        // Clear screen framebuffer before main pass
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        main.render();

        // ─── Convergence Check ───
        const deltaHover = Math.abs(hoverValue - targetHover);
        const deltaTransition = Math.abs(transitionValue - transitionTarget);
        const deltaImageMix = Math.abs(imageMix - 1.0);

        // If physics have settled, stop rendering to save CPU
        if (deltaHover < 0.001 && deltaTransition < 0.001 && deltaImageMix < 0.001) {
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
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        const dpr = Math.min(window.devicePixelRatio, mobilePerformance.maxDPR);

        if (shapeMode === 'polygon' || shapeMode === 'rectangle') {
            // Polygon mode: use full container dimensions (not square).
            // Clamp the backing store to a pixel budget — uniformly on both
            // axes so the aspect ratio (and therefore the single logical→pixel
            // scale used for the polygon uniforms) stays valid.
            const budget = mobilePerformance.maxGlassPixels;
            const wanted = (cw * dpr) * (ch * dpr);
            renderScale = wanted > budget ? Math.sqrt(budget / wanted) : 1;

            const pw = Math.round(cw * dpr * renderScale);
            const ph = Math.round(ch * dpr * renderScale);

            if ((pw !== lastCanvasW || ph !== lastCanvasH) && pw > 0 && ph > 0) {
                canvas.width = pw;
                canvas.height = ph;
                canvas.style.width = cw + "px";
                canvas.style.height = ch + "px";
                lastCanvasW = pw;
                lastCanvasH = ph;

                if (renderer) {
                    renderer.resize(pw, ph);
                }
                wake();
            }
        } else {
            // Circle mode: force square canvas
            const size = Math.min(cw, ch);
            const pixelSize = Math.round(size * dpr);

            if (pixelSize !== lastCanvasSize && pixelSize > 0) {
                canvas.width = pixelSize;
                canvas.height = pixelSize;
                canvas.style.width = size + "px";
                canvas.style.height = size + "px";
                lastCanvasSize = pixelSize;

                if (renderer) {
                    renderer.resize(pixelSize, pixelSize);
                }
                wake();
            }
        }
    }

    onMount(() => {
        if (container && canvas) {
            resizeObserver = new ResizeObserver(handleResize);
            resizeObserver.observe(container);

            intersectionObserver = new IntersectionObserver((entries) => {
                const entry = entries[0];
                isVisible = entry.isIntersecting;
                if (isVisible) wake();
            }, { rootMargin: '200px' });
            intersectionObserver.observe(container);

            handleResize();
            initWebGL();
            loadTexture();
            wake();
        }
    });

    onDestroy(() => {
        if (animationId) {
            cancelAnimationFrame(animationId);
        }
        if (renderer) {
            renderer.dispose();
            renderer = null;
        }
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

    // Wake up if any visual parameter changes
    $effect(() => {
        const _ = renderingDeps;
        wake();
    });
</script>

<div class="liquid-glass-container" class:polygon-mode={shapeMode === 'polygon' || shapeMode === 'rectangle'} bind:this={container}>
    <canvas
        bind:this={canvas}
        class="liquid-glass-canvas"
        class:polygon-canvas={shapeMode === 'polygon' || shapeMode === 'rectangle'}
        onmousemove={handleMouseMove}
        style="opacity: {canvasOpacity};"
    ></canvas>
</div>

<style>
    .liquid-glass-container {
        width: 100%;
        height: 100%;
        aspect-ratio: 1 / 1;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        border-radius: 50%;
        overflow: hidden;
    }

    .liquid-glass-container.polygon-mode {
        aspect-ratio: unset;
        border-radius: 0;
    }

    .liquid-glass-canvas {
        display: block;
        border-radius: 50%;
        overflow: hidden;
        transition: opacity 1200ms cubic-bezier(0.1, 0.7, 0.2, 0.95);
        aspect-ratio: 1 / 1;
    }

    .liquid-glass-canvas.polygon-canvas {
        border-radius: 0;
        aspect-ratio: unset;
        width: 100%;
        height: 100%;
    }
</style>
