<script>
    import { onMount } from "svelte";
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
    } from "$lib/webgl/argoSceneShaders.js";

    let canvas;

    onMount(() => {
        if (!canvas) return;

        const renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: false,
            antialias: true,
            powerPreference: "high-performance",
            stencil: false,
        });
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
        function handleShake() {
            const particles = getGroup("particles");
            particleBurst = Math.max(particleBurst, particles.shake);
        }
        document.addEventListener("argo-vehicle-stage", handleVehicleStage);
        document.addEventListener("argo-shake", handleShake);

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
            sun.intensity = v.sunIntensity * Math.max(0, 1 - exitProgress * 1.2);

            exitProgress += (exitTarget - exitProgress) * 0.055;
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
                model.visible = v.enabled;
                model.material.color.set(v.color);
                model.material.roughness = v.roughness;
                model.material.metalness = v.metalness;
                model.material.clearcoat = v.clearcoat;
                model.material.opacity = 1;
            }

            particleBurst *= 0.94;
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

            resize();
            composer.render();
            raf = requestAnimationFrame(frame);
        }
        raf = requestAnimationFrame(frame);

        return () => {
            cancelAnimationFrame(raf);
            document.removeEventListener("argo-vehicle-stage", handleVehicleStage);
            document.removeEventListener("argo-shake", handleShake);
            observer.disconnect();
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
