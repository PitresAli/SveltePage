<script>
    import { onMount, onDestroy } from "svelte";

    let { imageSrc = "", isHovered = false, highlightBias = 1, transitionDelay = 0 } = $props();

    let container;
    let canvas;
    let gl;
    let program;
    let texture;
    let animationId;
    let uniforms = {};
    let startTime;
    let img;
    let isInitialized = false;
    let resizeObserver;
    let intersectionObserver;
    let hoverValue = 0;
    let canvasOpacity = $state(1);
    let isVisible = true;

    // Detect if mobile device
    const isMobile =
        typeof window !== "undefined" &&
        (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            navigator.userAgent,
        ) ||
            window.innerWidth < 768);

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
        uniform float iHovered;
        uniform float iHighlight;
        
        void main() {
            // Flip Y coordinate to fix upside-down image
            vec2 uv = vec2(gl_FragCoord.x, iResolution.y - gl_FragCoord.y) / iResolution.xy;
            
            // Center of the circle
            vec2 center = vec2(0.5, 0.5);
            vec2 toCenter = uv - center;
            float dist = length(toCenter);
            
            // Calculate 3D surface normal for the sphere
            float radius = 0.5;
            float z = sqrt(max(0.0, radius*radius - dist*dist));
            vec3 normal = normalize(vec3(toCenter, z));
            
            // Incident light vector (straight on)
            vec3 incident = vec3(0.0, 0.0, -1.0);
            
            // Base effect strength (always visible) + hover boost
            float baseStrength = 0.75;
            float hoverBoost = 0.28 * iHovered;
            float effectStrength = baseStrength + hoverBoost;
            
            // Effect starts at 15% from center
            float innerRadius = 0.12;
            float outerRadius = 0.52;
            float edgeFactor = smoothstep(innerRadius, outerRadius, dist);
            edgeFactor = pow(edgeFactor, 0.6);
            float finalEffect = edgeFactor * effectStrength;
            
            // Spectral Dispersion indices of Refraction (IOR)
            float iorR = 1.105;
            float iorG = 1.126;
            float iorB = 1.154;
            
            // Adjust IOR strength based on effect strength
            vec3 refractR = refract(incident, normal, 1.0 / mix(1.0, iorR, finalEffect));
            vec3 refractG = refract(incident, normal, 1.0 / mix(1.0, iorG, finalEffect));
            vec3 refractB = refract(incident, normal, 1.0 / mix(1.0, iorB, finalEffect));
            
            // Map refracted vectors back to 2D UVs
            vec2 uvR = uv + refractR.xy * 0.5;
            vec2 uvG = uv + refractG.xy * 0.5;
            vec2 uvB = uv + refractB.xy * 0.5;
            
            // Sample texture with chromatic aberration
            float r = texture2D(iChannel0, uvR).r;
            float g = texture2D(iChannel0, uvG).g;
            float b = texture2D(iChannel0, uvB).b;
            
            vec4 refractedColor = vec4(r, g, b, 1.0);
            
            // Blur sampling for "frosted" look
            // OPTIMIZED: Reduced from 32 samples to 8 samples for mobile performance
            float baseDispersion = 2.1;
            float hoverDispersion = 4.2;
            float dispersion = mix(baseDispersion, hoverDispersion, iHovered);
            
            vec4 blurColor = vec4(0.0);
            float total = 0.0;
            
            if (finalEffect > 0.01) {
                float sampleRadius = dispersion * edgeFactor / iResolution.x;
                // Reduced: 4 angles × 2 radii = 8 samples (was 8 angles × 4 radii = 32)
                for (float angle = 0.0; angle < 6.28318; angle += 1.5708) { 
                    for (float rad = 1.0; rad <= 2.0; rad += 1.0) { 
                        vec2 offset = vec2(cos(angle), sin(angle)) * sampleRadius * rad;
                        blurColor.r += texture2D(iChannel0, uvR + offset).r;
                        blurColor.g += texture2D(iChannel0, uvG + offset).g;
                        blurColor.b += texture2D(iChannel0, uvB + offset).b;
                        total += 1.0;
                    }
                }
                blurColor /= total * 0.333;
                blurColor.a = 1.0;
            }
            
            // Get original clear image for center
            vec4 clearColor = texture2D(iChannel0, uv);
            
            // Directional lighting for 3D effect
            // Calculate angle from center (0 = right, pi/2 = top, pi = left, 3pi/2 = bottom)
            float angle = atan(toCenter.y, toCenter.x);
            
            // Lighting/shine effect on edges (Fresnel-like)
            float highlightMask = mix(0.2, 1.0, iHighlight);
            float shine = pow(edgeFactor, 3.0) * 0.22 * effectStrength * highlightMask;
            
            // Yellow tint for shine on hover
            vec3 shineColor = vec3(shine);
            shineColor.r += shine * 0.32 * iHovered;
            shineColor.g += shine * 0.22 * iHovered;
            
            // Combine: Refraction + Blur + Shine
            vec4 glassColor = mix(refractedColor, blurColor, 0.4 * edgeFactor);
            glassColor.rgb += shineColor;
            
            // Final composite: Center clear -> Edge Glass
            vec4 finalColor = mix(clearColor, glassColor, edgeFactor * effectStrength);
            
            // Add 3D lighting on top for maximum 3D feel
            // 11 o'clock: 120° (~2.09 rad), 5 o'clock: 300° (~-1.05 rad)
            // Increased power and intensity for a more dramatic result
            float highlight = pow(max(0.0, cos(angle - 2.09)), 4.0) * 0.42;
            float shadow = pow(max(0.0, cos(angle - (-1.05))), 2.0) * 0.42;
            
            // Mask for edges to enhance 3D curvature
            float lightingMask = pow(dist * 2.0, 2.0); 
            finalColor.rgb += highlight * lightingMask * highlightMask;
            finalColor.rgb -= shadow * lightingMask;
            
            gl_FragColor = finalColor;
            
            // Circular clip
            if (dist > 0.5) {
                discard;
            }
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
            hovered: gl.getUniformLocation(program, "iHovered"),
            highlight: gl.getUniformLocation(program, "iHighlight"),
        };

        texture = gl.createTexture();

        startTime = performance.now();
        isInitialized = true;
    }

    function loadTexture() {
        if (!gl || !texture || !imageSrc) return;

        img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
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
            // Trigger fade in once texture is actually ready
            setTimeout(() => {
                canvasOpacity = 1;
            }, 40);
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

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniforms.texture, 0);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        animationId = requestAnimationFrame(render);
    }

    function handleResize() {
        if (!container || !canvas) return;
        const rect = container.getBoundingClientRect();
        const size = Math.min(rect.width, rect.height);

        // Limit DPI on mobile for better performance
        const dpr = isMobile
            ? Math.min(window.devicePixelRatio, 1.5)
            : window.devicePixelRatio;

        canvas.width = size * dpr;
        canvas.height = size * dpr;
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
            // Immediate fade to dim for smooth transition start
            canvasOpacity = 0.65;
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
