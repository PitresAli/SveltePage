<script>
    import { onMount, onDestroy } from "svelte";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { MultiPassRenderer } from "$lib/webgl/MultiPassRenderer.js";
    import {
        BLUR_PASSES,
        createBlurState,
        isBlurSettled,
        isBlurSuspended,
        markBlurSuspension,
        renderGlassBlur,
        resolveBlurRadius,
        setupBlurPasses,
        snapBlur,
    } from "$lib/webgl/glassBlur.js";
    import { vertexShader, mainFragmentShader, mainFragmentShaderPolygon } from "$lib/webgl/shaders.js";
    import { ticker } from "$lib/ticker.js";
    import { contactSettings } from "$lib/contactSettings.svelte.js";

    let {
        imageSrc = "",
        textMaskSrc = null,
        textMaskVersion = 0,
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
        // Optional full-surface controls. Defaults preserve the established
        // Gallery rendering; the contact page uses them to ramp the same glass
        // from a quiet top edge to a stronger lower edge.
        refractionGradient = [1.0, 1.0],
        refractionGradientCurve = 1.0,
        surfaceProfile = 0,
        surfaceFrequency = 1.0,
        surfaceAmplitude = 1.0,
        surfaceSpeed = 0.0,
        edgeRefraction = null,
        borderShape = 'rectangle',
        borderRadius = 0,
        borderThickness = 1,
        borderSoftness = 0.3,
        fieldCenter = [0.5, 0.5],
        fieldSize = [1.0, 1.0],
        textSunEnabled = null,
        textSunAngle = 2.06,
        textSunPosition = 0.48,
        textSunWidth = 0.11,
        textSunIntensity = 0.52,
        textSunSpeed = 0.32,
        textSunColor = [1.0, 0.886, 0.77],
        textSunEdgeOnly = true,
        textSunEdgeWidth = 0.16,
        textHoverIndex = -1,
        textHoverEdgeOnly = true,
        textHoverEdgeWidth = 0.2,
        textHoverIntensity = 0.7,
        textHoverBounds = [
            [0, 0, 1, 0],
            [0, 0, 1, 0],
            [0, 0, 1, 0],
            [0, 0, 1, 0]
        ],
        textContentTop = 0.25,
        textStretch = [1.0, 1.85, 1.75, 1.65],
        instantImageUpdates = null,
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
        // Rasterise only the polygon's silhouette in the final pass instead of
        // the whole canvas. The shape shader writes transparent black outside
        // the polygon anyway, so the result is identical — it just stops paying
        // for fragments it throws away, which for a thin slanted cell in a tall
        // box is the large majority of them. Only valid for 4-vertex convex
        // polygons (shapeMode 'polygon').
        rasterizeShape = false,
        // Override for the per-canvas backing-store pixel cap.
        pixelBudget = null,
        // Opt-in to pull overrides from the global contactSettings store (used only by contact page)
        useContactOverrides = false,
    } = $props();

    // Map legacy IOR props to dispersion offsets if provided
    const effectiveDispR = $derived(dispersionR);
    const effectiveDispG = $derived(dispersionG);
    const effectiveDispB = $derived(dispersionB);

    // Map legacy baseStrength/hoverBoost to refThickness if provided
    const effectiveRefThickness = $derived(refThickness);
    const effectiveRefFactor = $derived(refFactor);
    const effectiveEdgeRefraction = $derived(
        edgeRefraction ?? (shapeMode === 'rectangle' ? 0.12 : 1.0)
    );
    const effectiveSurfaceAmplitude = $derived(
        surfaceAmplitude * (shapeMode === 'rectangle' ? 0.9 : 1.0)
    );
    const effectiveTextSunEnabled = $derived(
        textSunEnabled ?? shapeMode === 'rectangle'
    );
    const effectiveInstantImageUpdates = $derived(
        instantImageUpdates ?? shapeMode === 'rectangle'
    );
    const effectiveTextStretch = $derived(
        useContactOverrides && shapeMode === 'rectangle' && contactSettings.values.layout?.stretchEnabled
            ? [
                contactSettings.values.layout.stretchPersonal ?? textStretch[0],
                contactSettings.values.layout.stretchSchool ?? textStretch[1],
                contactSettings.values.layout.stretchDiscord ?? textStretch[2],
                contactSettings.values.layout.stretchLinkedIn ?? textStretch[3]
            ]
            : [1, 1, 1, 1]
    );
    const effectiveTextOffset = $derived(
        useContactOverrides && shapeMode === 'rectangle'
            ? [contactSettings.values.layout?.offsetX ?? 0, contactSettings.values.layout?.offsetY ?? 0]
            : [0, 0]
    );
    const effectiveTextAlignment = $derived(
        useContactOverrides && shapeMode === 'rectangle'
            ? (contactSettings.values.layout?.alignment === 'right' ? 2 : contactSettings.values.layout?.alignment === 'center' ? 1 : 0)
            : 0
    );
    const effectiveBorderShape = $derived(useContactOverrides && shapeMode === 'rectangle' ? (contactSettings.values.border?.shape ?? borderShape) : borderShape);
    const effectiveBorderRadius = $derived(useContactOverrides && shapeMode === 'rectangle' ? (contactSettings.values.border?.radius ?? borderRadius) : borderRadius);
    const effectiveBorderThickness = $derived(useContactOverrides && shapeMode === 'rectangle' ? (contactSettings.values.border?.thickness ?? borderThickness) : borderThickness);
    const effectiveBorderSoftness = $derived(useContactOverrides && shapeMode === 'rectangle' ? (contactSettings.values.border?.softness ?? borderSoftness) : borderSoftness);
    const effectiveFieldCenter = $derived(useContactOverrides && shapeMode === 'rectangle' ? [contactSettings.values.border?.fieldX ?? fieldCenter[0], contactSettings.values.border?.fieldY ?? fieldCenter[1]] : fieldCenter);
    const effectiveFieldSize = $derived(useContactOverrides && shapeMode === 'rectangle' ? [contactSettings.values.border?.fieldWidth ?? fieldSize[0], contactSettings.values.border?.fieldHeight ?? fieldSize[1]] : fieldSize);
    const effectiveHoverFade = $derived(useContactOverrides && shapeMode === 'rectangle' ? Math.max(0.01, (contactSettings.values.hover?.transitionSpeed ?? 0.24) * 0.24) : 0.05);
    const effectiveTextLineGap = $derived(useContactOverrides && shapeMode === 'rectangle' ? (contactSettings.values.layout?.lineGap ?? 0.82) : 1.0);

    let container;
    let canvas;
    /** @type {MultiPassRenderer|null} */
    let renderer = null;
    let gl;
    let texture;
    let textureOld;
    let textMaskTexture;
    let animationId;
    let startTime;
    let img;
    let textureSize = { width: 1, height: 1 };
    let textureSizeOld = { width: 1, height: 1 };
    let isInitialized = false;
    let resizeObserver;
    let intersectionObserver;
    let hoverValue = 0;
    let activeTextHoverIndex = -1;
    let transitionValue = 0;
    let transitionTarget = 0;
    let imageMix = 0; // 0 = old, 1 = new
    let hasOldTexture = false;
    // Blur stage state (lives in $lib/webgl/glassBlur.js).
    let blurState = createBlurState();
    let imageRequestId = 0;
    let canvasOpacity = $state(1);
    let isVisible = true;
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

    // Scratch buffers for the main pass silhouette.
    const clipStrip = new Float32Array(8);
    const grownPoly = new Float32Array(8);

    // How far past the polygon edge to rasterise, in canvas pixels. The shader
    // anti-aliases over `smoothstep(1.0, -1.0, rawSdf)`, i.e. one pixel either
    // side of the boundary, so anything above 2 is safe. Measured here rather
    // than in the caller's logical space because that is where the shader's
    // pixel budget can shrink an assumed margin below the AA band.
    const RASTER_MARGIN_PX = 3;

    // Outward unit normal of edge (x0,y0)→(x1,y1), oriented away from (cx,cy).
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

    const nPrev = [0, 0];
    const nNext = [0, 0];

    /**
     * Offset a 4-vertex convex polygon outward by `margin` along each corner's
     * miter, so the grown shape still contains every anti-aliased fragment
     * however acute the corner is.
     * @param {Float32Array} poly - 8 values, polygon order, canvas pixels
     * @param {number} margin
     * @param {Float32Array} out - 8 values, polygon order
     */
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

            // Miter length grows as the corner gets sharper; cap it so a
            // degenerate corner cannot blow the quad up.
            const reach = margin / Math.max(mx * nNext[0] + my * nNext[1], 0.2);
            out[p] = poly[p] + mx * reach;
            out[p + 1] = poly[p + 1] + my * reach;
        }
    }

    // Resolve quality level using centralized performance detection
    const resolvedQuality = $derived.by(() => {
        if (quality === 'auto') return mobilePerformance.recommendedQuality;
        return quality;
    });

    // Blur radius scales with quality (see $lib/webgl/glassBlur.js).
    const effectiveBlurRadius = $derived(resolveBlurRadius(blurRadius, resolvedQuality));

    // Track all visual parameters to wake up the renderer
    const renderingDeps = $derived({
        maskRadius, maskRadiusPxOffset,
        effectiveRefThickness, effectiveRefFactor,
        refractionGradient, refractionGradientCurve,
        surfaceProfile, surfaceFrequency, effectiveSurfaceAmplitude, surfaceSpeed, effectiveEdgeRefraction, effectiveBorderShape, effectiveBorderRadius, effectiveBorderThickness, effectiveBorderSoftness, effectiveFieldCenter, effectiveFieldSize,
        effectiveTextSunEnabled, textSunAngle, textSunPosition, textSunWidth, textSunIntensity, textSunSpeed, textSunColor, textSunEdgeOnly, textSunEdgeWidth, textMaskVersion, textHoverIndex, textHoverEdgeOnly, textHoverEdgeWidth, textHoverIntensity, textContentTop, effectiveTextLineGap, effectiveInstantImageUpdates, effectiveTextStretch, effectiveTextOffset, effectiveTextAlignment,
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

        // Add render passes: blur stage (vBlur → hBlur) + main (to screen)
        setupBlurPasses(renderer);
        // Choose shader based on shape mode
        const fragShader = (shapeMode === 'polygon' || shapeMode === 'rectangle') ? mainFragmentShaderPolygon : mainFragmentShader;
        renderer.addPass('main', vertexShader, fragShader, true);

        // Each pass allocates its framebuffer at the current canvas size on
        // construction, so apply the blur suspension straight away rather than
        // waiting for a resize that may never come.
        markBlurSuspension(blurState, resolvedQuality);
        renderer.resize(
            canvas.width,
            canvas.height,
            blurState.suspended ? BLUR_PASSES : null
        );

        // Create image textures
        texture = gl.createTexture();
        textureOld = gl.createTexture();
        textMaskTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, textMaskTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        // Initialize with transparent pixel to avoid solid black background when no imageSrc is provided
        const transparentPixel = new Uint8Array([0, 0, 0, 0]);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, transparentPixel);
        gl.bindTexture(gl.TEXTURE_2D, textureOld);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, transparentPixel);

        startTime = performance.now();
        isInitialized = true;
        uploadTextMask();
    }

    function uploadTextMask() {
        if (!gl || !textMaskTexture || !textMaskSrc) return;
        gl.bindTexture(gl.TEXTURE_2D, textMaskTexture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textMaskSrc);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    function loadTexture() {
        if (!gl || !texture) return;
        if (!imageSrc) {
            transitionValue = 1;
            transitionTarget = 1;
            canvasOpacity = 1;
            wake();
            return;
        }
        const requestId = ++imageRequestId;

        // Gallery cards use a crossfade. The full-page contact surface updates
        // its hover mask in place so pointer movement never produces a flash.
        if (img && img.complete) {
            if (effectiveInstantImageUpdates) {
                hasOldTexture = false;
                imageMix = 1;
            } else {
                hasOldTexture = true;
                textureSizeOld = { ...textureSize };
                const temp = textureOld;
                textureOld = texture;
                texture = temp;
                imageMix = 0;
            }
        }

        if (typeof imageSrc === 'string') {
            const nextImage = new Image();
            img = nextImage;
            nextImage.crossOrigin = "anonymous";
            nextImage.onload = () => {
                if (requestId !== imageRequestId || !gl) return;
                const naturalWidth = nextImage.naturalWidth || nextImage.width;
                const naturalHeight = nextImage.naturalHeight || nextImage.height;
                if (!naturalWidth || !naturalHeight || !nextImage.complete) return;

                // Chromium can report INVALID_VALUE when an SVG-backed Image is
                // passed directly to texImage2D, especially while reactive data
                // URLs are changing. Rasterise SVGs first so WebGL always gets
                // stable RGBA pixel data.
                let uploadSource = nextImage;
                if (/^(?:data:image\/svg\+xml)|\.svg(?:[?#]|$)/i.test(imageSrc)) {
                    const raster = document.createElement('canvas');
                    const dpr = Math.min(window.devicePixelRatio || 1, mobilePerformance.maxDPR);
                    raster.width = Math.max(1, Math.round((container?.clientWidth || naturalWidth) * dpr));
                    raster.height = Math.max(1, Math.round((container?.clientHeight || naturalHeight) * dpr));
                    const context = raster.getContext('2d');
                    if (!context) return;
                    context.drawImage(nextImage, 0, 0, raster.width, raster.height);
                    uploadSource = raster;
                }

                textureSize = {
                    width: uploadSource.width,
                    height: uploadSource.height,
                };
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

                transitionValue = effectiveInstantImageUpdates ? 1 : 0;
                transitionTarget = 1;
                canvasOpacity = 1;
                wake();
            };
            nextImage.onerror = () => {
                if (requestId === imageRequestId) canvasOpacity = 0;
            };
            nextImage.src = imageSrc;
        } else {
            // Assume it's a Canvas or Video element
            textureSize = {
                width: imageSrc.width || 1,
                height: imageSrc.height || 1,
            };
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imageSrc);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

            transitionValue = effectiveInstantImageUpdates ? 1 : 0;
            transitionTarget = 1;
            canvasOpacity = 1;
            wake();
        }
    }

    const instanceId = Math.random().toString(36).substring(2, 9);
    const tickerId = `liquid-glass-${instanceId}`;

    function wake() {
        // Only start if not already running, visible, and initialized
        if (!isAnimating && isVisible && isInitialized) {
            isAnimating = true;
            ticker.add(tickerId, render);
        }
    }

    function handleMouseMove(e) {
        wake();
    }

    function render() {
        if (!gl || !isInitialized || !renderer) {
            // Stop loop if things are broken/not ready
            isAnimating = false;
            return false;
        }

        const currentTime = (performance.now() - startTime) / 1000;

        // Smooth hover transition (lerp toward target)
        const targetHover = isHovered ? 1.0 : 0.0;
        hoverValue += (targetHover - hoverValue) * effectiveHoverFade;
        if (textHoverIndex >= 0) activeTextHoverIndex = textHoverIndex;
        else if (hoverValue < 0.002) activeTextHoverIndex = -1;

        // Smooth transition in for glass morphing
        transitionValue += (transitionTarget - transitionValue) * 0.06;

        // Smooth image crossfade
        imageMix += (1.0 - imageMix) * 0.08;

        const w = canvas.width;
        const h = canvas.height;
        const minDim = Math.min(w, h) || 1;
        const maskOffset = maskRadiusPxOffset / minDim;
        const effectiveMaskRadius = Math.min(0.5, maskRadius + maskOffset);
        const qualityValue = resolvedQuality === 'high' ? 3.0 : resolvedQuality === 'medium' ? 2.0 : resolvedQuality === 'low' ? 1.0 : 0.0;
        const resolution = [w, h];

        // Blur stage (owns its mount ramp + kernel + two-pass execution).
        const blurredTex = renderGlassBlur(
            gl,
            renderer,
            blurState,
            texture,
            resolution,
            effectiveBlurRadius,
            renderScale,
            resolvedQuality
        );

        // ──── Pass 3: Main compositing ────
        const main = renderer.getPass('main');
        gl.useProgram(main.program);

        // Textures
        let texUnit = 0;
        main.setUniform('u_texture', texture, texUnit++);
        main.setUniform('u_textureOld', textureOld, texUnit++);
        main.setUniform('u_blurred', blurredTex, texUnit++);
        main.setUniform('u_textMask', textMaskTexture, texUnit++);

        // Resolution & time
        main.setUniform('u_resolution', resolution);
        main.setUniform('u_time', currentTime);
        // One cell per canvas here, so its box is the whole canvas — this
        // reproduces the mapping the shader used before u_cellBox existed.
        main.setUniform('u_cellBox', [0, 0, w, h]);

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
        main.setUniform('u_refractionGradient', refractionGradient);
        main.setUniform('u_refractionGradientCurve', refractionGradientCurve);
        main.setUniform('u_surfaceProfile', surfaceProfile);
        main.setUniform('u_surfaceFrequency', surfaceFrequency);
        main.setUniform('u_surfaceAmplitude', effectiveSurfaceAmplitude);
        main.setUniform('u_surfaceSpeed', surfaceSpeed);
        main.setUniform('u_edgeRefraction', effectiveEdgeRefraction);
        main.setUniform('u_borderShape', effectiveBorderShape === 'rounded' ? 1 : effectiveBorderShape === 'pill' ? 2 : effectiveBorderShape === 'ellipse' ? 3 : 0);
        main.setUniform('u_borderRadius', effectiveBorderRadius);
        main.setUniform('u_borderThickness', effectiveBorderThickness);
        main.setUniform('u_borderSoftness', effectiveBorderSoftness);
        main.setUniform('u_fieldCenter', effectiveFieldCenter);
        main.setUniform('u_fieldSize', effectiveFieldSize);
        main.setUniform('u_textSunEnabled', effectiveTextSunEnabled ? 1 : 0);
        main.setUniform('u_textSunAngle', textSunAngle);
        main.setUniform('u_textSunPosition', textSunPosition);
        main.setUniform('u_textSunWidth', textSunWidth);
        main.setUniform('u_textSunIntensity', textSunIntensity);
        main.setUniform('u_textSunSpeed', textSunSpeed);
        main.setUniform('u_textSunColor', textSunColor);
        main.setUniform('u_textSunEdgeOnly', textSunEdgeOnly ? 1 : 0);
        main.setUniform('u_textSunEdgeWidth', textSunEdgeWidth);
        main.setUniform('u_textHoverIndex', activeTextHoverIndex);
        main.setUniform('u_textHoverEdgeOnly', textHoverEdgeOnly ? 1 : 0);
        main.setUniform('u_textHoverEdgeWidth', textHoverEdgeWidth);
        main.setUniform('u_textHoverIntensity', textHoverIntensity);
        main.setUniform('u_textHoverBounds0', textHoverBounds[0] ?? [0, 0, 1, 0]);
        main.setUniform('u_textHoverBounds1', textHoverBounds[1] ?? [0, 0, 1, 0]);
        main.setUniform('u_textHoverBounds2', textHoverBounds[2] ?? [0, 0, 1, 0]);
        main.setUniform('u_textHoverBounds3', textHoverBounds[3] ?? [0, 0, 1, 0]);
        main.setUniform('u_textContentTop', textContentTop);
        main.setUniform('u_textLineGap', effectiveTextLineGap);
        main.setUniform('u_textStretch', effectiveTextStretch);
        main.setUniform('u_textOffset', effectiveTextOffset);
        main.setUniform('u_textAlignment', effectiveTextAlignment);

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

        // Transparent Background toggle
        main.setUniform('u_transparentBg', !imageSrc ? 1.0 : 0.0);

        // Quality
        main.setUniform('u_quality', qualityValue);

        // Restrict rasterisation to the shape's silhouette when asked. The
        // canvas is cleared first, so the fragments we no longer draw stay
        // transparent — exactly what the shader wrote there before.
        if (rasterizeShape && shapeMode === 'polygon' && polygonVertices.length === 8) {
            // polyData already holds the polygon in canvas pixels.
            growPolygon(polyData, RASTER_MARGIN_PX, grownPoly);
            // Polygon order 0,1,2,3 → triangle-strip order 0,1,3,2.
            const order = [0, 1, 3, 2];
            for (let k = 0; k < 4; k++) {
                const src = order[k] * 2;
                clipStrip[k * 2] = (grownPoly[src] / w) * 2 - 1;
                clipStrip[k * 2 + 1] = 1 - (grownPoly[src + 1] / h) * 2;
            }
            main.setGeometry(clipStrip);
        } else {
            main.resetGeometry();
        }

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
        if (
            deltaHover < 0.001 &&
            deltaTransition < 0.001 &&
            deltaImageMix < 0.001 &&
            isBlurSettled(blurState, effectiveBlurRadius) &&
            Math.abs(surfaceSpeed) < 0.0001
            && Math.abs(textSunSpeed) < 0.0001
        ) {
            hoverValue = targetHover;
            transitionValue = transitionTarget;
            imageMix = 1.0;
            snapBlur(blurState, effectiveBlurRadius);
            isAnimating = false;
            return false;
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
            const budget = pixelBudget ?? mobilePerformance.maxGlassPixels;
            const wanted = (cw * dpr) * (ch * dpr);
            renderScale = wanted > budget ? Math.sqrt(budget / wanted) : 1;

            const pw = Math.round(cw * dpr * renderScale);
            const ph = Math.round(ch * dpr * renderScale);

            const blurSuspended = isBlurSuspended(resolvedQuality);
            const sizeChanged = pw !== lastCanvasW || ph !== lastCanvasH;

            if ((sizeChanged || blurSuspended !== blurState.suspended) && pw > 0 && ph > 0) {
                if (sizeChanged) {
                    canvas.width = pw;
                    canvas.height = ph;
                    canvas.style.width = cw + "px";
                    canvas.style.height = ch + "px";
                    lastCanvasW = pw;
                    lastCanvasH = ph;
                }
                markBlurSuspension(blurState, resolvedQuality);

                if (renderer) {
                    renderer.resize(pw, ph, blurSuspended ? BLUR_PASSES : null);
                }
                wake();
            }
        } else {
            // Circle mode: force square canvas
            const size = Math.min(cw, ch);
            const pixelSize = Math.round(size * dpr);

            const blurSuspended = isBlurSuspended(resolvedQuality);
            const sizeChanged = pixelSize !== lastCanvasSize;

            if ((sizeChanged || blurSuspended !== blurState.suspended) && pixelSize > 0) {
                if (sizeChanged) {
                    canvas.width = pixelSize;
                    canvas.height = pixelSize;
                    canvas.style.width = size + "px";
                    canvas.style.height = size + "px";
                    lastCanvasSize = pixelSize;
                }
                markBlurSuspension(blurState, resolvedQuality);

                if (renderer) {
                    renderer.resize(
                        pixelSize,
                        pixelSize,
                        blurSuspended ? BLUR_PASSES : null
                    );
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
        ticker.remove(tickerId);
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
            // Contact's full-page texture is regenerated during resize/hover.
            // Keep the current frame visible until the replacement image has
            // uploaded; resetting the transition here causes a black flash.
            if (effectiveInstantImageUpdates) {
                transitionValue = 1;
                transitionTarget = 1;
            } else {
                transitionValue = 0;
                transitionTarget = 0;
            }
            setTimeout(() => {
                loadTexture();
            }, transitionDelay);
        }
    });

    $effect(() => {
        const _ = [textMaskSrc, textMaskVersion];
        if (isInitialized && textMaskSrc) {
            uploadTextMask();
            wake();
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

    // Framebuffer sizing depends on the quality tier and the budget, neither of
    // which the ResizeObserver sees.
    $effect(() => {
        const _ = [resolvedQuality, pixelBudget];
        if (isInitialized) handleResize();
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
