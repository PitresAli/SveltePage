<script>
    import { onMount, onDestroy } from "svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";

    let {
        imageSrc = "",
        isHovered = false,
        highlightBias = 1,
        transitionDelay = 0,
        visible = true,
        // Performance: 'high' | 'medium' | 'low' | 'auto'
        quality = 'auto',
    } = $props();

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
    let canvasOpacity = $state(0);
    let isVisible = true;

    // Detect if mobile device
    const isMobile =
        typeof window !== "undefined" &&
        (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            navigator.userAgent,
        ) ||
            window.innerWidth < 768);

    // Resolve quality level
    const resolvedQuality = $derived.by(() => {
        if (quality === 'auto') return isMobile ? 'low' : 'high';
        return quality;
    });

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

        // Dynamic Uniforms
        uniform float uBaseStrength;
        uniform float uHoverBoost;
        uniform float uInnerRadius;
        uniform float uOuterRadius;
        uniform float uBaseDispersion;
        uniform float uHoverDispersion;
        uniform float uIOR;
        uniform float uShineStrength;
        uniform float uLightingIntensity;
        uniform float uQuality;
        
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
            
            // Strong effect at edges, weaker in center
            float effectStrength = uBaseStrength + uHoverBoost * iHovered;
            
            // Localize effect strongly to edges
            float edgeFactor = smoothstep(uInnerRadius * 0.75, uOuterRadius * 0.5, dist);
            edgeFactor = pow(edgeFactor, 0.4); 
            float finalEffect = edgeFactor * effectStrength;
            
            // Single IOR for all channels - no chromatic aberration
            float ior = uIOR;
            
            // Refract with edge-localized strength
            vec3 refracted = refract(incident, normal, 1.0 / mix(1.0, ior, finalEffect));
            
            // Map refracted vector back to 2D UV
            vec2 uvRefracted = uv + refracted.xy * 0.5;
            
            // Sample texture
            vec4 refractedColor = texture2D(iChannel0, uvRefracted);
            
            // Subtle blur for "glass" look - quality-aware sampling
            float dispersion = mix(uBaseDispersion, uHoverDispersion, iHovered) * 0.6;
            vec4 blurColor = vec4(0.0);
            float total = 0.0;
            
            if (finalEffect > 0.05 && uQuality > 0.0) {
                float sampleRadius = dispersion * edgeFactor / iResolution.x;
                float angleStep = uQuality > 1.5 ? 0.7854 : (uQuality > 0.5 ? 1.5708 : 3.14159);
                float maxRad = uQuality > 1.5 ? 2.0 : 1.0;
                for (float angle = 0.0; angle < 6.28318; angle += 0.7854) {
                    if (angle > 0.0 && angleStep > 0.7854 + 0.01 && mod(angle, angleStep) > 0.01) continue;
                    for (float rad = 1.0; rad <= 2.0; rad += 1.0) {
                        if (rad > maxRad) continue;
                        vec2 offset = vec2(cos(angle), sin(angle)) * sampleRadius * rad;
                        blurColor += texture2D(iChannel0, uvRefracted + offset);
                        total += 1.0;
                    }
                }
                if (total > 0.0) blurColor /= total;
            }
            
            // Get original clear image for center
            vec4 clearColor = texture2D(iChannel0, uv);
            
            // Calculate angle from center for lighting
            float angle = atan(toCenter.y, toCenter.x);
            
            // Subtle shine effect on edges
            float highlightMask = mix(0.3, 1.0, iHighlight);
            float shine = pow(edgeFactor, 2.5) * uShineStrength * effectStrength * highlightMask;
            
            // Neutral shine color
            vec3 shineColor = vec3(shine);
            
            // Combine: Refraction + Blur + Shine
            vec4 glassColor = mix(refractedColor, blurColor, 0.35 * edgeFactor);
            glassColor.rgb += shineColor;
            
            // Final composite
            vec4 finalColor = mix(clearColor, glassColor, edgeFactor * effectStrength);
            
            // Subtle 3D lighting
            float highlight = pow(max(0.0, cos(angle - 2.09)), 4.0) * uLightingIntensity * 0.7;
            float shadow = pow(max(0.0, cos(angle - (-1.05))), 2.0) * uLightingIntensity * 0.6;
            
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
            baseStrength: gl.getUniformLocation(program, "uBaseStrength"),
            hoverBoost: gl.getUniformLocation(program, "uHoverBoost"),
            innerRadius: gl.getUniformLocation(program, "uInnerRadius"),
            outerRadius: gl.getUniformLocation(program, "uOuterRadius"),
            baseDispersion: gl.getUniformLocation(program, "uBaseDispersion"),
            hoverDispersion: gl.getUniformLocation(program, "uHoverDispersion"),
            ior: gl.getUniformLocation(program, "uIOR"),
            shineStrength: gl.getUniformLocation(program, "uShineStrength"),
            lightingIntensity: gl.getUniformLocation(
                program,
                "uLightingIntensity",
            ),
            quality: gl.getUniformLocation(program, "uQuality"),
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
        };
        img.src = imageSrc;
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

        // Skip rendering if not visible
        if (!isVisible || !visible) {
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

        // Glass Settings Uniforms
        const gs = glassSettings.values;
        gl.uniform1f(uniforms.baseStrength, gs.baseStrength);
        gl.uniform1f(uniforms.hoverBoost, gs.hoverBoost);
        gl.uniform1f(uniforms.innerRadius, gs.innerRadius);
        gl.uniform1f(uniforms.outerRadius, gs.outerRadius);
        gl.uniform1f(uniforms.baseDispersion, gs.baseDispersion);
        gl.uniform1f(uniforms.hoverDispersion, gs.hoverDispersion);
        gl.uniform1f(
            uniforms.ior,
            (gs.refractionIOR_R + gs.refractionIOR_G + gs.refractionIOR_B) / 3,
        );
        gl.uniform1f(uniforms.shineStrength, gs.shineStrength);
        gl.uniform1f(uniforms.lightingIntensity, gs.lightingIntensity);
        // Quality: 0=off, 1=low, 2=medium, 3=high
        const qualityValue = resolvedQuality === 'high' ? 3.0 : resolvedQuality === 'medium' ? 2.0 : resolvedQuality === 'low' ? 1.0 : 0.0;
        gl.uniform1f(uniforms.quality, qualityValue);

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
            loadTexture();
        }
    });

    // Control canvas opacity from parent via visible prop
    $effect(() => {
        canvasOpacity = visible ? 1 : 0;
    });
</script>

<div class="liquid-glass-container" bind:this={container}>
    <canvas
        bind:this={canvas}
        class="liquid-glass-canvas"
        style="opacity: {canvasOpacity};"
    ></canvas>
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
        pointer-events: none;
    }

    .liquid-glass-canvas {
        display: block;
        border-radius: 50%;
        overflow: hidden;
        transition: opacity 150ms ease-out;
    }
</style>
