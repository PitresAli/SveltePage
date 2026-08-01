<script>
    import { onMount } from "svelte";
    import { cloudSettings } from "$lib/cloudSettings.svelte.js";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { diagnoseWebGL2 } from "$lib/webgl/context.js";
    import { ticker } from "$lib/ticker.js";

    let {
        imageUrl = '',
        // Smaller panorama for weak GPUs. VRAM is set by dimensions, so this is
        // what keeps integrated graphics from dying on a 4k equirect.
        imageUrlLow = '',
        // Defaults to the live editor store; /about passes a frozen preset instead.
        settings = cloudSettings.values,
        interactive = true
    } = $props();

    let canvas = $state();
    let status = $state('');
    let canRetry = $state(false);

    const s = $derived(settings);

    // The markup binds these at render time, before onMount runs, so they must
    // exist in component scope. They delegate to the real implementations that
    // init() installs — the previous version declared the handlers inside
    // onMount, where the template could never see them, and drag silently did
    // nothing.
    const pointer = {};
    const onPointerDown = (e) => pointer.down?.(e);
    const onPointerMove = (e) => pointer.move?.(e);
    const onPointerUp = (e) => pointer.up?.(e);

    // Escape hatch for "something changed, draw one more frame" — used by the
    // effect below so editor tweaks still repaint a fully idle skybox.
    const ctl = {};

    $effect(() => {
        // Touching a snapshot subscribes to every setting, so any slider move
        // wakes the renderer even when nothing is animating.
        $state.snapshot(settings);
        ctl.invalidate?.();
    });

    // Quality ladder. The governor only ever steps *down* — stepping back up
    // invites oscillation, and a stable lower tier beats a stuttering high one.
    // Tier 0 is full, tier 3 is the cheapest that still shows the panorama.
    const TIERS = [
        { octaves: 5, complexity: true,  dpr: 1.00 },
        { octaves: 4, complexity: true,  dpr: 0.85 },
        { octaves: 3, complexity: false, dpr: 0.70 },
        { octaves: 2, complexity: false, dpr: 0.55 }
    ];

    function startingTier() {
        if (mobilePerformance.isLowEnd) return 2;
        if (mobilePerformance.isMobile) return 1;
        return 0;
    }

    onMount(() => {
        if (!canvas) return;

        let gl = null;
        let program = null, vert = null, frag = null, vao = null, vbo = null, texture = null;
        let u = {};
        let animId = null;
        let disposed = false;
        let contextLost = false;

        let tier = startingTier();
        let currentImageUrl = '';
        let needsDraw = true;
        let dragging = false;
        let lastX = 0, lastY = 0;
        let lensTimer = 0;
        let introLensTime = 0;
        let introFinished = false;
        if (s.enableLensDistortion) {
            s.lensDistortion = 0;
        }
        let lastTime = performance.now();
        const startTime = performance.now();

        // Frame-time EMA. Raw deltas are far too noisy to act on — a single GC
        // pause would otherwise drop us a tier.
        let frameEma = 16.7;
        let slowFrames = 0;

        const vertSrc = `#version 300 es
        in vec2 a_position;
        void main() {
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

        uniform float u_liquidFilter;
        uniform float u_liquidStrength;
        uniform float u_liquidScale;
        uniform float u_liquidSpeed;
        uniform float u_liquidComplexity;
        uniform int   u_fbmOctaves;
        uniform float u_allowComplexity;

        out vec4 fragColor;

        const float PI = 3.14159265359;
        const float TWO_PI = 6.28318530718;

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

        // Octave count is a uniform so quality can drop without a shader rebuild.
        // The loop bound stays constant for the compiler; the break does the work.
        float fbm(vec3 p) {
            float v = 0.0;
            float a = 0.5;
            float freq = 1.0;
            for (int i = 0; i < 5; i++) {
                if (i >= u_fbmOctaves) break;
                v += a * noise(p * freq);
                freq *= 2.0;
                a *= 0.5;
            }
            return v;
        }

        void main() {
            vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

            float f = 1.0;
            if (u_lensDistortion != 0.0) {
                float r2 = dot(uv, uv);
                f += r2 * u_lensDistortion;
            }
            uv *= f;

            vec3 rd = normalize(vec3(uv.x / u_fov, uv.y / u_fov, 1.0));

            float cx = cos(u_rotX); float sx = sin(u_rotX);
            rd = vec3(rd.x, cx*rd.y - sx*rd.z, sx*rd.y + cx*rd.z);

            float cy = cos(u_rotY); float sy = sin(u_rotY);
            rd = vec3(cy*rd.x + sy*rd.z, rd.y, -sy*rd.x + cy*rd.z);

            float cz = cos(u_rotZ); float sz = sin(u_rotZ);
            rd = vec3(cz*rd.x - sz*rd.y, sz*rd.x + cz*rd.y, rd.z);

            if (u_liquidFilter > 0.5) {
                vec3 n_rd = rd * u_liquidScale;
                float n1 = fbm(n_rd + u_time * u_liquidSpeed * 0.5);
                float n2 = fbm(n_rd - u_time * u_liquidSpeed * 0.3 + vec3(100.0));
                float n3 = fbm(n_rd + u_time * u_liquidSpeed * 0.2 + vec3(-50.0));
                vec3 warp = vec3(n1, n2, n3) * 2.0 - 1.0;

                // Second warp pass triples fbm cost — first thing dropped when slow.
                if (u_allowComplexity > 0.5 && u_liquidComplexity > 1.0) {
                    float n4 = fbm(n_rd + warp * u_liquidComplexity);
                    float n5 = fbm(n_rd - warp * u_liquidComplexity + vec3(100.0));
                    float n6 = fbm(n_rd + warp * u_liquidComplexity + vec3(-50.0));
                    warp += vec3(n4, n5, n6) * 2.0 - 1.0;
                }
                rd = normalize(rd + warp * u_liquidStrength * 0.5);
            }

            float phi = atan(rd.z, rd.x);
            float theta = asin(rd.y);

            vec2 panoUV = vec2(phi / TWO_PI + 0.5, theta / PI + 0.5);
            fragColor = texture(u_panorama, panoUV);
        }`;

        function compile(src, type) {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
                console.error('Shader compile error:', gl.getShaderInfoLog(sh));
                gl.deleteShader(sh);
                return null;
            }
            return sh;
        }

        function init() {
            gl = canvas.getContext('webgl2', {
                antialias: false,
                alpha: false,
                depth: false,
                stencil: false,
                // Hint only, but on hybrid-GPU laptops it is the difference
                // between the discrete chip and a struggling iGPU.
                powerPreference: 'high-performance',
                // Lets the driver drop the context instead of hard-crashing the tab.
                failIfMajorPerformanceCaveat: false
            });

            if (!gl) {
                const d = diagnoseWebGL2();
                status = d.message || 'Could not create a WebGL2 context.';
                canRetry = d.reason === 'blocked';
                return false;
            }
            canRetry = false;

            vert = compile(vertSrc, gl.VERTEX_SHADER);
            frag = compile(fragSrc, gl.FRAGMENT_SHADER);
            if (!vert || !frag) {
                status = 'Could not compile the skybox shader.';
                return false;
            }

            program = gl.createProgram();
            gl.attachShader(program, vert);
            gl.attachShader(program, frag);
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                console.error('Program link error:', gl.getProgramInfoLog(program));
                status = 'Could not link the skybox shader.';
                return false;
            }

            vao = gl.createVertexArray();
            gl.bindVertexArray(vao);
            vbo = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
            const posLoc = gl.getAttribLocation(program, 'a_position');
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

            gl.useProgram(program);
            for (const name of [
                'u_resolution','u_time','u_panorama','u_rotY','u_rotX','u_rotZ','u_fov',
                'u_lensDistortion','u_liquidFilter','u_liquidStrength','u_liquidScale',
                'u_liquidSpeed','u_liquidComplexity','u_fbmOctaves','u_allowComplexity'
            ]) {
                u[name] = gl.getUniformLocation(program, name);
            }

            texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,255]));
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            // No mipmaps: they seam at the equirect wraparound.
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

            currentImageUrl = '';
            resize();
            return true;
        }

        function chooseUrl() {
            const wantLow = mobilePerformance.isLowEnd || mobilePerformance.isMobile || tier >= 2;
            return (wantLow && imageUrlLow) ? imageUrlLow : (imageUrl || imageUrlLow);
        }

        async function loadImage(url) {
            if (!url || url === currentImageUrl || contextLost) return;
            currentImageUrl = url;

            try {
                // createImageBitmap decodes off the main thread — a 12MB PNG
                // decoded inline stalls the page for hundreds of ms.
                let source;
                if (typeof createImageBitmap === 'function') {
                    const res = await fetch(url);
                    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
                    source = await createImageBitmap(await res.blob());
                } else {
                    source = await new Promise((resolve, reject) => {
                        const img = new Image();
                        img.crossOrigin = 'anonymous';
                        img.onload = () => resolve(img);
                        img.onerror = () => reject(new Error('Image failed to load'));
                        img.src = url;
                    });
                }

                if (disposed || contextLost || !gl) return;

                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                source.close?.();
                status = '';
                invalidate();
            } catch (e) {
                console.error('Panorama load failed:', e);
                status = 'Could not load the panorama.';
                currentImageUrl = '';
            }
        }

        function resize() {
            if (!gl) return;
            const base = Math.min(window.devicePixelRatio || 1, mobilePerformance.maxDPR ?? 2);
            const dpr = base * (s.dprScale ?? 1) * TIERS[tier].dpr;
            const w = window.innerWidth;
            const h = window.innerHeight;
            canvas.width = Math.max(1, Math.floor(w * dpr));
            canvas.height = Math.max(1, Math.floor(h * dpr));
            canvas.style.width = w + 'px';
            canvas.style.height = h + 'px';
            gl.viewport(0, 0, canvas.width, canvas.height);
            invalidate();
        }

        // Nothing to animate => draw once and let the GPU idle. This is the
        // single biggest win for a still panorama: zero sustained GPU load.
        function isAnimated() {
            return !!(
                s.autoRotateY ||
                s.autoRotateX ||
                (s.enableLensDistortion && (!introFinished || s.autoLensDistortion)) ||
                s.liquidFilter ||
                dragging
            );
        }

        function degrade() {
            if (tier >= TIERS.length - 1) return;
            tier++;
            console.warn(`[skybox] GPU struggling — dropping to quality tier ${tier}`);
            resize();
            // A lower tier may want the smaller panorama.
            loadImage(chooseUrl());
        }

        function draw(elapsed) {
            gl.useProgram(program);
            gl.uniform2f(u.u_resolution, canvas.width, canvas.height);
            gl.uniform1f(u.u_time, elapsed);
            gl.uniform1f(u.u_rotY, s.cameraRotY ?? 0);
            gl.uniform1f(u.u_rotX, s.cameraRotX ?? 0);
            gl.uniform1f(u.u_rotZ, s.cameraRotZ ?? 0);
            gl.uniform1f(u.u_fov, s.fov ?? 1);
            gl.uniform1f(u.u_lensDistortion, s.enableLensDistortion ? (s.lensDistortion ?? 0) : 0);
            gl.uniform1f(u.u_liquidFilter, s.liquidFilter ? 1 : 0);
            gl.uniform1f(u.u_liquidStrength, s.liquidStrength ?? 0);
            gl.uniform1f(u.u_liquidScale, s.liquidScale ?? 1);
            gl.uniform1f(u.u_liquidSpeed, s.liquidSpeed ?? 0);
            gl.uniform1f(u.u_liquidComplexity, s.liquidComplexity ?? 1);
            gl.uniform1i(u.u_fbmOctaves, TIERS[tier].octaves);
            gl.uniform1f(u.u_allowComplexity, TIERS[tier].complexity ? 1 : 0);

            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.uniform1i(u.u_panorama, 0);

            gl.bindVertexArray(vao);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        function frame(timeInfo) {
            if (contextLost || !gl) return false;

            const now = timeInfo ? timeInfo.timestamp : performance.now();
            const dt = timeInfo ? timeInfo.delta / 1000 : Math.min((now - lastTime) / 1000, 0.1);
            lastTime = now;

            // Governor: sustained slow frames step the quality down. 40ms ~= 25fps;
            // well short of the ~2s watchdog, so we react long before a TDR.
            frameEma = frameEma * 0.9 + (dt * 1000) * 0.1;
            if (frameEma > 40) {
                if (++slowFrames > 90) { degrade(); slowFrames = 0; frameEma = 16.7; }
            } else {
                slowFrames = 0;
            }

            const animated = isAnimated();

            if (s.autoRotateY) {
                s.cameraRotY = ((s.cameraRotY ?? 0) + s.autoRotateSpeedY * dt) % 6.283185;
            }
            if (s.autoRotateX) {
                s.cameraRotX = ((s.cameraRotX ?? 0) + s.autoRotateSpeedX * dt) % 6.283185;
            }

            if (s.enableLensDistortion) {
                if (!introFinished) {
                    introLensTime += dt;
                    const targetMax = s.autoLensMax ?? 20;
                    if (introLensTime < 2.0) {
                        const progress = introLensTime / 2.0;
                        const ease = (1 - Math.cos(progress * Math.PI)) / 2;
                        s.lensDistortion = ease * targetMax;
                    } else {
                        introFinished = true;
                        s.lensDistortion = targetMax;
                        const hold = Math.max(0, s.autoLensHold ?? 9);
                        const trans = Math.max(0.01, s.autoLensTransition ?? 6.3);
                        lensTimer = hold + trans;
                    }
                } else if (s.autoLensDistortion) {
                    const hold = Math.max(0, s.autoLensHold);
                    const trans = Math.max(0.01, s.autoLensTransition);
                    const cycle = 2 * hold + 2 * trans;
                    lensTimer = (lensTimer + dt) % cycle;

                    let t = 0;
                    if (lensTimer < hold) t = 0;
                    else if (lensTimer < hold + trans) t = (Math.sin(((lensTimer - hold) / trans - 0.5) * Math.PI) + 1) / 2;
                    else if (lensTimer < 2 * hold + trans) t = 1;
                    else t = 1 - (Math.sin(((lensTimer - (2 * hold + trans)) / trans - 0.5) * Math.PI) + 1) / 2;

                    s.lensDistortion = s.autoLensMin + t * (s.autoLensMax - s.autoLensMin);
                }
            }

            loadImage(chooseUrl());

            // A still panorama draws once and then hands the GPU back entirely —
            // no rAF, no shader work, until something invalidates it.
            if (!animated) {
                if (!needsDraw) { stop(); return false; }
                needsDraw = false;
                draw((now - startTime) / 1000);
                return false;
            }

            needsDraw = false;
            draw((now - startTime) / 1000);
        }

        function start() {
            if (!disposed && !contextLost) {
                lastTime = performance.now();
                ticker.add("skybox-viewer", frame);
            }
        }

        function stop() {
            ticker.remove("skybox-viewer");
        }

        function invalidate() {
            needsDraw = true;
            start();
        }
        ctl.invalidate = invalidate;

        // Retry after the browser has had a chance to bring its GPU process
        // back, without forcing a full page reload.
        ctl.retry = () => {
            stop();
            contextLost = false;
            u = {};
            status = 'Retrying…';
            if (init()) { status = ''; canRetry = false; invalidate(); }
        };

        // --- pointer drag, wired into the component-scope delegates ---
        pointer.down = (e) => {
            if (!interactive) return;
            dragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            canvas.setPointerCapture?.(e.pointerId);
            start();
        };

        pointer.move = (e) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            s.cameraRotY = (s.cameraRotY ?? 0) + dx * 0.005;
            s.cameraRotX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, (s.cameraRotX ?? 0) + dy * 0.005));
            invalidate();
        };

        pointer.up = (e) => {
            if (!dragging) return;
            dragging = false;
            canvas.releasePointerCapture?.(e.pointerId);
        };

        function onContextLost(e) {
            // Without preventDefault the context is gone for good and the canvas
            // stays black — this is what turns a "crash" into a recoverable blip.
            e.preventDefault();
            contextLost = true;
            stop();
            status = 'Graphics context was reset — restoring…';
            console.warn('[skybox] WebGL context lost');
        }

        function onContextRestored() {
            console.warn('[skybox] WebGL context restored');
            contextLost = false;
            u = {};
            // Come back conservatively; whatever we were doing cost us the context.
            tier = Math.min(TIERS.length - 1, Math.max(tier, startingTier()) + 1);
            if (init()) { status = ''; invalidate(); }
        }

        function onVisibility() {
            if (document.hidden) stop();
            else invalidate();
        }

        canvas.addEventListener('webglcontextlost', onContextLost, false);
        canvas.addEventListener('webglcontextrestored', onContextRestored, false);
        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', onVisibility);

        if (init()) start();

        return () => {
            disposed = true;
            stop();
            canvas.removeEventListener('webglcontextlost', onContextLost);
            canvas.removeEventListener('webglcontextrestored', onContextRestored);
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', onVisibility);

            if (gl) {
                gl.deleteTexture(texture);
                gl.deleteProgram(program);
                gl.deleteShader(vert);
                gl.deleteShader(frag);
                gl.deleteBuffer(vbo);
                gl.deleteVertexArray(vao);
                gl.getExtension('WEBGL_lose_context')?.loseContext();
            }
        };
    });
</script>

<canvas
    bind:this={canvas}
    class="fixed inset-0 z-0"
    style="width: 100vw; height: 100vh; touch-action: none; cursor: {interactive ? 'grab' : 'default'};"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
></canvas>

{#if status}
    <div class="skybox-status">
        <span>{status}</span>
        {#if canRetry}
            <button onclick={() => ctl.retry?.()}>retry</button>
        {/if}
    </div>
{/if}

<style>
    .skybox-status {
        position: fixed;
        inset-inline: 0;
        bottom: 2rem;
        z-index: 5;
        margin-inline: auto;
        width: fit-content;
        max-width: min(90vw, 32rem);
        padding: 0.6rem 1rem;
        border-radius: 0.5rem;
        background: rgba(0, 0, 0, 0.6);
        color: rgba(255, 255, 255, 0.85);
        font-size: 0.8rem;
        text-align: center;
        line-height: 1.45;
        backdrop-filter: blur(8px);
    }

    .skybox-status button {
        margin-left: 0.6rem;
        padding: 0.15rem 0.5rem;
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 0.25rem;
        color: inherit;
        font: inherit;
        cursor: pointer;
    }

    .skybox-status button:hover { background: rgba(255, 255, 255, 0.22); }
</style>
