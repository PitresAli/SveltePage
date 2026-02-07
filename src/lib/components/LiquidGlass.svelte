<script>
    import { onMount, onDestroy } from "svelte";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";

    let {
        imageSrc = "",
        isHovered = false,
        highlightBias = 1,
        transitionDelay = 0,
        // Glass shape control
        maskRadius = 0.5,
        maskRadiusPxOffset = 0,
        innerRadius = 0.15,
        outerRadius = null,
        // Effect tuning (defaults from liquid-glass-prism.md)
        baseStrength = 0.7,
        hoverBoost = 0.35,
        baseDispersion = 2.1,
        hoverDispersion = 4.2,
        refractionIOR_R = 1.105,
        refractionIOR_G = 1.126,
        refractionIOR_B = 1.154,
        shineStrength = 0.28,
        lightingIntensity = 0.42,
        // Performance: 'high' | 'medium' | 'low' | 'auto'
        quality = 'auto',
    } = $props();

    let resolvedOuterRadius = $derived(outerRadius ?? maskRadius);

    let container;
    let canvas;
    let gl;
    let program;
    let texture;
    let textureOld;
    let animationId;
    let uniforms = {};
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

    // Use centralized mobile performance detection
    const isMobile = mobilePerformance.isMobile;

    // Resolve quality level using centralized performance detection
    const resolvedQuality = $derived.by(() => {
        if (quality === 'auto') return mobilePerformance.recommendedQuality;
        return quality;
    });

    // Quality presets for shader (reduced sampling for mobile)
    const qualityPresets = {
        high: { blurSamples: 8, angleStep: 0.7854, radSteps: 2, chromatic: true },
        medium: { blurSamples: 4, angleStep: 1.5708, radSteps: 1, chromatic: true },
        low: { blurSamples: 2, angleStep: 3.14159, radSteps: 1, chromatic: false },
    };

    const vertexShaderSource = `
        attribute vec2 position;
        void main() {
            gl_Position = vec4(position, 0.0, 1.0);
        }
    `;

    const fragmentShaderSource = `
        precision mediump float;
        
        uniform vec3 iResolution;
        uniform float iTime;
        uniform vec4 iMouse;
        uniform sampler2D iChannel0;
        uniform sampler2D iChannel1;
        uniform float iHovered;
        uniform float iHighlight;
        
        // Dynamic Uniforms
        uniform float uBaseStrength;
        uniform float uHoverBoost;
        uniform float uInnerRadius;
        uniform float uOuterRadius;
        uniform float uMaskRadius;
        uniform float uTransition;
        uniform float uImageMix;
        uniform float uHasOld;
        uniform vec2 uTextureSize;
        uniform vec2 uTextureSizeOld;
        uniform float uBaseDispersion;
        uniform float uHoverDispersion;
        uniform float uIOR_R;
        uniform float uIOR_G;
        uniform float uIOR_B;
        uniform float uShineStrength;
        uniform float uLightingIntensity;
        uniform float uQuality;

        vec2 getTexUV(vec2 uv, vec2 size) {
            if (size.x <= 0.0 || size.y <= 0.0) return uv;
            float texAspect = size.x / size.y;
            vec2 tUV = uv;
            if (texAspect > 1.0) {
                tUV.x = (uv.x - 0.5) / texAspect + 0.5;
            } else {
                tUV.y = (uv.y - 0.5) * texAspect + 0.5;
            }
            return tUV;
        }

        void main() {
            // Canvas is ALWAYS square (enforced by handleResize)
            // UV in [0,1] x [0,1] square space
            vec2 uv = vec2(gl_FragCoord.x, iResolution.y - gl_FragCoord.y) / iResolution.xy;
            
            // Center of the circle in square UV space
            vec2 center = vec2(0.5, 0.5);
            vec2 toCenter = uv - center;
            float dist = length(toCenter);

            // Early discard outside mask radius (circle clipping)
            if (dist > uMaskRadius) {
                discard;
            }
            
            vec2 texUVNew = getTexUV(uv, uTextureSize);
            vec2 texUVOld = getTexUV(uv, uTextureSizeOld);
            
            // Calculate 3D surface normal for the sphere
            float radius = uMaskRadius;
            float z = sqrt(max(0.0, radius*radius - dist*dist));
            vec3 normal = normalize(vec3(toCenter, z));
            
            // Incident light vector (straight on)
            vec3 incident = vec3(0.0, 0.0, -1.0);
            
            // Base effect strength (always visible) + hover boost
            float effectStrength = (uBaseStrength + uHoverBoost * iHovered) * uTransition;
            
            float edgeFactor = smoothstep(uInnerRadius, uOuterRadius, dist);
            edgeFactor = pow(edgeFactor, 0.6);
            float finalEffect = edgeFactor * effectStrength;
            
            // Spectral Dispersion indices of Refraction (IOR)
            vec3 refractR = refract(incident, normal, 1.0 / mix(1.0, uIOR_R, finalEffect));
            vec3 refractG = refract(incident, normal, 1.0 / mix(1.0, uIOR_G, finalEffect));
            vec3 refractB = refract(incident, normal, 1.0 / mix(1.0, uIOR_B, finalEffect));
            
            // Map refracted vectors to texture UVs
            vec2 oR = refractR.xy * 0.5;
            vec2 oG = refractG.xy * 0.5;
            vec2 oB = refractB.xy * 0.5;
            
            // Aspect correction for refracted offsets
            float aspectNew = uTextureSize.x / uTextureSize.y;
            float aspectOld = uTextureSizeOld.x / uTextureSizeOld.y;
            
            vec2 oR_N = oR; vec2 oG_N = oG; vec2 oB_N = oB;
            if (aspectNew > 1.0) { oR_N.x /= aspectNew; oG_N.x /= aspectNew; oB_N.x /= aspectNew; }
            else { oR_N.y *= aspectNew; oG_N.y *= aspectNew; oB_N.y *= aspectNew; }

            vec2 oR_O = oR; vec2 oG_O = oG; vec2 oB_O = oB;
            if (aspectOld > 1.0) { oR_O.x /= aspectOld; oG_O.x /= aspectOld; oB_O.x /= aspectOld; }
            else { oR_O.y *= aspectOld; oG_O.y *= aspectOld; oB_O.y *= aspectOld; }

            // Sample Refracted
            vec4 refrNew = vec4(
                texture2D(iChannel0, texUVNew + oR_N).r,
                texture2D(iChannel0, texUVNew + oG_N).g,
                texture2D(iChannel0, texUVNew + oB_N).b,
                1.0
            );
            vec4 refrOld = uHasOld > 0.5 ? vec4(
                texture2D(iChannel1, texUVOld + oR_O).r,
                texture2D(iChannel1, texUVOld + oG_O).g,
                texture2D(iChannel1, texUVOld + oB_O).b,
                1.0
            ) : refrNew;
            vec4 refractedColor = mix(refrOld, refrNew, uImageMix);
            
            // Blur sampling for "frosted" look - optimized with quality-based sampling
            float dispersion = mix(uBaseDispersion, uHoverDispersion, iHovered) * uTransition;
            vec4 blurColor = vec4(0.0);
            if (finalEffect > 0.01 && uQuality > 0.0) {
                float sampleRadius = dispersion * edgeFactor / iResolution.x;
                float total = 0.0;
                float angleStep = uQuality > 1.5 ? 0.7854 : (uQuality > 0.5 ? 1.5708 : 3.14159);
                float maxRad = uQuality > 1.5 ? 2.0 : 1.0;
                for (float angle = 0.0; angle < 6.28318; angle += 0.7854) {
                    if (angle > 0.0 && angleStep > 0.7854 + 0.01 && mod(angle, angleStep) > 0.01) continue;
                    for (float rad = 1.0; rad <= 2.0; rad += 1.0) {
                        if (rad > maxRad) continue;
                        vec2 off = vec2(cos(angle), sin(angle)) * sampleRadius * rad;
                        
                        vec4 bNew = vec4(
                            texture2D(iChannel0, texUVNew + oR_N + off).r,
                            texture2D(iChannel0, texUVNew + oG_N + off).g,
                            texture2D(iChannel0, texUVNew + oB_N + off).b,
                            1.0
                        );
                        vec4 bOld = uHasOld > 0.5 ? vec4(
                            texture2D(iChannel1, texUVOld + oR_O + off).r,
                            texture2D(iChannel1, texUVOld + oG_O + off).g,
                            texture2D(iChannel1, texUVOld + oB_O + off).b,
                            1.0
                        ) : bNew;
                        
                        blurColor += mix(bOld, bNew, uImageMix);
                        total += 1.0;
                    }
                }
                if (total > 0.0) blurColor /= total;
            }
            
            // Get original clear image for center
            vec4 clearNew = texture2D(iChannel0, texUVNew);
            vec4 clearOld = uHasOld > 0.5 ? texture2D(iChannel1, texUVOld) : clearNew;
            vec4 clearColor = mix(clearOld, clearNew, uImageMix);
            
            // Directional lighting for 3D effect
            float angle = atan(toCenter.y, toCenter.x);
            float highlightMask = mix(0.2, 1.0, iHighlight);
            float shine = pow(edgeFactor, 3.0) * uShineStrength * effectStrength * highlightMask;
            
            vec3 shineColor = vec3(shine);
            shineColor.r += shine * 0.32 * iHovered;
            shineColor.g += shine * 0.22 * iHovered;
            
            // Combine: Refraction + Blur + Shine
            vec4 glassColor = mix(refractedColor, blurColor, 0.4 * edgeFactor);
            glassColor.rgb += shineColor;
            
            // Final composite: Center clear -> Edge Glass
            vec4 finalColor = mix(clearColor, glassColor, edgeFactor * effectStrength);
            finalColor = mix(clearColor, finalColor, uTransition);
            
            // Add 3D lighting on top for maximum 3D feel
            float highlight = pow(max(0.0, cos(angle - 2.09)), 4.0) * uLightingIntensity;
            float shadow = pow(max(0.0, cos(angle - (-1.05))), 2.0) * uLightingIntensity;
            
            // Mask for edges to enhance 3D curvature
            float lightingMask = pow(dist * 2.0, 2.0); 
            finalColor.rgb += highlight * lightingMask * highlightMask;
            finalColor.rgb -= shadow * lightingMask;
            
            gl_FragColor = finalColor;
        }
    `;

    function createShader(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error("Shader compile error:", gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    function initWebGL() {
        if (!canvas) return;

        gl = canvas.getContext("webgl", {
            alpha: true,
            antialias: true,
            premultipliedAlpha: false,
            preserveDrawingBuffer: true,
            powerPreference: "high-performance",
        });

        if (!gl) {
            console.error("WebGL not supported");
            return;
        }

        const vs = createShader(gl.VERTEX_SHADER, vertexShaderSource);
        const fs = createShader(gl.FRAGMENT_SHADER, fragmentShaderSource);

        if (!vs || !fs) return;

        program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error("Program link error:", gl.getProgramInfoLog(program));
            return;
        }

        gl.useProgram(program);

        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            gl.STATIC_DRAW,
        );

        const position = gl.getAttribLocation(program, "position");
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

        uniforms = {
            resolution: gl.getUniformLocation(program, "iResolution"),
            time: gl.getUniformLocation(program, "iTime"),
            mouse: gl.getUniformLocation(program, "iMouse"),
            texture: gl.getUniformLocation(program, "iChannel0"),
            textureOld: gl.getUniformLocation(program, "iChannel1"),
            hovered: gl.getUniformLocation(program, "iHovered"),
            highlight: gl.getUniformLocation(program, "iHighlight"),
            baseStrength: gl.getUniformLocation(program, "uBaseStrength"),
            hoverBoost: gl.getUniformLocation(program, "uHoverBoost"),
            innerRadius: gl.getUniformLocation(program, "uInnerRadius"),
            outerRadius: gl.getUniformLocation(program, "uOuterRadius"),
            baseDispersion: gl.getUniformLocation(program, "uBaseDispersion"),
            hoverDispersion: gl.getUniformLocation(program, "uHoverDispersion"),
            iorR: gl.getUniformLocation(program, "uIOR_R"),
            iorG: gl.getUniformLocation(program, "uIOR_G"),
            iorB: gl.getUniformLocation(program, "uIOR_B"),
            shineStrength: gl.getUniformLocation(program, "uShineStrength"),
            lightingIntensity: gl.getUniformLocation(
                program,
                "uLightingIntensity",
            ),
            maskRadius: gl.getUniformLocation(program, "uMaskRadius"),
            transition: gl.getUniformLocation(program, "uTransition"),
            imageMix: gl.getUniformLocation(program, "uImageMix"),
            hasOld: gl.getUniformLocation(program, "uHasOld"),
            textureSize: gl.getUniformLocation(program, "uTextureSize"),
            textureSizeOld: gl.getUniformLocation(program, "uTextureSizeOld"),
            quality: gl.getUniformLocation(program, "uQuality"),
        };

        texture = gl.createTexture();
        textureOld = gl.createTexture();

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
            imageMix = 0; // Start at 0 to show old texture primarily
        }

        img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            textureSize = {
                width: img.naturalWidth || img.width || 1,
                height: img.naturalHeight || img.height || 1,
            };
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                img,
            );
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

            transitionValue = 0;
            transitionTarget = 1;
            canvasOpacity = 1;
        };
        img.src = imageSrc;
    }

    function handleMouseMove(e) {
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
    }

    function render() {
        if (!gl || !isInitialized) {
            animationId = requestAnimationFrame(render);
            return;
        }

        const currentTime = (performance.now() - startTime) / 1000;

        // Smooth hover transition (lerp toward target)
        const targetHover = isHovered ? 1.0 : 0.0;
        hoverValue += (targetHover - hoverValue) * 0.05;

        // Smooth transition in for glass morphing
        transitionValue += (transitionTarget - transitionValue) * 0.06;

        // Smooth image crossfade (soft and quick)
        imageMix += (1.0 - imageMix) * 0.08;

        // Skip rendering if not visible (off-screen)
        if (!isVisible) {
            animationId = requestAnimationFrame(render);
            return;
        }

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.uniform3f(uniforms.resolution, canvas.width, canvas.height, 1.0);
        gl.uniform1f(uniforms.time, currentTime);
        gl.uniform4f(uniforms.mouse, 0, 0, 0, 0);
        gl.uniform1f(uniforms.hovered, hoverValue);
        gl.uniform1f(uniforms.highlight, highlightBias);

        gl.uniform1f(uniforms.baseStrength, baseStrength);
        gl.uniform1f(uniforms.hoverBoost, hoverBoost);
        gl.uniform1f(uniforms.innerRadius, innerRadius);
        gl.uniform1f(uniforms.outerRadius, resolvedOuterRadius);
        gl.uniform1f(uniforms.baseDispersion, baseDispersion);
        gl.uniform1f(uniforms.hoverDispersion, hoverDispersion);
        gl.uniform1f(uniforms.iorR, refractionIOR_R);
        gl.uniform1f(uniforms.iorG, refractionIOR_G);
        gl.uniform1f(uniforms.iorB, refractionIOR_B);
        gl.uniform1f(uniforms.shineStrength, shineStrength);
        gl.uniform1f(uniforms.lightingIntensity, lightingIntensity);
        // Quality: 0=off, 1=low, 2=medium, 3=high
        const qualityValue = resolvedQuality === 'high' ? 3.0 : resolvedQuality === 'medium' ? 2.0 : resolvedQuality === 'low' ? 1.0 : 0.0;
        gl.uniform1f(uniforms.quality, qualityValue);
        const minDim = Math.min(canvas.width, canvas.height) || 1;
        const maskOffset = maskRadiusPxOffset / minDim;
        const effectiveMaskRadius = Math.min(0.5, maskRadius + maskOffset);
        gl.uniform1f(uniforms.maskRadius, effectiveMaskRadius);
        gl.uniform1f(uniforms.transition, transitionValue);

        // Image Crossfade Uniforms
        gl.uniform1f(uniforms.imageMix, imageMix);
        gl.uniform1f(uniforms.hasOld, hasOldTexture ? 1.0 : 0.0);
        gl.uniform2f(
            uniforms.textureSize,
            textureSize.width,
            textureSize.height,
        );
        gl.uniform2f(
            uniforms.textureSizeOld,
            textureSizeOld.width,
            textureSizeOld.height,
        );

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniforms.texture, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, textureOld);
        gl.uniform1i(uniforms.textureOld, 1);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        animationId = requestAnimationFrame(render);
    }

    function handleResize() {
        if (!container || !canvas) return;
        const rect = container.getBoundingClientRect();
        // Force square canvas using smallest dimension
        const size = Math.min(rect.width, rect.height);

        // Limit DPI on mobile for better performance using centralized setting
        const dpr = Math.min(window.devicePixelRatio, mobilePerformance.maxDPR);

        const pixelSize = Math.round(size * dpr);
        canvas.width = pixelSize;
        canvas.height = pixelSize;
        canvas.style.width = size + "px";
        canvas.style.height = size + "px";
    }

    onMount(() => {
        if (container && canvas) {
            resizeObserver = new ResizeObserver(handleResize);
            resizeObserver.observe(container);

            // IntersectionObserver to pause rendering when off-screen
            intersectionObserver = new IntersectionObserver(
                (entries) => {
                    isVisible = entries[0]?.isIntersecting ?? true;
                },
                { threshold: 0 },
            );
            intersectionObserver.observe(container);

            handleResize();
            initWebGL();
            loadTexture();
            render();
        }
    });

    onDestroy(() => {
        if (animationId) {
            cancelAnimationFrame(animationId);
        }
        if (gl) {
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        }
        if (resizeObserver) {
            resizeObserver.disconnect();
        }
        if (intersectionObserver) {
            intersectionObserver.disconnect();
        }
    });

    // Reactively update texture when imageSrc changes
    $effect(() => {
        if (imageSrc && isInitialized) {
            // Reset morph transition for new texture
            transitionValue = 0;
            transitionTarget = 0;
            // Apply cascading delay before loading new texture
            setTimeout(() => {
                loadTexture();
            }, transitionDelay);
        }
    });
</script>

<div class="liquid-glass-container" bind:this={container}>
    <canvas
        bind:this={canvas}
        class="liquid-glass-canvas"
        onmousemove={handleMouseMove}
        style="opacity: {canvasOpacity};"
    ></canvas>
    <div class="inner-vignette"></div>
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

    .liquid-glass-canvas {
        display: block;
        border-radius: 50%;
        overflow: hidden;
        transition: opacity 1200ms cubic-bezier(0.1, 0.7, 0.2, 0.95);
        aspect-ratio: 1 / 1;
    }

    .inner-vignette {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        pointer-events: none;
        background: radial-gradient(
            circle at 50% 50%,
            rgba(0, 0, 0, 0) 45%,
            rgba(0, 0, 0, 0.4) 58%,
            rgba(0, 0, 0, 0.75) 74%,
            rgba(0, 0, 0, 0.95) 100%
        );
        mix-blend-mode: multiply;
    }
</style>
