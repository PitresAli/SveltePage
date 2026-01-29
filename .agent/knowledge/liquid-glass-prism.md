# Liquid Glass Prism Effect (Optimized)

A high-performance WebGL-based liquid glass effect with physical spectral dispersion (chromatic aberration), refraction, and 3D directional lighting.

## Features

- **Physical Refraction**: Calculates 3D surface normals for a sphere to simulate realistic bending of light.
- **Spectral Dispersion (Prism Effect)**: Uses different Indices of Refraction (IOR) for Red, Green, and Blue channels for rainbow edges.
- **Frosted Blur (Optimized)**: Samples the background with varying dispersion. Optimized to 8 samples (4 angles × 2 radii) for high performance.
- **3D Directional Lighting**: 
    - **11 o'clock Glow**: Upper-left specular highlight.
    - **5 o'clock Shadow**: Lower-right shadow for depth.
- **Hover Transitions**: Smooth interpolation of intensity and yellow hover tint.
- **Performance Optimizations**:
    - **IntersectionObserver**: Pauses rendering when off-screen.
    - **DPI Limiting**: Capped at 1.5x on mobile to reduce pixel throughput.
    - **Early Discard**: Pixels outside the circular radius are discarded immediately.

## Implementation

### Component Code (`LiquidGlass.svelte`)

```svelte
<script>
    import { onMount, onDestroy } from "svelte";

    let { imageSrc = "", isHovered = false } = $props();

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
        
        void main() {
            // Flip Y coordinate
            vec2 uv = vec2(gl_FragCoord.x, iResolution.y - gl_FragCoord.y) / iResolution.xy;
            
            // Center of the circle
            vec2 center = vec2(0.5, 0.5);
            vec2 toCenter = uv - center;
            float dist = length(toCenter);
            
            // Early discard for performance
            if (dist > 0.5) {
                discard;
            }
            
            // Calculate 3D surface normal
            float radius = 0.5;
            float z = sqrt(max(0.0, radius*radius - dist*dist));
            vec3 normal = normalize(vec3(toCenter, z));
            
            vec3 incident = vec3(0.0, 0.0, -1.0);
            
            // Effect strength
            float baseStrength = 0.7;
            float hoverBoost = 0.35 * iHovered;
            float effectStrength = baseStrength + hoverBoost;
            
            float innerRadius = 0.15;
            float outerRadius = 0.5;
            float edgeFactor = smoothstep(innerRadius, outerRadius, dist);
            float finalEffect = edgeFactor * effectStrength;
            
            // Spectral Dispersion (IOR)
            float iorR = 1.105;
            float iorG = 1.126;
            float iorB = 1.154;
            
            vec3 refractR = refract(incident, normal, 1.0 / mix(1.0, iorR, finalEffect));
            vec3 refractG = refract(incident, normal, 1.0 / mix(1.0, iorG, finalEffect));
            vec3 refractB = refract(incident, normal, 1.0 / mix(1.0, iorB, finalEffect));
            
            vec2 uvR = uv + refractR.xy * 0.5;
            vec2 uvG = uv + refractG.xy * 0.5;
            vec2 uvB = uv + refractB.xy * 0.5;
            
            float r = texture2D(iChannel0, uvR).r;
            float g = texture2D(iChannel0, uvG).g;
            float b = texture2D(iChannel0, uvB).b;
            
            vec4 refractedColor = vec4(r, g, b, 1.0);
            
            // Optimized Blur (8 samples)
            float baseDispersion = 2.1;
            float hoverDispersion = 4.2;
            float dispersion = mix(baseDispersion, hoverDispersion, iHovered);
            
            vec4 blurColor = vec4(0.0);
            float total = 0.0;
            
            if (finalEffect > 0.01) {
                float sampleRadius = dispersion * edgeFactor / iResolution.x;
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
            
            vec4 clearColor = texture2D(iChannel0, uv);
            float angle = atan(toCenter.y, toCenter.x);
            float shine = pow(edgeFactor, 3.0) * 0.28 * effectStrength;
            
            vec3 shineColor = vec3(shine);
            shineColor.r += shine * 0.4 * iHovered;
            shineColor.g += shine * 0.3 * iHovered;
            
            vec4 glassColor = mix(refractedColor, blurColor, 0.4 * edgeFactor);
            glassColor.rgb += shineColor;
            
            vec4 finalColor = mix(clearColor, glassColor, edgeFactor * effectStrength);
            
            // 3D Directional Lighting (Overlay)
            float highlight = pow(max(0.0, cos(angle - 2.09)), 4.0) * 0.42;
            float shadow = pow(max(0.0, cos(angle - (-1.05))), 2.0) * 0.42;
            
            float lightingMask = pow(dist * 2.0, 2.0); 
            finalColor.rgb += highlight * lightingMask;
            finalColor.rgb -= shadow * lightingMask;
            
            gl_FragColor = finalColor;
        }
    `;

    function createShader(type, source) {
        /* Standard shader creation boilerplate */
    }

    function initWebGL() {
        /* Standard WebGL setup */
    }

    function loadTexture() {
        /* Standard texture loading */
    }

    function render() {
        if (!gl || !isInitialized) {
            animationId = requestAnimationFrame(render);
            return;
        }

        const currentTime = (performance.now() - startTime) / 1000;
        const targetHover = isHovered ? 1.0 : 0.0;
        hoverValue += (targetHover - hoverValue) * 0.08;

        if (!isVisible) {
            animationId = requestAnimationFrame(render);
            return;
        }

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.uniform3f(uniforms.resolution, canvas.width, canvas.height, 1.0);
        gl.uniform1f(uniforms.hovered, hoverValue);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniforms.texture, 0);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        animationId = requestAnimationFrame(render);
    }

    /* handleResize with DPI limiting ... */

    /* onMount with IntersectionObserver ... */
</script>

<div class="liquid-glass-container" bind:this={container}>
    <canvas bind:this={canvas} class="liquid-glass-canvas" onmousemove={handleMouseMove}></canvas>
</div>

<style>
    /* Absolute filling and circular radius ... */
</style>
```

## Usage

```svelte
<div class="w-64 h-64">
    <LiquidGlass imageSrc={item.src} isHovered={active} />
</div>
```
