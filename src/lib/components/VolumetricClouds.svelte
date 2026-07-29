<script>
    import { onMount, onDestroy } from "svelte";
    import { cloudSettings } from "$lib/cloudSettings.svelte.js";

    let canvas = $state();
    let animationId;
    let glRef = null;
    let programRef = null;
    let uniformsRef = {};

    const s = cloudSettings.values;

    onMount(() => {
        if (!canvas) return;

        const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
        if (!gl) {
            console.error("WebGL2 not supported");
            return;
        }
        glRef = gl;

        // --- Shaders ---
        const vertSrc = `#version 300 es
        in vec2 a_position;
        out vec2 v_uv;
        void main() {
            v_uv = a_position * 0.5 + 0.5;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }`;

        const fragSrc = `#version 300 es
        precision highp float;

        uniform vec2 u_resolution;
        uniform float u_time;

        uniform vec3 u_cameraPos;
        uniform float u_cameraSpeed;
        uniform float u_fov;
        uniform float u_cameraRotX;
        uniform float u_cameraRotY;
        uniform float u_cameraRotZ;
        uniform float u_lensDistortion;

        // Sky
        uniform vec3 u_skyTop;
        uniform vec3 u_skyHorizon;
        uniform float u_horizonBlend;
        uniform float u_horizonOffset;

        // Sun
        uniform float u_sunAngle;
        uniform float u_sunSpeed;
        uniform float u_sunElevation;
        uniform float u_sunRadius;
        uniform float u_sunGlowPower;
        uniform float u_sunGlowIntensity;
        uniform float u_sunDiskPower;
        uniform float u_sunDiskIntensity;

        // Light
        uniform vec3 u_lightColor;
        uniform float u_lightAbsorption;
        uniform int u_lightSteps;
        uniform float u_lightStepSize;

        // Ambient & Cloud Color
        uniform vec3 u_ambientColor;
        uniform float u_ambientIntensity;
        uniform vec3 u_cloudBaseColor;
        uniform vec3 u_cloudTopColor;
        uniform float u_bottomDarkening;

        // Cloud Shape & Weather
        uniform float u_baseScale;
        uniform float u_detailScale;
        uniform float u_detailAmount;
        uniform float u_densityScale;
        uniform float u_thresholdMin;
        uniform float u_thresholdMax;
        
        // Turret detail (cauliflower tops)
        uniform float u_turretScale;
        uniform float u_turretAmount;
        uniform float u_turretStart;
        uniform float u_turretSharpness;
        
        uniform float u_weatherScale;
        uniform float u_weatherDensity;
        uniform float u_cloudTypeVariance;
        uniform float u_anvilAmount;

        // Stylized FX
        uniform float u_styleBanding;
        uniform float u_styleBandingSteps;
        uniform float u_styleChromaticAb;

        // Cloud Placement
        uniform float u_cloudHeight;
        uniform float u_cloudHeightFalloff;

        // Wind
        uniform vec3 u_wind;

        // Scattering
        uniform float u_phaseG1;
        uniform float u_phaseG2;
        uniform float u_phaseMix;
        uniform float u_directLightMul;
        uniform float u_powderStrength;

        // Raymarching
        uniform int u_steps;
        uniform float u_maxDistance;

        // Tone mapping
        uniform float u_exposure;
        uniform float u_gamma;

        // Liquid FX
        uniform float u_liquidFilter;
        uniform float u_liquidStrength;
        uniform float u_liquidScale;
        uniform float u_liquidSpeed;
        uniform float u_liquidComplexity;

        in vec2 v_uv;
        out vec4 fragColor;

        // ---- Noise ----
        float hash(vec3 p) {
            p = fract(p * vec3(0.1031, 0.1030, 0.0973));
            p += dot(p, p.yxz + 33.33);
            return fract((p.x + p.y) * p.z);
        }

        float noise(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
                mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                    mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                    mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
                f.z
            );
        }

        float fbm(vec3 p) {
            float v = 0.0;
            float a = 0.5;
            float f = 1.0;
            for (int i = 0; i < 5; i++) {
                v += a * noise(p * f);
                f *= 2.0;
                a *= 0.5;
            }
            return v;
        }

        float cloudDensity(vec3 p, out float cloudType, out float heightFraction) {
            vec3 wind = u_wind * u_time;
            
            // 1. Evaluate Weather Map (2D)
            vec2 weatherPos = p.xz * u_weatherScale + wind.xz * 0.5;
            float weather = fbm(vec3(weatherPos.x, 0.0, weatherPos.y));
            cloudType = clamp(weather * u_cloudTypeVariance, 0.0, 1.0);
            
            // Height fraction (0.0 at bottom of layer, 1.0 at top)
            float h = (p.y - u_cloudHeight) / u_cloudHeightFalloff;
            heightFraction = clamp(h, 0.0, 1.0);
            
            // 2. Height envelope (Nubis-style)
            float bottomFade = smoothstep(-0.2, 0.2, h);
            float topFade = smoothstep(1.2 + cloudType * 0.5, 0.6 + cloudType * 0.8, h);
            float anvil = smoothstep(0.6, 0.9, h) * u_anvilAmount * cloudType;
            topFade *= (1.0 - anvil);
            float heightFade = bottomFade * topFade;
            
            // 3. Base large-scale cloud structure
            float baseNoise = fbm(p * u_baseScale + wind);
            float localCoverage = u_thresholdMin - (weather * u_weatherDensity - 0.5) * 0.2;
            float coverage = localCoverage + (1.0 - heightFade) * u_thresholdMax;
            float density = baseNoise - coverage;
            
            if (density > 0.0) {
                // 4. Detail erosion — ZERO at the bottom, MAXIMUM at the top
                // This creates smooth grey undersides and fractal tops
                float detailMask = smoothstep(0.1, 0.6, h);  // no detail below 10%, full above 60%
                float detailNoise = fbm(p * u_detailScale + wind * 2.0);
                density -= detailNoise * u_detailAmount * detailMask;
                
                // 5. Turret / cauliflower noise — only at the very top
                // These are the small puffy bumps that pop against the blue sky
                float turretMask = smoothstep(u_turretStart, u_turretStart + 0.2, h);
                turretMask = pow(turretMask, u_turretSharpness);
                if (turretMask > 0.01) {
                    // Use a different coordinate offset so turrets don't align with base noise
                    float turretNoise = fbm(p * u_turretScale + wind * 3.0 + vec3(17.3, 5.7, 11.1));
                    // Turrets ADD density at the cloud tops (puffy bumps)
                    density += turretNoise * u_turretAmount * turretMask;
                    // Also subtract some to carve cauliflower crevices
                    float creviceNoise = fbm(p * u_turretScale * 2.0 + wind * 4.0 + vec3(31.7, 23.1, 7.3));
                    density -= creviceNoise * u_turretAmount * 0.4 * turretMask;
                }
            }
            
            return max(0.0, density);
        }

        float beer(float d) { return exp(-d); }

        float henyeyGreenstein(float cosTheta, float g) {
            float g2 = g * g;
            return (1.0 - g2) / (4.0 * 3.14159 * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
        }

        void main() {
            vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

            // Lens distortion (Pincushion/Barrel)
            float r2 = dot(uv, uv);
            float f = 1.0 + r2 * u_lensDistortion;
            uv *= f;

            // Camera
            vec3 ro = u_cameraPos + vec3(0.0, 0.0, u_time * u_cameraSpeed);
            vec3 rd = normalize(vec3(uv.x / u_fov, uv.y / u_fov, 1.0));

            // Apply 3D rotation (X, Y, Z)
            float cx = cos(u_cameraRotX); float sx = sin(u_cameraRotX);
            float cy = cos(u_cameraRotY); float sy = sin(u_cameraRotY);
            float cz = cos(u_cameraRotZ); float sz = sin(u_cameraRotZ);
            
            // X rot
            rd = vec3(rd.x, cx*rd.y - sx*rd.z, sx*rd.y + cx*rd.z);
            // Y rot
            rd = vec3(cy*rd.x + sy*rd.z, rd.y, -sy*rd.x + cy*rd.z);
            // Z rot
            rd = vec3(cz*rd.x - sz*rd.y, sz*rd.x + cz*rd.y, rd.z);

            // Liquid FX (Applied in 3D space to match the generated panorama)
            if (u_liquidFilter > 0.5) {
                vec3 n_rd = rd * u_liquidScale;
                float n1 = fbm(n_rd + u_time * u_liquidSpeed * 0.5);
                float n2 = fbm(n_rd - u_time * u_liquidSpeed * 0.3 + vec3(100.0));
                float n3 = fbm(n_rd + u_time * u_liquidSpeed * 0.2 + vec3(-50.0));
                vec3 warp = vec3(n1, n2, n3) * 2.0 - 1.0;
                
                if (u_liquidComplexity > 1.0) {
                    float n4 = fbm(n_rd + warp * u_liquidComplexity);
                    float n5 = fbm(n_rd - warp * u_liquidComplexity + vec3(100.0));
                    float n6 = fbm(n_rd + warp * u_liquidComplexity + vec3(-50.0));
                    warp += vec3(n4, n5, n6) * 2.0 - 1.0;
                }
                rd = normalize(rd + warp * u_liquidStrength * 0.5);
            }

            // Sun
            float sa = u_sunAngle + u_time * u_sunSpeed;
            vec3 sunDir = normalize(vec3(cos(sa) * u_sunRadius, u_sunElevation, sin(sa) * u_sunRadius));
            float cosTheta = dot(rd, sunDir);

            // Compute sky color with guaranteed true top color at zenith
            float y = clamp((rd.y - u_horizonOffset) / (1.0 - u_horizonOffset), 0.0, 1.0);
            float horizon = clamp(pow(1.0 - y, u_horizonBlend * 3.0), 0.0, 1.0);
            vec3 skyColor = mix(u_skyTop, u_skyHorizon, horizon);
            skyColor += u_lightColor * pow(max(0.0, cosTheta), u_sunGlowPower) * u_sunGlowIntensity;
            skyColor += u_lightColor * pow(max(0.0, cosTheta), u_sunDiskPower) * u_sunDiskIntensity;

            // Raymarch
            vec3 color = vec3(0.0);
            float transmittance = 1.0;
            float stepSize = u_maxDistance / float(u_steps);
            // Use seamless 3D noise based on ray direction to prevent seams at the edges and poles
            float noise = fract(sin(dot(rd, vec3(12.9898, 78.233, 54.53))) * 43758.5453);
            float t = stepSize * noise;

            for (int i = 0; i < 128; i++) {
                if (i >= u_steps) break;
                if (transmittance < 0.01) break;

                vec3 p = ro + rd * t;
                
                float cType, hFrac;
                float density = cloudDensity(p, cType, hFrac) * u_densityScale;

                if (density > 0.001) {
                    // Light march
                    float lightDensity = 0.0;
                    for (int j = 0; j < 8; j++) {
                        if (j >= u_lightSteps) break;
                        vec3 lp = p + sunDir * u_lightStepSize * float(j + 1);
                        float dummy1, dummy2;
                        lightDensity += cloudDensity(lp, dummy1, dummy2) * u_densityScale;
                    }

                    float lightT = beer(lightDensity * u_lightAbsorption);

                    float phase = mix(
                        henyeyGreenstein(cosTheta, u_phaseG1),
                        henyeyGreenstein(cosTheta, u_phaseG2),
                        u_phaseMix
                    );

                    // Vertical color gradient with bottom darkening
                    float hClamped = clamp(hFrac, 0.0, 1.0);
                    vec3 localCloudColor = mix(u_cloudBaseColor, u_cloudTopColor, hClamped);
                    
                    // Bottom darkening: the underside is in shadow from the cloud mass above.
                    float bottomShadow = mix(1.0 - u_bottomDarkening, 1.0, smoothstep(0.0, 0.5, hClamped));
                    
                    // Shadow color: darker diffuse ambient for more punchy contrast
                    vec3 shadowColor = u_ambientColor * u_ambientIntensity * localCloudColor * bottomShadow * 0.3;
                    
                    // Highlight color: massive HDR boost for the sun-lit tops
                    float hdrBoost = mix(0.4, 5.0, pow(hClamped, 1.5));
                    vec3 highlightColor = u_lightColor * phase * u_directLightMul * localCloudColor * hdrBoost;
                    
                    // Blend
                    vec3 cloudColor = shadowColor + highlightColor * lightT * bottomShadow;

                    // Powder effect (silver lining on edges, strongest at top)
                    float powder = 1.0 - exp(-density * u_powderStrength);
                    cloudColor *= mix(vec3(1.0), u_lightColor * 2.0, powder * lightT * hClamped);

                    float sampleT = beer(density * stepSize * 3.0);
                    color += cloudColor * density * stepSize * transmittance;
                    transmittance *= sampleT;
                }

                t += stepSize;
            }

            // Mix background sky color behind the clouds
            color += skyColor * transmittance;

            // Stylized FX: Banding / Posterization
            if (u_styleBanding > 0.5) {
                color = floor(color * u_styleBandingSteps) / u_styleBandingSteps;
            }

            // Stylized FX: Chromatic Aberration
            // Only visible if slider > 0. Shifts R and B channels radially.
            if (u_styleChromaticAb > 0.0) {
                // To do this perfectly we need multi-pass, but we can do a cheap color-space shift
                // We'll just fake it by shifting the red and blue channels slightly towards the edges
                float rShift = length(uv) * u_styleChromaticAb;
                // This isn't true chromatic aberration (since we already raymarched),
                // but we can fake color separation at the composite step
                color.r *= (1.0 + rShift);
                color.b *= (1.0 - rShift);
            }

            // Exposure + Reinhard + Gamma
            color *= u_exposure;
            color = color / (color + vec3(1.0));
            color = pow(color, vec3(1.0 / u_gamma));

            fragColor = vec4(color, 1.0);
        }`;

        // Compile
        function compileShader(src, type) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, src);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                console.error("Shader compile error:", gl.getShaderInfoLog(shader));
                gl.deleteShader(shader);
                return null;
            }
            return shader;
        }

        const vert = compileShader(vertSrc, gl.VERTEX_SHADER);
        const frag = compileShader(fragSrc, gl.FRAGMENT_SHADER);
        if (!vert || !frag) return;

        const program = gl.createProgram();
        gl.attachShader(program, vert);
        gl.attachShader(program, frag);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error("Program link error:", gl.getProgramInfoLog(program));
            return;
        }
        programRef = program;

        // Quad
        const quadVerts = new Float32Array([-1,-1, 1,-1, -1,1, 1,1]);
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
        const posLoc = gl.getAttribLocation(program, "a_position");
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        // Cache all uniform locations
        gl.useProgram(program);
        const uNames = [
            "u_resolution", "u_time",
            "u_cameraPos", "u_cameraSpeed", "u_fov", "u_cameraRotX", "u_cameraRotY", "u_cameraRotZ", "u_lensDistortion",
            "u_skyTop", "u_skyHorizon", "u_horizonBlend", "u_horizonOffset",
            "u_sunAngle", "u_sunSpeed", "u_sunElevation", "u_sunRadius",
            "u_sunGlowPower", "u_sunGlowIntensity", "u_sunDiskPower", "u_sunDiskIntensity",
            "u_lightColor", "u_lightAbsorption", "u_lightSteps", "u_lightStepSize",
            "u_ambientColor", "u_ambientIntensity", "u_cloudBaseColor", "u_cloudTopColor", "u_bottomDarkening",
            "u_baseScale", "u_detailScale", "u_detailAmount", "u_densityScale",
            "u_thresholdMin", "u_thresholdMax",
            "u_turretScale", "u_turretAmount", "u_turretStart", "u_turretSharpness",
            "u_weatherScale", "u_weatherDensity", "u_cloudTypeVariance", "u_anvilAmount",
            "u_styleBanding", "u_styleBandingSteps", "u_styleChromaticAb",
            "u_liquidFilter", "u_liquidStrength", "u_liquidScale", "u_liquidSpeed", "u_liquidComplexity",
            "u_cloudHeight", "u_cloudHeightFalloff",
            "u_wind",
            "u_phaseG1", "u_phaseG2", "u_phaseMix", "u_directLightMul", "u_powderStrength",
            "u_steps", "u_maxDistance",
            "u_exposure", "u_gamma",
        ];
        const u = {};
        for (const name of uNames) {
            u[name] = gl.getUniformLocation(program, name);
        }
        uniformsRef = u;

        // Resize
        function resize() {
            const dpr = Math.min(window.devicePixelRatio, 2) * s.dprScale;
            const w = window.innerWidth;
            const h = window.innerHeight;
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
            canvas.style.width = w + "px";
            canvas.style.height = h + "px";
            gl.viewport(0, 0, canvas.width, canvas.height);
        }
        resize();
        window.addEventListener("resize", resize);

        // Track dprScale changes for resize
        let lastDpr = s.dprScale;

        const startTime = performance.now();
        let timeoutId = null;
        let lastTime = performance.now();
        let lensTimer = 0;
        let introLensTime = 0;
        let introFinished = false;
        if (s.enableLensDistortion) {
            s.lensDistortion = 0;
        }

        function render() {
            // Check if dprScale changed
            if (s.dprScale !== lastDpr) {
                lastDpr = s.dprScale;
                resize();
            }

            const nowTime = performance.now();
            const deltaTime = (nowTime - lastTime) / 1000.0;
            lastTime = nowTime;

            if (s.autoRotateX) {
                s.cameraRotX = (s.cameraRotX + s.autoRotateSpeedX * deltaTime) % 6.283185;
            }
            if (s.autoRotateY) {
                s.cameraRotY = (s.cameraRotY + s.autoRotateSpeedY * deltaTime) % 6.283185;
            }

            if (s.enableLensDistortion) {
                if (!introFinished) {
                    introLensTime += deltaTime;
                    let targetMax = s.autoLensMax ?? 20;
                    if (introLensTime < 2.0) {
                        let progress = introLensTime / 2.0;
                        let ease = (1 - Math.cos(progress * Math.PI)) / 2;
                        s.lensDistortion = ease * targetMax;
                    } else {
                        introFinished = true;
                        s.lensDistortion = targetMax;
                        let hold = Math.max(0, s.autoLensHold ?? 9);
                        let trans = Math.max(0.01, s.autoLensTransition ?? 6.3);
                        lensTimer = hold + trans;
                    }
                } else if (s.autoLensDistortion) {
                    let hold = Math.max(0, s.autoLensHold);
                    let trans = Math.max(0.01, s.autoLensTransition);
                    let cycle = 2 * hold + 2 * trans;
                    lensTimer = (lensTimer + deltaTime) % cycle;

                    let tValue = 0;
                    if (lensTimer < hold) {
                        tValue = 0;
                    } else if (lensTimer < hold + trans) {
                        let progress = (lensTimer - hold) / trans;
                        tValue = (Math.sin((progress - 0.5) * Math.PI) + 1) / 2;
                    } else if (lensTimer < 2 * hold + trans) {
                        tValue = 1;
                    } else {
                        let progress = (lensTimer - (2 * hold + trans)) / trans;
                        tValue = 1.0 - (Math.sin((progress - 0.5) * Math.PI) + 1) / 2;
                    }
                    s.lensDistortion = s.autoLensMin + tValue * (s.autoLensMax - s.autoLensMin);
                }
            }

            const elapsed = (nowTime - startTime) / 1000.0;

            gl.useProgram(program);
            gl.uniform2f(u.u_resolution, canvas.width, canvas.height);
            gl.uniform1f(u.u_time, elapsed);

            // Camera
            gl.uniform3f(u.u_cameraPos, s.cameraPosX, s.cameraPosY, s.cameraPosZ);
            gl.uniform1f(u.u_cameraSpeed, s.cameraSpeed);
            gl.uniform1f(u.u_fov, s.fov);
            gl.uniform1f(u.u_cameraRotX, s.cameraRotX);
            gl.uniform1f(u.u_cameraRotY, s.cameraRotY);
            gl.uniform1f(u.u_cameraRotZ, s.cameraRotZ);
            gl.uniform1f(u.u_lensDistortion, s.enableLensDistortion ? s.lensDistortion : 0.0);

            // Stylized FX
            gl.uniform1f(u.u_styleBanding, s.styleBanding ? 1.0 : 0.0);
            gl.uniform1f(u.u_styleBandingSteps, s.styleBandingSteps);
            gl.uniform1f(u.u_styleChromaticAb, s.styleChromaticAb);

            // Liquid FX
            gl.uniform1f(u.u_liquidFilter, s.liquidFilter ? 1.0 : 0.0);
            gl.uniform1f(u.u_liquidStrength, s.liquidStrength);
            gl.uniform1f(u.u_liquidScale, s.liquidScale);
            gl.uniform1f(u.u_liquidSpeed, s.liquidSpeed);
            gl.uniform1f(u.u_liquidComplexity, s.liquidComplexity);

            // Sky
            gl.uniform3f(u.u_skyTop, s.skyTopR, s.skyTopG, s.skyTopB);
            gl.uniform3f(u.u_skyHorizon, s.skyHorizonR, s.skyHorizonG, s.skyHorizonB);
            gl.uniform1f(u.u_horizonBlend, s.horizonBlend);
            gl.uniform1f(u.u_horizonOffset, s.horizonOffset);

            // Sun
            gl.uniform1f(u.u_sunAngle, s.sunAngle);
            gl.uniform1f(u.u_sunSpeed, s.sunSpeed);
            gl.uniform1f(u.u_sunElevation, s.sunElevation);
            gl.uniform1f(u.u_sunRadius, s.sunRadius);
            gl.uniform1f(u.u_sunGlowPower, s.sunGlowPower);
            gl.uniform1f(u.u_sunGlowIntensity, s.sunGlowIntensity);
            gl.uniform1f(u.u_sunDiskPower, s.sunDiskPower);
            gl.uniform1f(u.u_sunDiskIntensity, s.sunDiskIntensity);

            // Light
            gl.uniform3f(u.u_lightColor, s.lightR, s.lightG, s.lightB);
            gl.uniform1f(u.u_lightAbsorption, s.lightAbsorption);
            gl.uniform1i(u.u_lightSteps, s.lightSteps);
            gl.uniform1f(u.u_lightStepSize, s.lightStepSize);

            // Ambient & Cloud Color
            gl.uniform3f(u.u_ambientColor, s.ambientR, s.ambientG, s.ambientB);
            gl.uniform1f(u.u_ambientIntensity, s.ambientIntensity);
            gl.uniform3f(u.u_cloudBaseColor, s.cloudBaseR, s.cloudBaseG, s.cloudBaseB);
            gl.uniform3f(u.u_cloudTopColor, s.cloudTopR, s.cloudTopG, s.cloudTopB);
            gl.uniform1f(u.u_bottomDarkening, s.bottomDarkening);

            // Cloud Shape & Weather
            gl.uniform1f(u.u_baseScale, s.baseScale);
            gl.uniform1f(u.u_detailScale, s.detailScale);
            gl.uniform1f(u.u_detailAmount, s.detailAmount);
            gl.uniform1f(u.u_densityScale, s.densityScale);
            gl.uniform1f(u.u_thresholdMin, s.thresholdMin);
            gl.uniform1f(u.u_thresholdMax, s.thresholdMax);
            
            gl.uniform1f(u.u_turretScale, s.turretScale);
            gl.uniform1f(u.u_turretAmount, s.turretAmount);
            gl.uniform1f(u.u_turretStart, s.turretStart);
            gl.uniform1f(u.u_turretSharpness, s.turretSharpness);
            
            gl.uniform1f(u.u_weatherScale, s.weatherScale);
            gl.uniform1f(u.u_weatherDensity, s.weatherDensity);
            gl.uniform1f(u.u_cloudTypeVariance, s.cloudTypeVariance);
            gl.uniform1f(u.u_anvilAmount, s.anvilAmount);

            // Cloud Placement
            gl.uniform1f(u.u_cloudHeight, s.cloudHeight);
            gl.uniform1f(u.u_cloudHeightFalloff, s.cloudHeightFalloff);

            // Wind
            gl.uniform3f(u.u_wind, s.windX, s.windY, s.windZ);

            // Scattering
            gl.uniform1f(u.u_phaseG1, s.phaseG1);
            gl.uniform1f(u.u_phaseG2, s.phaseG2);
            gl.uniform1f(u.u_phaseMix, s.phaseMix);
            gl.uniform1f(u.u_directLightMul, s.directLightMul);
            gl.uniform1f(u.u_powderStrength, s.powderStrength);

            // Raymarching
            gl.uniform1i(u.u_steps, s.steps);
            gl.uniform1f(u.u_maxDistance, s.maxDistance);

            // Tone mapping
            gl.uniform1f(u.u_exposure, s.exposure);
            gl.uniform1f(u.u_gamma, s.gamma);

            gl.bindVertexArray(vao);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            // FPS-capped loop: use setTimeout instead of rAF
            const frameInterval = 1000 / Math.max(1, s.targetFps);
            timeoutId = setTimeout(render, frameInterval);
        }

        render();

        return () => {
            window.removeEventListener("resize", resize);
            if (timeoutId) clearTimeout(timeoutId);
            gl.deleteProgram(program);
            gl.deleteShader(vert);
            gl.deleteShader(frag);
            gl.deleteBuffer(vbo);
            gl.deleteVertexArray(vao);
        };
    });

    onDestroy(() => {
        if (typeof timeoutId !== 'undefined' && timeoutId) clearTimeout(timeoutId);
        if (glRef) {
            const loseCtx = glRef.getExtension('WEBGL_lose_context');
            if (loseCtx) loseCtx.loseContext();
            glRef = null;
        }
    });

    /**
     * Renders a full 360-degree equirectangular panorama at maximum quality.
     * Returns a base64 data URL (PNG).
     */
    // Set by the implementation below so the wrapper can always tear the
    // offscreen context down, including when a render throws partway through.
    let panoContext = null;
    let panoBusy = false;

    function releasePanoContext() {
        if (!panoContext) return;
        const { gl, canvas: off } = panoContext;
        panoContext = null;
        try {
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {
            /* context may already be gone */
        }
        // Shrink before dropping the reference: a 4096x2048 surface with
        // preserveDrawingBuffer is ~32MB that would otherwise sit around until GC.
        off.width = 1;
        off.height = 1;
    }

    /**
     * Renders a 360° panorama.
     *
     * Every call builds a throwaway WebGL2 context, and browsers only allow a
     * handful to exist at once — leaking them gets the oldest force-killed, then
     * takes the GPU process with it, after which the browser disables hardware
     * acceleration for good. So the context is released unconditionally here.
     */
    export async function renderPanorama(width = 4096, height = 2048) {
        if (panoBusy) throw new Error('A panorama render is already in progress');
        panoBusy = true;
        try {
            return await renderPanoramaImpl(width, height);
        } finally {
            releasePanoContext();
            panoBusy = false;
        }
    }

    async function renderPanoramaImpl(width = 4096, height = 2048) {
        if (!glRef) throw new Error('WebGL context not available');

        // Create an offscreen canvas for the panorama
        const offCanvas = document.createElement('canvas');
        offCanvas.width = width;
        offCanvas.height = height;
        const gl = offCanvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
        if (!gl) throw new Error('Could not create offscreen WebGL2 context');
        panoContext = { gl, canvas: offCanvas };

        // --- Equirectangular vertex shader ---
        const vertSrc = `#version 300 es
        in vec2 a_position;
        out vec2 v_uv;
        void main() {
            v_uv = a_position * 0.5 + 0.5;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }`;

        // --- Equirectangular fragment shader ---
        // Maps each pixel to a spherical direction, then raymarches the cloud volume
        const fragSrc = `#version 300 es
        precision highp float;

        uniform vec2 u_resolution;
        uniform float u_time;

        uniform vec3 u_cameraPos;
        uniform float u_cameraSpeed;

        // Sky
        uniform vec3 u_skyTop;
        uniform vec3 u_skyHorizon;
        uniform float u_horizonBlend;
        uniform float u_horizonOffset;

        // Sun
        uniform float u_sunAngle;
        uniform float u_sunSpeed;
        uniform float u_sunElevation;
        uniform float u_sunRadius;
        uniform float u_sunGlowPower;
        uniform float u_sunGlowIntensity;
        uniform float u_sunDiskPower;
        uniform float u_sunDiskIntensity;

        // Light
        uniform vec3 u_lightColor;
        uniform float u_lightAbsorption;
        uniform int u_lightSteps;
        uniform float u_lightStepSize;

        // Ambient & Cloud Color
        uniform vec3 u_ambientColor;
        uniform float u_ambientIntensity;
        uniform vec3 u_cloudBaseColor;
        uniform vec3 u_cloudTopColor;
        uniform float u_bottomDarkening;

        // Cloud Shape & Weather
        uniform float u_baseScale;
        uniform float u_detailScale;
        uniform float u_detailAmount;
        uniform float u_densityScale;
        uniform float u_thresholdMin;
        uniform float u_thresholdMax;
        
        // Turret detail
        uniform float u_turretScale;
        uniform float u_turretAmount;
        uniform float u_turretStart;
        uniform float u_turretSharpness;
        
        uniform float u_weatherScale;
        uniform float u_weatherDensity;
        uniform float u_cloudTypeVariance;
        uniform float u_anvilAmount;

        // Stylized FX
        uniform float u_styleBanding;
        uniform float u_styleBandingSteps;
        uniform float u_styleChromaticAb;

        // Cloud Placement
        uniform float u_cloudHeight;
        uniform float u_cloudHeightFalloff;

        // Wind
        uniform vec3 u_wind;

        // Scattering
        uniform float u_phaseG1;
        uniform float u_phaseG2;
        uniform float u_phaseMix;
        uniform float u_directLightMul;
        uniform float u_powderStrength;

        // Raymarching
        uniform int u_steps;
        uniform float u_maxDistance;

        // Tone mapping
        uniform float u_exposure;
        uniform float u_gamma;

        // Liquid FX
        uniform float u_liquidFilter;
        uniform float u_liquidStrength;
        uniform float u_liquidScale;
        uniform float u_liquidSpeed;
        uniform float u_liquidComplexity;

        in vec2 v_uv;
        out vec4 fragColor;

        const float PI = 3.14159265359;
        const float TWO_PI = 6.28318530718;

        // ---- Noise (same as live renderer) ----
        float hash(vec3 p) {
            p = fract(p * vec3(0.1031, 0.1030, 0.0973));
            p += dot(p, p.yxz + 33.33);
            return fract((p.x + p.y) * p.z);
        }

        float noise(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
                mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                    mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                    mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
                f.z
            );
        }

        float fbm(vec3 p) {
            float v = 0.0;
            float a = 0.5;
            float f = 1.0;
            for (int i = 0; i < 5; i++) {
                v += a * noise(p * f);
                f *= 2.0;
                a *= 0.5;
            }
            return v;
        }

        float cloudDensity(vec3 p, out float cloudType, out float heightFraction) {
            vec3 wind = u_wind * u_time;
            vec2 weatherPos = p.xz * u_weatherScale + wind.xz * 0.5;
            float weather = fbm(vec3(weatherPos.x, 0.0, weatherPos.y));
            cloudType = clamp(weather * u_cloudTypeVariance, 0.0, 1.0);
            float h = (p.y - u_cloudHeight) / u_cloudHeightFalloff;
            heightFraction = clamp(h, 0.0, 1.0);
            float bottomFade = smoothstep(-0.2, 0.2, h);
            float topFade = smoothstep(1.2 + cloudType * 0.5, 0.6 + cloudType * 0.8, h);
            float anvil = smoothstep(0.6, 0.9, h) * u_anvilAmount * cloudType;
            topFade *= (1.0 - anvil);
            float heightFade = bottomFade * topFade;
            float baseNoise = fbm(p * u_baseScale + wind);
            float localCoverage = u_thresholdMin - (weather * u_weatherDensity - 0.5) * 0.2;
            float coverage = localCoverage + (1.0 - heightFade) * u_thresholdMax;
            float density = baseNoise - coverage;
            if (density > 0.0) {
                float detailMask = smoothstep(0.1, 0.6, h);
                float detailNoise = fbm(p * u_detailScale + wind * 2.0);
                density -= detailNoise * u_detailAmount * detailMask;
                float turretMask = smoothstep(u_turretStart, u_turretStart + 0.2, h);
                turretMask = pow(turretMask, u_turretSharpness);
                if (turretMask > 0.01) {
                    float turretNoise = fbm(p * u_turretScale + wind * 3.0 + vec3(17.3, 5.7, 11.1));
                    density += turretNoise * u_turretAmount * turretMask;
                    float creviceNoise = fbm(p * u_turretScale * 2.0 + wind * 4.0 + vec3(31.7, 23.1, 7.3));
                    density -= creviceNoise * u_turretAmount * 0.4 * turretMask;
                }
            }
            return max(0.0, density);
        }

        float beer(float d) { return exp(-d); }

        float henyeyGreenstein(float cosTheta, float g) {
            float g2 = g * g;
            return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
        }

        void main() {
            // Map pixel to equirectangular spherical coordinates
            vec2 panoUV = gl_FragCoord.xy / u_resolution;

            float longitude = panoUV.x * TWO_PI - PI;  // -PI to PI
            float latitude = (panoUV.y - 0.5) * PI;     // -PI/2 to PI/2

            // Convert spherical to ray direction
            vec3 rd = vec3(
                cos(latitude) * cos(longitude),
                sin(latitude),
                cos(latitude) * sin(longitude)
            );

            // Liquid FX (Applied in 3D space to prevent seams and pole pinching)
            if (u_liquidFilter > 0.5) {
                vec3 n_rd = rd * u_liquidScale;
                float n1 = fbm(n_rd + u_time * u_liquidSpeed * 0.5);
                float n2 = fbm(n_rd - u_time * u_liquidSpeed * 0.3 + vec3(100.0));
                float n3 = fbm(n_rd + u_time * u_liquidSpeed * 0.2 + vec3(-50.0));
                vec3 warp = vec3(n1, n2, n3) * 2.0 - 1.0;
                
                if (u_liquidComplexity > 1.0) {
                    float n4 = fbm(n_rd + warp * u_liquidComplexity);
                    float n5 = fbm(n_rd - warp * u_liquidComplexity + vec3(100.0));
                    float n6 = fbm(n_rd + warp * u_liquidComplexity + vec3(-50.0));
                    warp += vec3(n4, n5, n6) * 2.0 - 1.0;
                }
                rd = normalize(rd + warp * u_liquidStrength * 0.5);
            }

            // Camera origin
            vec3 ro = u_cameraPos + vec3(0.0, 0.0, u_time * u_cameraSpeed);

            // Sun
            float sa = u_sunAngle + u_time * u_sunSpeed;
            vec3 sunDir = normalize(vec3(cos(sa) * u_sunRadius, u_sunElevation, sin(sa) * u_sunRadius));
            float cosTheta = dot(rd, sunDir);

            // Compute sky color with guaranteed true top color at zenith
            float y = clamp((rd.y - u_horizonOffset) / (1.0 - u_horizonOffset), 0.0, 1.0);
            float horizon = clamp(pow(1.0 - y, u_horizonBlend * 3.0), 0.0, 1.0);
            vec3 skyColor = mix(u_skyTop, u_skyHorizon, horizon);
            skyColor += u_lightColor * pow(max(0.0, cosTheta), u_sunGlowPower) * u_sunGlowIntensity;
            skyColor += u_lightColor * pow(max(0.0, cosTheta), u_sunDiskPower) * u_sunDiskIntensity;

            // Raymarch
            vec3 color = vec3(0.0);
            float transmittance = 1.0;
            float stepSize = u_maxDistance / float(u_steps);
            // Interleaved Gradient Noise (better than white noise for banding)
            float ign = fract(52.9829189 * fract(0.06711056 * gl_FragCoord.x + 0.00583715 * gl_FragCoord.y));
            float t = stepSize * ign;

            for (int i = 0; i < 256; i++) {
                if (i >= u_steps) break;
                if (transmittance < 0.01) break;

                vec3 p = ro + rd * t;
                float cType, hFrac;
                float density = cloudDensity(p, cType, hFrac) * u_densityScale;

                if (density > 0.001) {
                    float lightDensity = 0.0;
                    for (int j = 0; j < 8; j++) {
                        if (j >= u_lightSteps) break;
                        vec3 lp = p + sunDir * u_lightStepSize * float(j + 1);
                        float dummy1, dummy2;
                        lightDensity += cloudDensity(lp, dummy1, dummy2) * u_densityScale;
                    }

                    float lightT = beer(lightDensity * u_lightAbsorption);
                    float phase = mix(
                        henyeyGreenstein(cosTheta, u_phaseG1),
                        henyeyGreenstein(cosTheta, u_phaseG2),
                        u_phaseMix
                    );

                    float hClamped = clamp(hFrac, 0.0, 1.0);
                    vec3 localCloudColor = mix(u_cloudBaseColor, u_cloudTopColor, hClamped);
                    
                    // Bottom darkening
                    float bottomShadow = mix(1.0 - u_bottomDarkening, 1.0, smoothstep(0.0, 0.5, hClamped));
                    
                    // Shadow color: darker diffuse ambient for more punchy contrast
                    vec3 shadowColor = u_ambientColor * u_ambientIntensity * localCloudColor * bottomShadow * 0.3;
                    
                    // Highlight color: massive HDR boost for the sun-lit tops
                    float hdrBoost = mix(0.4, 5.0, pow(hClamped, 1.5));
                    vec3 highlightColor = u_lightColor * phase * u_directLightMul * localCloudColor * hdrBoost;
                    
                    // Blend
                    vec3 cloudColor = shadowColor + highlightColor * lightT * bottomShadow;

                    float powder = 1.0 - exp(-density * u_powderStrength);
                    cloudColor *= mix(vec3(1.0), u_lightColor * 2.0, powder * lightT * hClamped);

                    float sampleT = beer(density * stepSize * 3.0);
                    color += cloudColor * density * stepSize * transmittance;
                    transmittance *= sampleT;
                }
                t += stepSize;
            }

            color += skyColor * transmittance;

            // Stylized FX
            if (u_styleBanding > 0.5) {
                color = floor(color * u_styleBandingSteps) / u_styleBandingSteps;
            }

            // Exposure + Reinhard + Gamma
            color *= u_exposure;
            color = color / (color + vec3(1.0));
            color = pow(color, vec3(1.0 / u_gamma));

            fragColor = vec4(color, 1.0);
        }`;

        function compileShader(src, type) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, src);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                console.error("Pano shader compile error:", gl.getShaderInfoLog(shader));
                gl.deleteShader(shader);
                return null;
            }
            return shader;
        }

        const vert = compileShader(vertSrc, gl.VERTEX_SHADER);
        const frag = compileShader(fragSrc, gl.FRAGMENT_SHADER);
        if (!vert || !frag) throw new Error('Panorama shader compilation failed');

        const program = gl.createProgram();
        gl.attachShader(program, vert);
        gl.attachShader(program, frag);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error('Panorama program link failed: ' + gl.getProgramInfoLog(program));
        }

        // Quad
        const quadVerts = new Float32Array([-1,-1, 1,-1, -1,1, 1,1]);
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
        const posLoc = gl.getAttribLocation(program, "a_position");
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        // Set uniforms
        gl.useProgram(program);
        gl.viewport(0, 0, width, height);

        const uNames = [
            "u_resolution", "u_time",
            "u_cameraPos", "u_cameraSpeed",
            "u_skyTop", "u_skyHorizon", "u_horizonBlend", "u_horizonOffset",
            "u_sunAngle", "u_sunSpeed", "u_sunElevation", "u_sunRadius",
            "u_sunGlowPower", "u_sunGlowIntensity", "u_sunDiskPower", "u_sunDiskIntensity",
            "u_lightColor", "u_lightAbsorption", "u_lightSteps", "u_lightStepSize",
            "u_ambientColor", "u_ambientIntensity", "u_cloudBaseColor", "u_cloudTopColor", "u_bottomDarkening",
            "u_baseScale", "u_detailScale", "u_detailAmount", "u_densityScale",
            "u_thresholdMin", "u_thresholdMax",
            "u_turretScale", "u_turretAmount", "u_turretStart", "u_turretSharpness",
            "u_weatherScale", "u_weatherDensity", "u_cloudTypeVariance", "u_anvilAmount",
            "u_styleBanding", "u_styleBandingSteps", "u_styleChromaticAb",
            "u_liquidFilter", "u_liquidStrength", "u_liquidScale", "u_liquidSpeed", "u_liquidComplexity",
            "u_cloudHeight", "u_cloudHeightFalloff",
            "u_wind",
            "u_phaseG1", "u_phaseG2", "u_phaseMix", "u_directLightMul", "u_powderStrength",
            "u_steps", "u_maxDistance",
            "u_exposure", "u_gamma",
        ];
        const u = {};
        for (const name of uNames) {
            u[name] = gl.getUniformLocation(program, name);
        }

        // Use max quality settings for the render
        gl.uniform2f(u.u_resolution, width, height);
        gl.uniform1f(u.u_time, 0.0); // frozen time for static panorama

        gl.uniform3f(u.u_cameraPos, s.cameraPosX, s.cameraPosY, s.cameraPosZ);
        gl.uniform1f(u.u_cameraSpeed, 0.0); // no drift in panorama
        gl.uniform1f(u.u_cameraRotX, s.cameraRotX);

        // Sky
        gl.uniform3f(u.u_skyTop, s.skyTopR, s.skyTopG, s.skyTopB);
        gl.uniform3f(u.u_skyHorizon, s.skyHorizonR, s.skyHorizonG, s.skyHorizonB);
        gl.uniform1f(u.u_horizonBlend, s.horizonBlend);
        gl.uniform1f(u.u_horizonOffset, s.horizonOffset);

        // Sun
        gl.uniform1f(u.u_sunAngle, s.sunAngle);
        gl.uniform1f(u.u_sunSpeed, 0.0);
        gl.uniform1f(u.u_sunElevation, s.sunElevation);
        gl.uniform1f(u.u_sunRadius, s.sunRadius);
        gl.uniform1f(u.u_sunGlowPower, s.sunGlowPower);
        gl.uniform1f(u.u_sunGlowIntensity, s.sunGlowIntensity);
        gl.uniform1f(u.u_sunDiskPower, s.sunDiskPower);
        gl.uniform1f(u.u_sunDiskIntensity, s.sunDiskIntensity);

        // Light
        gl.uniform3f(u.u_lightColor, s.lightR, s.lightG, s.lightB);
        gl.uniform1f(u.u_lightAbsorption, s.lightAbsorption);
        gl.uniform1i(u.u_lightSteps, s.lightSteps);
        gl.uniform1f(u.u_lightStepSize, s.lightStepSize);

        // Ambient & Cloud Color
        gl.uniform3f(u.u_ambientColor, s.ambientR, s.ambientG, s.ambientB);
        gl.uniform1f(u.u_ambientIntensity, s.ambientIntensity);
        gl.uniform3f(u.u_cloudBaseColor, s.cloudBaseR, s.cloudBaseG, s.cloudBaseB);
        gl.uniform3f(u.u_cloudTopColor, s.cloudTopR, s.cloudTopG, s.cloudTopB);
        gl.uniform1f(u.u_bottomDarkening, s.bottomDarkening);

        // Cloud Shape & Weather
        gl.uniform1f(u.u_baseScale, s.baseScale);
        gl.uniform1f(u.u_detailScale, s.detailScale);
        gl.uniform1f(u.u_detailAmount, s.detailAmount);
        gl.uniform1f(u.u_densityScale, s.densityScale);
        gl.uniform1f(u.u_thresholdMin, s.thresholdMin);
        gl.uniform1f(u.u_thresholdMax, s.thresholdMax);
        
        gl.uniform1f(u.u_turretScale, s.turretScale);
        gl.uniform1f(u.u_turretAmount, s.turretAmount);
        gl.uniform1f(u.u_turretStart, s.turretStart);
        gl.uniform1f(u.u_turretSharpness, s.turretSharpness);
        
        gl.uniform1f(u.u_weatherScale, s.weatherScale);
        gl.uniform1f(u.u_weatherDensity, s.weatherDensity);
        gl.uniform1f(u.u_cloudTypeVariance, s.cloudTypeVariance);
        gl.uniform1f(u.u_anvilAmount, s.anvilAmount);

        // Stylized FX
        gl.uniform1f(u.u_styleBanding, s.styleBanding ? 1.0 : 0.0);
        gl.uniform1f(u.u_styleBandingSteps, s.styleBandingSteps);
        gl.uniform1f(u.u_styleChromaticAb, 0.0); // no chromatic ab in panorama

        // Liquid FX
        gl.uniform1f(u.u_liquidFilter, s.liquidFilter ? 1.0 : 0.0);
        gl.uniform1f(u.u_liquidStrength, s.liquidStrength);
        gl.uniform1f(u.u_liquidScale, s.liquidScale);
        gl.uniform1f(u.u_liquidSpeed, s.liquidSpeed);
        gl.uniform1f(u.u_liquidComplexity, s.liquidComplexity);

        // Cloud Placement
        gl.uniform1f(u.u_cloudHeight, s.cloudHeight);
        gl.uniform1f(u.u_cloudHeightFalloff, s.cloudHeightFalloff);

        // Wind
        gl.uniform3f(u.u_wind, s.windX, s.windY, s.windZ);

        // Scattering
        gl.uniform1f(u.u_phaseG1, s.phaseG1);
        gl.uniform1f(u.u_phaseG2, s.phaseG2);
        gl.uniform1f(u.u_phaseMix, s.phaseMix);
        gl.uniform1f(u.u_directLightMul, s.directLightMul);
        gl.uniform1f(u.u_powderStrength, s.powderStrength);

        // Max quality for render
        gl.uniform1i(u.u_steps, Math.max(s.steps, 350)); // High step count for panorama quality
        gl.uniform1f(u.u_maxDistance, s.maxDistance); // Keep the exact maxDistance from live view to prevent quality stretching

        // Tone mapping
        gl.uniform1f(u.u_exposure, s.exposure);
        gl.uniform1f(u.u_gamma, s.gamma);

        // Draw
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.finish();

        // Read back
        const dataUrl = offCanvas.toDataURL('image/png');

        // Cleanup
        gl.deleteProgram(program);
        gl.deleteShader(vert);
        gl.deleteShader(frag);
        gl.deleteBuffer(vbo);
        gl.deleteVertexArray(vao);

        return dataUrl;
    }
</script>

<canvas
    bind:this={canvas}
    class="fixed inset-0 z-0"
    style="width: 100vw; height: 100vh;"
></canvas>
