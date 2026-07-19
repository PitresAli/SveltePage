<script>
    import { onMount, onDestroy } from "svelte";
    import { cloudSettings } from "$lib/cloudSettings.svelte.js";

    let canvas = $state();
    let { imageUrl = '' } = $props();

    const s = cloudSettings.values;

    onMount(() => {
        if (!canvas) return;

        const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
        if (!gl) {
            console.error("WebGL2 not supported");
            return;
        }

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
        uniform sampler2D u_panorama;
        uniform float u_rotY;
        uniform float u_rotX;
        uniform float u_rotZ;
        uniform float u_fov;
        uniform float u_lensDistortion;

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

        // ---- Noise for Liquid FX ----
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
            float freq = 1.0;
            for (int i = 0; i < 5; i++) {
                v += a * noise(p * freq);
                freq *= 2.0;
                a *= 0.5;
            }
            return v;
        }

        void main() {
            vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

            // Lens distortion
            float f = 1.0;
            if (u_lensDistortion != 0.0) {
                float r2 = dot(uv, uv);
                f += r2 * u_lensDistortion;
            }
            uv *= f;

            // Create ray direction from screen UV and FOV
            vec3 rd = normalize(vec3(uv.x / u_fov, uv.y / u_fov, 1.0));

            // Apply X rotation (pitch)
            float cx = cos(u_rotX); float sx = sin(u_rotX);
            rd = vec3(rd.x, cx*rd.y - sx*rd.z, sx*rd.y + cx*rd.z);

            // Apply Y rotation (yaw)
            float cy = cos(u_rotY); float sy = sin(u_rotY);
            rd = vec3(cy*rd.x + sy*rd.z, rd.y, -sy*rd.x + cy*rd.z);

            // Apply Z rotation (roll)
            float cz = cos(u_rotZ); float sz = sin(u_rotZ);
            rd = vec3(cz*rd.x - sz*rd.y, sz*rd.x + cz*rd.y, rd.z);

            // Liquid FX — domain warp the 3D ray so it attaches to the world and never tears/pinches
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

            // Convert ray direction to equirectangular UV
            float phi = atan(rd.z, rd.x);    // longitude: -PI to PI
            float theta = asin(rd.y);         // latitude: -PI/2 to PI/2

            vec2 panoUV = vec2(
                phi / TWO_PI + 0.5,
                theta / PI + 0.5
            );

            vec4 color = texture(u_panorama, panoUV);
            fragColor = color;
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

        // Uniforms
        gl.useProgram(program);
        const u = {
            resolution: gl.getUniformLocation(program, "u_resolution"),
            time: gl.getUniformLocation(program, "u_time"),
            panorama: gl.getUniformLocation(program, "u_panorama"),
            rotY: gl.getUniformLocation(program, "u_rotY"),
            rotX: gl.getUniformLocation(program, "u_rotX"),
            rotZ: gl.getUniformLocation(program, "u_rotZ"),
            fov: gl.getUniformLocation(program, "u_fov"),
            lensDistortion: gl.getUniformLocation(program, "u_lensDistortion"),
            liquidFilter: gl.getUniformLocation(program, "u_liquidFilter"),
            liquidStrength: gl.getUniformLocation(program, "u_liquidStrength"),
            liquidScale: gl.getUniformLocation(program, "u_liquidScale"),
            liquidSpeed: gl.getUniformLocation(program, "u_liquidSpeed"),
            liquidComplexity: gl.getUniformLocation(program, "u_liquidComplexity"),
        };

        // Texture
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        // Placeholder 1x1 pixel
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        let currentImageUrl = '';

        function loadImage(url) {
            if (!url || url === currentImageUrl) return;
            currentImageUrl = url;
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
                // Mipmaps cause seams at the wraparound boundary of equirectangular textures
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            };
            img.src = url;
        }

        // Resize
        function resize() {
            const dpr = Math.min(window.devicePixelRatio, 2);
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

        let isDragging = false;
        let lastX = 0;
        let lastY = 0;

        function onPointerDown(e) {
            isDragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            canvas.setPointerCapture(e.pointerId);
        }

        function onPointerMove(e) {
            if (!isDragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;

            // Sensitivities match VolumetricClouds
            s.cameraRotY += dx * 0.005;
            s.cameraRotX = Math.max(-Math.PI/2, Math.min(Math.PI/2, s.cameraRotX + dy * 0.005));
        }

        function onPointerUp(e) {
            isDragging = false;
            canvas.releasePointerCapture(e.pointerId);
        }

        let animId;
        let lastTime = performance.now();
        let lensTimer = 0;
        const startTime = performance.now();

        function render() {
            animId = requestAnimationFrame(render);

            const now = performance.now();
            const dt = (now - lastTime) / 1000;
            lastTime = now;

            // Auto-rotate
            if (s.autoRotateY) {
                s.cameraRotY = (s.cameraRotY + s.autoRotateSpeedY * dt) % 6.283185;
            }
            if (s.autoRotateX) {
                s.cameraRotX = (s.cameraRotX + s.autoRotateSpeedX * dt) % 6.283185;
            }

            // Auto Lens Distortion
            if (s.enableLensDistortion && s.autoLensDistortion) {
                let hold = Math.max(0, s.autoLensHold);
                let trans = Math.max(0.01, s.autoLensTransition);
                let cycle = 2 * hold + 2 * trans;
                lensTimer = (lensTimer + dt) % cycle;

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

            // Check if image changed
            loadImage(imageUrl);

            const elapsed = (now - startTime) / 1000.0;

            gl.useProgram(program);
            gl.uniform2f(u.resolution, canvas.width, canvas.height);
            gl.uniform1f(u.time, elapsed);
            gl.uniform1f(u.rotY, s.cameraRotY);
            gl.uniform1f(u.rotX, s.cameraRotX);
            gl.uniform1f(u.rotZ, s.cameraRotZ);
            gl.uniform1f(u.fov, s.fov);
            gl.uniform1f(u.lensDistortion, s.enableLensDistortion ? s.lensDistortion : 0.0);

            // Liquid FX
            gl.uniform1f(u.liquidFilter, s.liquidFilter ? 1.0 : 0.0);
            gl.uniform1f(u.liquidStrength, s.liquidStrength);
            gl.uniform1f(u.liquidScale, s.liquidScale);
            gl.uniform1f(u.liquidSpeed, s.liquidSpeed);
            gl.uniform1f(u.liquidComplexity, s.liquidComplexity);

            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.uniform1i(u.panorama, 0);

            gl.bindVertexArray(vao);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        render();

        return () => {
            window.removeEventListener("resize", resize);
            if (animId) cancelAnimationFrame(animId);
            gl.deleteTexture(texture);
            gl.deleteProgram(program);
            gl.deleteShader(vert);
            gl.deleteShader(frag);
            gl.deleteBuffer(vbo);
            gl.deleteVertexArray(vao);
            
            // Force immediate WebGL context release
            const loseCtx = gl.getExtension('WEBGL_lose_context');
            if (loseCtx) loseCtx.loseContext();
        };
    });
</script>

<canvas
    bind:this={canvas}
    class="fixed inset-0 z-0"
    style="width: 100vw; height: 100vh; touch-action: none; cursor: grab;"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
></canvas>
