<script>
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import * as THREE from "three";
    import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
    import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
    import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
    import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
    import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
    import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
    import { world, getGroup } from "$lib/argo/worldSettings.svelte.js";
    import {
        CAUSTIC_GLSL,
        FLOOR_VERTEX,
        FLOOR_FRAGMENT,
        PARTICLE_VERTEX,
        PARTICLE_FRAGMENT,
        LIQUID_POST_SHADER,
        CAMERA_LENS_SHADER,
    } from "$lib/webgl/argoSceneShaders.js";
    import { SeaBedChallengesLayer } from "$lib/argo/argoSeaBedChallenges.js";

    let { onfailure = () => {} } = $props();
    let canvas;

    const isChallengesPage = $derived(
        Boolean(page.url?.pathname?.includes("/projects/argo/challenges")) ||
        page.route?.id === "/projects/argo/challenges"
    );
    const isColumnPage = $derived(
        Boolean(page.route?.id && page.route.id !== "/projects/argo") ||
        (page.url.pathname !== "/projects/argo" && page.url.pathname !== "/projects/argo/")
    );

    onMount(() => {
        if (!canvas) return;

        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                alpha: false,
                antialias: true,
                powerPreference: "high-performance",
                stencil: false,
            });
        } catch {
            onfailure();
            return;
        }
        const onContextLost = (event) => {
            event.preventDefault();
            onfailure();
        };
        canvas.addEventListener("webglcontextlost", onContextLost);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = new THREE.Scene();
        const physicalFog = new THREE.FogExp2(0x020812, 0.02);
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 60);
        const composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        const liquidPass = new ShaderPass(LIQUID_POST_SHADER);
        composer.addPass(liquidPass);
        const lensPass = new ShaderPass(CAMERA_LENS_SHADER);
        composer.addPass(lensPass);
        composer.addPass(new OutputPass());

        const causticUniforms = {
            uTime: { value: 0 },
            uResolution: { value: new THREE.Vector2(1, 1) },
            uTopColor: { value: new THREE.Color() },
            uBottomColor: { value: new THREE.Color() },
            uCausticColor: { value: new THREE.Color() },
            uFogColor: { value: new THREE.Color() },
            uStretchX: { value: 1 },
            uStretchY: { value: 1 },
            uCausticIntensity: { value: 1 },
            uCausticScale: { value: 1 },
            uCausticFlow: { value: 1 },
            uWaveAmplitude: { value: 1 },
            uWavePacket: { value: 0.4 },
            uWavePeriod: { value: 10 },
            uNormalStrength: { value: 1.5 },
            uSeabedDepth: { value: 2.8 },
            uWaterIor: { value: 1.333 },
            uSunX: { value: -0.16 },
            uSunY: { value: 0.11 },
            uSunSize: { value: 0.53 },
            uFocusThreshold: { value: 1.15 },
            uFocusRange: { value: 1.5 },
            uCausticSharpness: { value: 2 },
            uHaloStrength: { value: 0.1 },
            uAbsorption: { value: 0.25 },
            uFogEnabled: { value: 1 },
            uFogDensity: { value: 0.2 },
            uFogScattering: { value: 0.3 },
            uFogAnisotropy: { value: 0.4 },
            uFogDepthFalloff: { value: 0.7 },
            uFogNoiseScale: { value: 1.3 },
            uFogNoiseSpeed: { value: 0.18 },
        };

        const floorMaterial = new THREE.ShaderMaterial({
            vertexShader: FLOOR_VERTEX,
            fragmentShader: FLOOR_FRAGMENT,
            uniforms: causticUniforms,
            depthWrite: true,
            depthTest: true,
        });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 11, 1, 1), floorMaterial);
        floor.position.z = -2.35;
        scene.add(floor);

        const seaBedChallenges = new SeaBedChallengesLayer(scene, camera, causticUniforms);

        const sun = new THREE.DirectionalLight(0xffffff, 3.8);
        sun.target.position.set(0, 0, 0);
        scene.add(sun, sun.target);

        const particleCount = 200;
        const particleGeometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const phases = new Float32Array(particleCount);
        const sizes = new Float32Array(particleCount);
        for (let index = 0; index < particleCount; index += 1) {
            positions[index * 3] = (Math.random() - 0.5) * 8.5;
            positions[index * 3 + 1] = (Math.random() - 0.5) * 5.2;
            positions[index * 3 + 2] = -1.8 + Math.random() * 3.1;
            phases[index] = Math.random();
            sizes[index] = 0.55 + Math.random() * 1.7;
        }
        particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        particleGeometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
        particleGeometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
        const particleMaterial = new THREE.ShaderMaterial({
            vertexShader: PARTICLE_VERTEX,
            fragmentShader: PARTICLE_FRAGMENT,
            uniforms: {
                uTime: { value: 0 },
                uSpeed: { value: 0.25 },
                uSize: { value: 1.6 },
                uBurst: { value: 0 },
                uColor: { value: new THREE.Color("#bcd8ff") },
            },
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const particles = new THREE.Points(particleGeometry, particleMaterial);
        scene.add(particles);

        const rig = new THREE.Group();
        scene.add(rig);
        let model = null;
        let vehicleShader = null;
        let exitTarget = 0;
        let exitProgress = 0;
        let routeExitProgress = isColumnPage ? 1 : 0;
        let pendingColumnNavigation = false;
        let leavingColumnPage = false;
        let particleBurst = 0;

        const loader = new STLLoader();
        loader.load("/models/argo/V0P5.stl", (stlGeometry) => {
            stlGeometry.deleteAttribute("normal");
            const geometry = mergeVertices(stlGeometry, 0.01);
            stlGeometry.dispose();
            geometry.computeVertexNormals();
            geometry.computeBoundingBox();
            const center = geometry.boundingBox.getCenter(new THREE.Vector3());
            geometry.translate(-center.x, -center.y, -center.z);
            geometry.computeBoundingSphere();
            const normalization = 1 / Math.max(geometry.boundingSphere.radius, 1);
            geometry.scale(normalization, normalization, normalization);

            const material = new THREE.MeshPhysicalMaterial({
                color: 0x010205,
                roughness: 0.48,
                metalness: 0.12,
                clearcoat: 0.38,
                clearcoatRoughness: 0.32,
                side: THREE.DoubleSide,
                transparent: true,
                fog: true,
            });
            material.onBeforeCompile = (shader) => {
                vehicleShader = shader;
                for (const [name, uniform] of Object.entries(causticUniforms)) shader.uniforms[name] = uniform;
                shader.vertexShader = `varying vec3 vArgoWorldPosition;\n${shader.vertexShader}`.replace(
                    "#include <project_vertex>",
                    `#include <project_vertex>\nvArgoWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
                );
                shader.fragmentShader = shader.fragmentShader.replace(
                    "#include <common>",
                    `#include <common>
                    varying vec3 vArgoWorldPosition;
                    uniform float uTime, uCausticIntensity, uCausticScale, uCausticFlow, uWaveAmplitude, uWavePacket, uWavePeriod;
                    uniform float uNormalStrength, uSeabedDepth, uWaterIor, uSunX, uSunY, uSunSize;
                    uniform float uFocusThreshold, uFocusRange, uCausticSharpness, uHaloStrength, uAbsorption;
                    uniform float uStretchX, uStretchY;
                    uniform vec3 uCausticColor;
                    ${CAUSTIC_GLSL}`,
                ).replace(
                    "#include <lights_fragment_end>",
                    `#include <lights_fragment_end>
                    float receiverDepth = max(0.35, uSeabedDepth * 0.52 - vArgoWorldPosition.z * 0.22);
                    float projectedCaustic = argoCaustic(vArgoWorldPosition.xy, receiverDepth, uTime);
                    vec3 sunVector = normalize(vec3(-uSunX, -uSunY, 1.0));
                    float surfaceFacing = max(dot(normal, sunVector), 0.0);
                    vec3 causticRadiance = uCausticColor * projectedCaustic * uCausticIntensity * surfaceFacing;
                    reflectedLight.directDiffuse += causticRadiance * 0.18;
                    reflectedLight.directSpecular += causticRadiance * 0.62;`,
                );
            };
            material.customProgramCacheKey = () => "argo-physical-caustics-v1";
            model = new THREE.Mesh(geometry, material);
            rig.add(model);
        });

        function waterHeight(x, y, time) {
            const v = getGroup("vehicle");
            return (
                Math.sin(x * 1.17 + y * 0.43 + time * 0.72) * 0.55 +
                Math.sin(x * -0.62 + y * 1.31 - time * 0.48 + 1.7) * 0.3 +
                Math.sin((x + y) * 0.38 + time * 0.25) * 0.15
            ) * v.swayAmount;
        }

        function handleVehicleStage(event) {
            exitTarget = event.detail?.exit ? 1 : 0;
        }
        let lightHovered = -1;
        function handleColumnHover(event) {
            const index = event.detail?.index;
            lightHovered = index === 0 || index === 1 || index === 2 ? index : -1;
        }
        function handleShake() {
            const particles = getGroup("particles");
            particleBurst = Math.max(particleBurst, particles.shake);
        }
        document.addEventListener("argo-vehicle-stage", handleVehicleStage);
        document.addEventListener("argo-column-hover", handleColumnHover);
        function handleColumnNavigate() {
            pendingColumnNavigation = true;
        }
        function handleColumnLeave() {
            leavingColumnPage = true;
            seaBedChallenges.setHoveredIndex(-1);
        }
        document.addEventListener("argo-shake", handleShake);
        document.addEventListener("argo-column-navigate", handleColumnNavigate);
        document.addEventListener("argo-column-leave", handleColumnLeave);

        // Smooth area-light projections for slide 3. These are camera-facing
        // shader surfaces, so there are no polygonal cone silhouettes.
        const columnLightsMeshes = [];
        const lightLevels = [0, 0, 0];
        let lightVisible = 0;
        const lightProjection = new THREE.Vector3();
        const lightRay = new THREE.Vector3();
        const LIGHT_VERTEX = `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`;
        const LIGHT_FRAGMENT = `
            precision highp float;
            varying vec2 vUv;
            uniform vec3 uColor;
            uniform float uIntensity;
            uniform float uTime;
            uniform float uPhase;
            uniform float uSourceWidth;
            uniform float uSpread;
            uniform float uSoftness;
            uniform float uTurbulence;
            uniform float uFloorGlow;
            void main() {
                float depth = 1.0 - vUv.y;
                float waves = sin(vUv.x * 19.0 + uTime * 0.72 + uPhase)
                    + 0.46 * sin(vUv.x * 37.0 - uTime * 0.51 + uPhase * 1.7);
                float bend = waves * uTurbulence * (0.018 + depth * 0.07);
                float halfWidth = max(0.008, uSourceWidth * 0.5 + depth * uSpread * 0.5);
                float edge = halfWidth - abs(vUv.x - 0.5 - bend);
                float volume = smoothstep(-uSoftness, uSoftness, edge);
                volume *= smoothstep(0.0, 0.07, depth) * (1.0 - smoothstep(0.62, 0.9, depth));
                volume *= 0.78 + 0.22 * sin((vUv.x + depth * 0.13) * 29.0 - uTime * 0.62 + uPhase);

                float sourceX = 1.0 - smoothstep(uSourceWidth * 0.42, uSourceWidth * 0.58, abs(vUv.x - 0.5 - bend * 0.16));
                float sourceY = smoothstep(0.952, 0.978, vUv.y) * (1.0 - smoothstep(0.992, 1.0, vUv.y));
                float source = sourceX * sourceY;

                vec2 floorUv = vec2((vUv.x - 0.5 - bend) / max(halfWidth * 1.5, 0.01), (vUv.y - 0.12) / 0.075);
                float floorPool = exp(-dot(floorUv, floorUv) * 2.0) * uFloorGlow;
                float alpha = (volume * 0.32 + source * 0.95 + floorPool) * uIntensity;
                if (alpha < 0.002) discard;
                gl_FragColor = vec4(uColor * (0.9 + source * 0.45), alpha);
            }`;
        const lightGeometry = new THREE.PlaneGeometry(1, 1);
        for (let index = 0; index < 3; index += 1) {
            const material = new THREE.ShaderMaterial({
                uniforms: {
                    uColor: { value: new THREE.Color("#bfe3ff") },
                    uIntensity: { value: 0 },
                    uTime: { value: 0 },
                    uPhase: { value: index * 2.1 },
                    uSourceWidth: { value: 0.18 },
                    uSpread: { value: 0.25 },
                    uSoftness: { value: 0.08 },
                    uTurbulence: { value: 0.5 },
                    uFloorGlow: { value: 0.7 },
                },
                vertexShader: LIGHT_VERTEX,
                fragmentShader: LIGHT_FRAGMENT,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: false,
                side: THREE.DoubleSide,
            });
            const mesh = new THREE.Mesh(lightGeometry, material);
            mesh.visible = false;
            mesh.frustumCulled = false;
            mesh.renderOrder = 20;
            scene.add(mesh);
            columnLightsMeshes.push(mesh);
        }

        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2(-10, -10);
        const rawPointer = new THREE.Vector2(-10, -10);
        let lastRenderedElapsed = 0;

        const fract = (value) => value - Math.floor(value);
        function hash21(x, y) {
            let px = fract(x * 123.34), py = fract(y * 456.21);
            const d = px * (px + 45.32) + py * (py + 45.32);
            return fract((px + d) * (py + d));
        }
        function noise2(x, y) {
            const ix = Math.floor(x), iy = Math.floor(y);
            let fx = fract(x), fy = fract(y);
            fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            const a = THREE.MathUtils.lerp(hash21(ix, iy), hash21(ix + 1, iy), fx);
            const b = THREE.MathUtils.lerp(hash21(ix, iy + 1), hash21(ix + 1, iy + 1), fx);
            return THREE.MathUtils.lerp(a, b, fy);
        }
        function fbm(x, y, complexity) {
            let value = 0, amplitude = 0.5;
            for (let i = 0; i < 5; i += 1) {
                if (i >= complexity + 1) break;
                value += noise2(x, y) * amplitude;
                const nextX = (0.8 * x - 0.6 * y) * 2.03 + 17.1;
                y = (0.6 * x + 0.8 * y) * 2.03 + 17.1; x = nextX; amplitude *= 0.5;
            }
            return value;
        }
        function updatePickingPointer(elapsed, aspect, lens, liquid) {
            if (rawPointer.x < -2) { mouse.copy(rawPointer); return; }
            let x = rawPointer.x, y = rawPointer.y;
            if (lens.enabled) {
                let px = x - lens.centerX, py = y - lens.centerY;
                px *= aspect;
                const r2 = px * px + py * py;
                const factor = 1 + lens.strength * r2 + lens.cubicStrength * r2 * r2;
                px = px * factor / Math.max(lens.zoom, 0.01);
                py = py * factor / Math.max(lens.zoom, 0.01);
                x = px / aspect + lens.centerX; y = py + lens.centerY;
            }
            if (liquid.enabled) {
                const ux = x * 0.5 + 0.5, uy = y * 0.5 + 0.5;
                const t = elapsed * liquid.speed * 0.12, scale = liquid.scale;
                const wx = fbm(ux * scale + t, uy * scale - t * 0.7, liquid.complexity) - 0.5;
                const wy = fbm(ux * scale + 19.4 - t * 0.6, uy * scale - 7.2 + t, liquid.complexity) - 0.5;
                const edge = Math.min(0.5 - Math.abs(ux - 0.5), 0.5 - Math.abs(uy - 0.5));
                const safeEdge = THREE.MathUtils.smoothstep(edge, 0, 0.055);
                x = (ux + wx * liquid.strength * 0.075 * safeEdge) * 2 - 1;
                y = (uy + wy * liquid.strength * 0.075 * safeEdge) * 2 - 1;
            }
            mouse.set(x, y);
        }

        function pickChallenge(elapsed, aspect, lens, liquid) {
            updatePickingPointer(elapsed, aspect, lens, liquid);
            raycaster.setFromCamera(mouse, camera);
            const activeMeshes = seaBedChallenges.cellMeshes.filter((mesh) => mesh.visible);
            for (const intersection of raycaster.intersectObjects(activeMeshes, false)) {
                const index = intersection.object.userData.challengeIndex;
                const localPoint = seaBedChallenges.group.worldToLocal(intersection.point.clone());
                if (seaBedChallenges.evaluateSdf(index, new THREE.Vector2(localPoint.x, localPoint.y)) <= 0) {
                    return index;
                }
            }
            return -1;
        }

        function handlePointerMove(e) {
            if (!isChallengesPage) return;
            if (e.target.closest && e.target.closest("button, a, .challenge-lightbox, .readout, .toolbox, .toolbox-trigger")) {
                rawPointer.set(-10, -10);
                mouse.set(-10, -10);
                return;
            }
            rawPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
            rawPointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        }

        function handlePointerLeave() {
            rawPointer.set(-10, -10);
            mouse.set(-10, -10);
        }

        function handleClick(e) {
            if (!isChallengesPage || leavingColumnPage) return;
            if (e.target.closest && e.target.closest("button, a, .challenge-lightbox, .readout, .toolbox, .toolbox-trigger")) {
                return;
            }
            // A stationary touch has no preceding pointermove or animation
            // frame. Pick from the click itself, using the last rendered frame's
            // distortion time so the hit matches what the visitor can see.
            rawPointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
            const hit = pickChallenge(lastRenderedElapsed, (lastWidth || 1) / (lastHeight || 1), getGroup("cameraLens"), getGroup("liquidFilter"));
            if (hit >= 0) {
                window.dispatchEvent(
                    new CustomEvent("argo-challenge-click", {
                        detail: {
                            index: hit,
                            clientX: e.clientX,
                            clientY: e.clientY,
                        },
                    })
                );
            }
        }

        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerleave", handlePointerLeave);
        window.addEventListener("click", handleClick);

        let lastPixelRatio = 0;
        let lastWidth = 0;
        let lastHeight = 0;
        let lastFrustumHeight = 0;
        function resize() {
            const width = Math.max(canvas.clientWidth, 1);
            const height = Math.max(canvas.clientHeight, 1);
            const render = getGroup("render");
            const cameraSettings = getGroup("camera");
            const pixelRatio = Math.min(window.devicePixelRatio || 1, render.pixelRatio);
            const sizeChanged = width !== lastWidth || height !== lastHeight;
            if (pixelRatio !== lastPixelRatio || sizeChanged) {
                renderer.setPixelRatio(pixelRatio);
                composer.setPixelRatio(pixelRatio);
                renderer.setSize(width, height, false);
                composer.setSize(width, height);
                causticUniforms.uResolution.value.set(width * pixelRatio, height * pixelRatio);
                lastPixelRatio = pixelRatio;
                lastWidth = width;
                lastHeight = height;
            }
            if (sizeChanged || cameraSettings.frustumHeight !== lastFrustumHeight) {
                const aspect = width / height;
                const halfHeight = cameraSettings.frustumHeight * 0.5;
                camera.left = -halfHeight * aspect;
                camera.right = halfHeight * aspect;
                camera.top = halfHeight;
                camera.bottom = -halfHeight;
                lastFrustumHeight = cameraSettings.frustumHeight;
                camera.updateProjectionMatrix();
            }
        }
        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        resize();

        let raf = 0;
        const start = performance.now();
        function frame(now) {
            const elapsed = (now - start) / 1000;
            const v = getGroup("vehicle");
            const c = getGroup("caustics");
            const fog = getGroup("fog");
            const cameraSettings = getGroup("camera");
            const colors = getGroup("colors");
            const particles = getGroup("particles");
            const liquidFilter = getGroup("liquidFilter");
            const lens = getGroup("cameraLens");
            const render = getGroup("render");

            causticUniforms.uTime.value = elapsed * c.speed;
            causticUniforms.uTopColor.value.set(colors.bgTop);
            causticUniforms.uBottomColor.value.set(colors.bgBottom);
            causticUniforms.uCausticColor.value.set(colors.causticColor);
            causticUniforms.uFogColor.value.set(colors.fogColor);
            causticUniforms.uStretchX.value = c.stretchX;
            causticUniforms.uStretchY.value = c.stretchY;
            causticUniforms.uCausticIntensity.value = c.enabled ? c.intensity : 0;
            causticUniforms.uCausticScale.value = c.scale;
            causticUniforms.uCausticFlow.value = c.flow;
            causticUniforms.uWaveAmplitude.value = c.surfaceAmplitude;
            causticUniforms.uWavePacket.value = c.pulseAmount;
            causticUniforms.uWavePeriod.value = c.pulsePeriod;
            causticUniforms.uNormalStrength.value = c.normalStrength;
            causticUniforms.uSeabedDepth.value = c.seabedDepth;
            causticUniforms.uWaterIor.value = c.waterIor;
            causticUniforms.uSunX.value = c.sunX;
            causticUniforms.uSunY.value = c.sunY;
            causticUniforms.uSunSize.value = c.sunSize;
            causticUniforms.uFocusThreshold.value = c.focusThreshold;
            causticUniforms.uFocusRange.value = c.focusRange;
            causticUniforms.uCausticSharpness.value = c.sharpness;
            causticUniforms.uHaloStrength.value = c.haloStrength;
            causticUniforms.uAbsorption.value = c.absorption;
            causticUniforms.uFogEnabled.value = fog.enabled ? 1 : 0;
            causticUniforms.uFogDensity.value = fog.density;
            causticUniforms.uFogScattering.value = fog.scattering;
            causticUniforms.uFogAnisotropy.value = fog.anisotropy;
            causticUniforms.uFogDepthFalloff.value = fog.depthFalloff;
            causticUniforms.uFogNoiseScale.value = fog.noiseScale;
            causticUniforms.uFogNoiseSpeed.value = fog.noiseSpeed;

            physicalFog.color.set(colors.fogColor);
            physicalFog.density = fog.density * 0.095;
            scene.fog = fog.enabled ? physicalFog : null;
            renderer.toneMappingExposure = render.exposure;

            camera.position.set(cameraSettings.positionX, cameraSettings.positionY, cameraSettings.positionZ);
            camera.rotation.set(
                THREE.MathUtils.degToRad(cameraSettings.rotationX),
                THREE.MathUtils.degToRad(cameraSettings.rotationY),
                THREE.MathUtils.degToRad(cameraSettings.rotationZ),
                "ZYX",
            );
            camera.zoom = cameraSettings.zoom;
            camera.near = cameraSettings.near;
            camera.far = cameraSettings.far;
            camera.updateProjectionMatrix();

            const azimuth = THREE.MathUtils.degToRad(v.sunAzimuth);
            const elevation = THREE.MathUtils.degToRad(v.sunElevation);
            sun.position.set(
                Math.cos(elevation) * Math.cos(azimuth) * 8,
                Math.cos(elevation) * Math.sin(azimuth) * 8,
                Math.sin(elevation) * 8,
            );
            sun.color.set(v.sunColor);
            sun.intensity = v.sunIntensity * Math.max(0, 1 - Math.max(exitProgress, routeExitProgress) * 1.2);

            exitProgress += (exitTarget - exitProgress) * 0.055;
            if (isColumnPage) pendingColumnNavigation = false;
            else leavingColumnPage = false;
            const routeExitTarget = isColumnPage || pendingColumnNavigation ? 1 : 0;
            routeExitProgress += (routeExitTarget - routeExitProgress) * 0.15;
            const swayTime = elapsed * v.swaySpeed;
            if (model) {
                const spread = v.anchorSpread;
                const left = waterHeight(-spread, 0, swayTime);
                const right = waterHeight(spread, 0, swayTime);
                const bow = waterHeight(0, spread, swayTime);
                const stern = waterHeight(0, -spread, swayTime);
                const centerHeight = (left + right + bow + stern) * 0.25;
                const targetX = THREE.MathUtils.degToRad(v.rotationX) + (bow - stern) * v.waterCoupling;
                const targetY = THREE.MathUtils.degToRad(v.rotationY) - (right - left) * v.waterCoupling;
                const ease = Math.min(1, 0.035 * v.damping);
                rig.rotation.x += (targetX - rig.rotation.x) * ease;
                rig.rotation.y += (targetY - rig.rotation.y) * ease;
                rig.rotation.z = THREE.MathUtils.degToRad(v.rotationZ) + Math.sin(swayTime * 0.31) * v.yawDrift;
                rig.position.x = v.positionX;
                rig.position.y += (v.positionY + centerHeight * v.heave - rig.position.y) * ease;
                rig.position.z = v.positionZ;
                rig.scale.setScalar(v.scale);
                model.visible = v.enabled && routeExitProgress < 0.995;
                model.material.color.set(v.color);
                model.material.roughness = v.roughness;
                model.material.metalness = v.metalness;
                model.material.clearcoat = v.clearcoat;
                model.material.opacity = Math.max(0, 1 - routeExitProgress);
            }

            particleBurst *= 0.94;
            const columnLights = getGroup("columnLights");
            const lightEase = Math.min(1, 0.025 + (columnLights.transitionSpeed ?? 0.06));
            lightVisible += ((columnLights.enabled ? exitTarget : 0) - lightVisible) * lightEase;
            if (exitTarget === 0) lightHovered = -1;
            const halfHeight = (cameraSettings.frustumHeight * 0.5) / Math.max(cameraSettings.zoom, 0.001);
            const lightTop = cameraSettings.positionY + halfHeight + (columnLights.topOffset ?? 0.4);
            const lightBottom = cameraSettings.positionY - halfHeight * 0.95;
            const lightHeight = Math.max(0.1, (lightTop - lightBottom) * (columnLights.coneLength ?? 0.95));
            const sourceWidth = THREE.MathUtils.clamp(columnLights.sizeX ?? columnLights.sourceWidth ?? 0.18, 0.03, 0.7);
            const spread = THREE.MathUtils.clamp(columnLights.spread ?? 0.25, 0, 0.85);
            // Extra transparent margin keeps shader feathering away from the
            // quad boundary, avoiding a visible rectangular crop.
            const lightWidth = lightHeight * (sourceWidth + spread + 0.22);
            for (let index = 0; index < 3; index += 1) {
                lightProjection.set((index - 1) * (2 / 3), 0, 0.5).unproject(camera);
                lightRay.copy(lightProjection).sub(camera.position);
                const planeT = Math.abs(lightRay.z) > 0.0001 ? (0.6 - camera.position.z) / lightRay.z : 0;
                const columnX = camera.position.x + lightRay.x * planeT;
                const target = lightVisible * (lightHovered === index ? columnLights.hoverBrightness : columnLights.idleGlow);
                lightLevels[index] += (target - lightLevels[index]) * lightEase;
                const mesh = columnLightsMeshes[index];
                mesh.position.set(
                    columnX + (index - 1) * (columnLights.gap ?? 0) + (columnLights.offsetX ?? 0),
                    lightTop - lightHeight * 0.5 + (columnLights.offsetY ?? 0),
                    0.65 + (columnLights.offsetZ ?? 0)
                );
                mesh.rotation.z = THREE.MathUtils.degToRad(columnLights.rotationZ ?? 0);
                mesh.scale.set(lightWidth, lightHeight, 1);
                mesh.material.uniforms.uColor.value.set(columnLights.color);
                mesh.material.uniforms.uIntensity.value = Math.min(1, Math.max(0, lightLevels[index]) * 0.2);
                mesh.material.uniforms.uTime.value = elapsed;
                mesh.material.uniforms.uSourceWidth.value = sourceWidth / Math.max(sourceWidth + spread + 0.22, 0.01);
                mesh.material.uniforms.uSpread.value = spread / Math.max(sourceWidth + spread + 0.22, 0.01);
                mesh.material.uniforms.uSoftness.value = columnLights.edgeSoftness ?? 0.075;
                mesh.material.uniforms.uTurbulence.value = columnLights.turbulence ?? 0.5;
                mesh.material.uniforms.uFloorGlow.value = columnLights.floorGlow ?? 0.7;
                mesh.visible = columnLights.showShaft !== false && lightLevels[index] > 0.003 && !isChallengesPage;
            }
            particleGeometry.setDrawRange(0, particles.enabled ? Math.min(particleCount, Math.floor(particles.count)) : 0);
            particleMaterial.uniforms.uTime.value = elapsed;
            particleMaterial.uniforms.uSpeed.value = particles.speed;
            particleMaterial.uniforms.uSize.value = particles.size;
            particleMaterial.uniforms.uBurst.value = particleBurst;
            particleMaterial.uniforms.uColor.value.set(colors.causticColor);

            liquidPass.uniforms.uTime.value = elapsed;
            liquidPass.uniforms.uEnabled.value = liquidFilter.enabled ? 1 : 0;
            liquidPass.uniforms.uStrength.value = liquidFilter.strength;
            liquidPass.uniforms.uScale.value = liquidFilter.scale;
            liquidPass.uniforms.uSpeed.value = liquidFilter.speed;
            liquidPass.uniforms.uComplexity.value = liquidFilter.complexity;

            const aspect = (lastWidth || 1) / (lastHeight || 1);
            lensPass.uniforms.uEnabled.value = lens.enabled ? 1 : 0;
            lensPass.uniforms.uStrength.value = lens.strength;
            lensPass.uniforms.uCubicStrength.value = lens.cubicStrength;
            lensPass.uniforms.uZoom.value = lens.zoom;
            lensPass.uniforms.uAspect.value = aspect;
            lensPass.uniforms.uCenter.value.set(lens.centerX, lens.centerY);

            if (isChallengesPage && !leavingColumnPage) {
                const hit = pickChallenge(elapsed, aspect, lens, liquidFilter);
                if (hit !== seaBedChallenges.hoveredIndex) {
                    seaBedChallenges.setHoveredIndex(hit);
                    window.dispatchEvent(
                        new CustomEvent("argo-challenge-hover", { detail: { index: hit } })
                    );
                }
                document.body.style.cursor = hit >= 0 ? "pointer" : "";
            } else {
                if (seaBedChallenges.hoveredIndex !== -1) {
                    seaBedChallenges.setHoveredIndex(-1);
                }
                if (document.body.style.cursor === "pointer") {
                    document.body.style.cursor = "";
                }
            }

            const count = getGroup("challenges")?.displayCount ?? 6;
            seaBedChallenges.update(isChallengesPage && !leavingColumnPage, count, aspect, cameraSettings.frustumHeight, elapsed);

            resize();
            composer.render();
            lastRenderedElapsed = elapsed;
            raf = requestAnimationFrame(frame);
        }
        raf = requestAnimationFrame(frame);

        return () => {
            canvas?.removeEventListener("webglcontextlost", onContextLost);
            cancelAnimationFrame(raf);
            document.removeEventListener("argo-vehicle-stage", handleVehicleStage);
            document.removeEventListener("argo-column-hover", handleColumnHover);
            document.removeEventListener("argo-shake", handleShake);
            document.removeEventListener("argo-column-navigate", handleColumnNavigate);
            document.removeEventListener("argo-column-leave", handleColumnLeave);
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerleave", handlePointerLeave);
            window.removeEventListener("click", handleClick);
            if (document.body.style.cursor === "pointer") {
                document.body.style.cursor = "";
            }
            observer.disconnect();
            seaBedChallenges.dispose();
            scene.traverse((object) => {
                object.geometry?.dispose?.();
                if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
                else object.material?.dispose?.();
            });
            composer.dispose();
            renderer.dispose();
            vehicleShader = null;
        };
    });
</script>

<canvas class="argo-world" bind:this={canvas} aria-label="WebGL underwater ARGO scene"></canvas>

<style>
    .argo-world {
        position: fixed;
        inset: 0;
        z-index: 0;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
    }
</style>
