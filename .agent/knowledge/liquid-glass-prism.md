# Liquid Glass Prism Effect (v2.0)

> **Port note.** The code samples and file names below are Svelte, from the original SvelteKit site,
> and are kept as a description of the technique. In the Next.js version the shared glass pipeline is
> `src/lib/webgl/` (shaders, multi-pass renderer, blur), each page's scene code is under
> `src/features/<page>/`, shared chrome is in `src/components/`, and `static/` is `public/`.

A high-performance WebGL-based liquid glass effect with physical spectral dispersion (chromatic aberration), refraction, 3D directional lighting, and smooth image morphing/crossfading.

## Features

- **Physical Refraction**: Calculates 3D surface normals for a sphere to simulate realistic bending of light.
- **Spectral Dispersion (Prism Effect)**: Uses different Indices of Refraction (IOR) for Red, Green, and Blue channels for rainbow edges.
- **Frosted Blur with Quality Scaling**: Samples the background with varying dispersion.
    - **High**: 8 samples (chromatic)
    - **Medium**: 4 samples (chromatic)
    - **Low**: 2 samples (monochromatic/fast)
    - **Auto**: Adapts to device capabilities via `mobilePerformance`.
- **Image Morphing/Crossfading**: Smoothly transitions between images using dual-texture mixing in the shader (`iChannel0` and `iChannel1`) with aspect ratio correction.
- **3D Directional Lighting**:
    - **11 o'clock Glow**: Upper-left specular highlight.
    - **5 o'clock Shadow**: Lower-right shadow for depth.
- **Aspect Ratio Correction**: Ensures textures are properly scaled within the circular viewing area regardless of original dimensions.
- **Hover Transitions**: Smooth interpolation of intensity, yellow hover tint, and dispersion.
- **Performance Optimizations**:
    - **IntersectionObserver**: Pauses rendering when off-screen.
    - **DPI Limiting**: Capped at 1.5x (or lower via `mobilePerformance`) on mobile to reduce pixel throughput.
    - **Early Discard**: Pixels outside the circular radius are discarded immediately.
    - **Dyanmic Shader Quality**: Reduces loop iterations based on quality setting.

## Implementation

### Component Code (`LiquidGlass.svelte`)

This component handles the WebGL context, shader compilation, and reactive prop updates.

```svelte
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
        // Effect tuning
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

    // ... (State variables: container, canvas, gl, program, texture, textureOld, etc.)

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
        uniform sampler2D iChannel0; // New Texture
        uniform sampler2D iChannel1; // Old Texture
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
            vec2 uv = vec2(gl_FragCoord.x, iResolution.y - gl_FragCoord.y) / iResolution.xy;
            vec2 center = vec2(0.5, 0.5);
            vec2 toCenter = uv - center;
            float dist = length(toCenter);

            if (dist > uMaskRadius) discard;
            
            // 3D Normal
            float z = sqrt(max(0.0, uMaskRadius*uMaskRadius - dist*dist));
            vec3 normal = normalize(vec3(toCenter, z));
            vec3 incident = vec3(0.0, 0.0, -1.0);
            
            // Effect Strength
            float effectStrength = (uBaseStrength + uHoverBoost * iHovered) * uTransition;
            float edgeFactor = smoothstep(uInnerRadius, uOuterRadius, dist);
            edgeFactor = pow(edgeFactor, 0.6);
            float finalEffect = edgeFactor * effectStrength;
            
            // Refraction (Spectral)
            vec3 refractR = refract(incident, normal, 1.0 / mix(1.0, uIOR_R, finalEffect));
            vec3 refractG = refract(incident, normal, 1.0 / mix(1.0, uIOR_G, finalEffect));
            vec3 refractB = refract(incident, normal, 1.0 / mix(1.0, uIOR_B, finalEffect));
            
            // Texture Sampling with Aspect Correction & Crossfade
            vec2 texUVNew = getTexUV(uv, uTextureSize);
            vec2 texUVOld = getTexUV(uv, uTextureSizeOld);
            
            // ... (Calculations for refraction UV offsets with aspect correction) ...

            // Sample & Mix
            vec4 refrNew = ...; // Sample iChannel0
            vec4 refrOld = ...; // Sample iChannel1
            vec4 refractedColor = mix(refrOld, refrNew, uImageMix);
            
            // Blur (Quality Dependent)
            float dispersion = mix(uBaseDispersion, uHoverDispersion, iHovered) * uTransition;
            vec4 blurColor = vec4(0.0);
            if (finalEffect > 0.01 && uQuality > 0.0) {
                 // Loop based on uQuality (angleStep, maxRad)
            }
            
            // Composition
            vec4 clearColor = mix(texture2D(iChannel1, texUVOld), texture2D(iChannel0, texUVNew), uImageMix);
            
            // Shine & Lighting
            float shine = pow(edgeFactor, 3.0) * uShineStrength * effectStrength * mix(0.2, 1.0, iHighlight);
            vec4 glassColor = mix(refractedColor, blurColor, 0.4 * edgeFactor);
            glassColor.rgb += vec3(shine);
            
            vec4 finalColor = mix(clearColor, glassColor, edgeFactor * effectStrength);
            
            // 3D Directional Lighting Overlay
            float angle = atan(toCenter.y, toCenter.x);
            float highlight = pow(max(0.0, cos(angle - 2.09)), 4.0) * uLightingIntensity;
            float shadow = pow(max(0.0, cos(angle - (-1.05))), 2.0) * uLightingIntensity;
            float lightingMask = pow(dist * 2.0, 2.0);
            
            finalColor.rgb += highlight * lightingMask;
            finalColor.rgb -= shadow * lightingMask;
            
            gl_FragColor = finalColor;
        }
    `;

    // ... (initWebGL, loadTexture with crossfade logic, render loop) ...
</script>
```

### Settings & Light Version

- **`glassSettings.svelte.js`**: Stores persistent global settings (IOR, strength, dispersion) allowing real-time tuning across the application.
- **`LiquidGlassLight.svelte`**: A lightweight version for mobile or less prominent elements, using a single IOR (no spectral dispersion) and reduced sampling.

## Usage

```svelte
<LiquidGlass 
    imageSrc={currentImage.src} 
    isHovered={isHovered}
    quality="auto" 
/>
```
