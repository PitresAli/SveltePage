<script>
    import { onMount } from "svelte";
    import * as THREE from 'three';

    let {
        enabled = true,
        size = 65,
        positionX = 0,
        positionY = 5,
        tiltX = 23.5,
        tiltZ = 0,
        rotationY = 0,
        speedY = 0.5,
        opacity = 0.6,
        bumpScale = 0.05,
        dayNightBlend = 0.15,
        timeMode = "realtime",
        manualHour = 12,
        sunIntensity = 1.5,
        ambientLight = 0.08,
        cloudOpacity = 0.45,
        cloudRotation = 0.05,
        cloudSpeed = 0.5,
        cloudSize = 1.007,
        atmosphereSize = 1.25,
        atmosphereIntensity = 0.8,
        atmosphereColorR = 100,
        atmosphereColorG = 150,
        atmosphereColorB = 255,
        atmosphereFalloff = 4.0,
        brightness = 1.0,
        contrast = 1.0,
        dayVibrancy = 1.0,
        nightEmissive = 1.0,
        nightContrast = 1.0,
        nightVibrancy = 1.0,
        sheen = 0.2,
        orthoBlend = 0,
        onupdate = () => {}
    } = $props();

    let container = $state();
    let texturesLoaded = $state(false);
    let renderer, scene, camera;
    let perspCam, orthoCam;
    let tiltGroup;
    let earthMesh, cloudsMesh, innerAtmoMesh, outerAtmoMesh;
    let directionalLight, ambientLightObj;
    let mounted = false;
    let renderRequested = false;

    let animatedRotationY = 0;
    let animatedCloudRotation = 0;
    let lastTime = 0;

    const textureLoader = new THREE.TextureLoader();
    let textures = {};
    let materials = {};

    function requestRender() {
        if (!renderRequested && mounted) {
            renderRequested = true;
            requestAnimationFrame(render);
        }
    }

    function render(time) {
        renderRequested = false;

        if (!lastTime) lastTime = time;
        const dt = time - lastTime;
        lastTime = time;

        if (speedY !== 0) {
            animatedRotationY += (speedY * 0.0001) * dt;
            updateScene();
        }
        
        if (cloudSpeed !== 0) {
            animatedCloudRotation += (cloudSpeed * 0.0001) * dt;
            updateScene();
        }

        if (renderer && scene && camera) {
            renderer.render(scene, camera);
            onupdate();
        }

        if ((speedY !== 0 || cloudSpeed !== 0) && mounted) {
            requestRender();
        }
    }

    function updateScene() {
        if (!mounted || !scene) return;

        const aspect = window.innerWidth / window.innerHeight;

        // Camera positioning
        const distance = 5 / (size / 100);
        camera.position.z = distance;
        camera.position.x = -(positionX / 100) * distance * 0.5;
        camera.position.y = -(positionY / 100) * distance * 0.5;

        // Ortho blend
        perspCam.aspect = aspect;
        perspCam.updateProjectionMatrix();

        const vh = 2 * Math.tan((45 * Math.PI / 180) / 2) * distance;
        orthoCam.left = -vh * aspect / 2;
        orthoCam.right = vh * aspect / 2;
        orthoCam.top = vh / 2;
        orthoCam.bottom = -vh / 2;
        orthoCam.updateProjectionMatrix();

        if (orthoBlend <= 0) {
            camera.projectionMatrix.copy(perspCam.projectionMatrix);
        } else if (orthoBlend >= 1) {
            camera.projectionMatrix.copy(orthoCam.projectionMatrix);
        } else {
            for (let i = 0; i < 16; i++) {
                camera.projectionMatrix.elements[i] =
                    perspCam.projectionMatrix.elements[i] * (1 - orthoBlend) +
                    orthoCam.projectionMatrix.elements[i] * orthoBlend;
            }
        }
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

        // Tilt & rotation
        if (tiltGroup) {
            tiltGroup.rotation.x = tiltX * Math.PI / 180;
            tiltGroup.rotation.z = tiltZ * Math.PI / 180;
        }

        if (earthMesh) earthMesh.rotation.y = (rotationY * Math.PI / 180) + animatedRotationY;
        if (cloudsMesh) {
            cloudsMesh.rotation.y = (rotationY * Math.PI / 180) + animatedRotationY + (cloudRotation * Math.PI / 180) + animatedCloudRotation;
            cloudsMesh.scale.setScalar(cloudSize);
        }

        // Lighting
        ambientLightObj.intensity = ambientLight;
        directionalLight.intensity = sunIntensity;

        // Sun position from time
        let hour = manualHour;
        if (timeMode === "realtime") {
            const now = new Date();
            hour = now.getHours() + now.getMinutes() / 60;
        }

        const angle = ((hour - 12) / 24) * Math.PI * 2;
        const sunPos = new THREE.Vector3(Math.sin(angle) * 5, 0, Math.cos(angle) * 5);
        directionalLight.position.copy(sunPos);

        // Update earth shader uniforms
        if (materials.earth && materials.earth.userData.shader) {
            const s = materials.earth.userData.shader;
            s.uniforms.uSunDirection.value.copy(sunPos).normalize();
            s.uniforms.uTerminatorWidth.value = dayNightBlend;
            s.uniforms.uNightIntensity.value = nightEmissive * 2.5;
            s.uniforms.uBrightness.value = brightness;
            s.uniforms.uContrast.value = contrast;
            s.uniforms.uDayVibrancy.value = dayVibrancy;
            s.uniforms.uNightContrast.value = nightContrast;
            s.uniforms.uNightVibrancy.value = nightVibrancy;
            s.uniforms.uCloudRotation.value = (cloudRotation * Math.PI / 180) + animatedCloudRotation;
        }

        if (materials.earth) {
            materials.earth.normalScale.set(bumpScale * 5, bumpScale * 5);
            materials.earth.opacity = opacity;
            materials.earth.sheen = sheen;
            materials.earth.sheenColor = new THREE.Color(0xffffff);
        }

        // Update cloud shader uniforms
        if (materials.clouds && materials.clouds.userData.shader) {
            const s = materials.clouds.userData.shader;
            s.uniforms.uSunDirection.value.copy(sunPos).normalize();
            s.uniforms.uCloudOpacity.value = cloudOpacity;
        }

        if (materials.atmosphere) {
            materials.atmosphere.uniforms.uIntensity.value = atmosphereIntensity;
            materials.atmosphere.uniforms.uAtmoColor.value.setRGB(atmosphereColorR / 255, atmosphereColorG / 255, atmosphereColorB / 255);
            materials.atmosphere.uniforms.uAtmosphereSize.value = 1.0 + (atmosphereSize * 0.15);
            materials.atmosphere.uniforms.uAtmosphereFalloff.value = atmosphereFalloff;
            innerAtmoMesh.scale.setScalar(1.0 + (atmosphereSize * 0.15));
            materials.atmosphere.uniforms.uSunDirection.value.copy(sunPos);
            materials.atmosphere.uniforms.uOrthoBlend.value = orthoBlend;
            const camDir = new THREE.Vector3();
            camera.getWorldDirection(camDir);
            materials.atmosphere.uniforms.uCameraForward.value.copy(camDir);
        }

        requestRender();
    }

    onMount(() => {
        mounted = true;
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
        perspCam = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
        orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0;
        if (container) container.appendChild(renderer.domElement);

        ambientLightObj = new THREE.AmbientLight(0x0a0a1a, ambientLight);
        scene.add(ambientLightObj);

        directionalLight = new THREE.DirectionalLight(0xfff5e6, sunIntensity);
        scene.add(directionalLight);

        tiltGroup = new THREE.Group();
        scene.add(tiltGroup);

        const radius = 2;
        const segments = 96;
        const geometry = new THREE.SphereGeometry(radius, segments, segments);

        // ─── EARTH MATERIAL (MeshPhysicalMaterial for Sheen) ───
        materials.earth = new THREE.MeshPhysicalMaterial({
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 1.0,
            roughness: 0.8,
            metalness: 0.1,
            clearcoat: 0.1,
            clearcoatRoughness: 0.4,
            sheen: sheen,
            sheenColor: new THREE.Color(0xffffff),
            transparent: true,
            opacity: opacity
        });

        const loadingManager = new THREE.LoadingManager();
        loadingManager.onLoad = () => {
            texturesLoaded = true;
            applyTextures();
        };

        const textureLoader = new THREE.TextureLoader(loadingManager);
        textures.day = textureLoader.load('/images/earth/4k_earth_daymap.jpg');
        textures.night = textureLoader.load('/images/earth/8k_earth_nightmap.jpg');
        textures.clouds = textureLoader.load('/images/earth/4k_earth_clouds.jpg');
        textures.normal = textureLoader.load('/images/earth/2k_earth_normal_map.jpg');
        textures.specular = textureLoader.load('/images/earth/2k_earth_specular_map.jpg');

        function applyTextures() {
            // Set anisotropic filtering on all textures
            const maxAniso = renderer.capabilities.getMaxAnisotropy();
            Object.values(textures).forEach(t => { t.anisotropy = maxAniso; });

            materials.earth.map = textures.day;
            materials.earth.normalMap = textures.normal;
            materials.earth.normalScale = new THREE.Vector2(bumpScale * 5, bumpScale * 5);
            materials.earth.roughnessMap = textures.specular;
            materials.earth.emissiveMap = textures.night;
            materials.earth.emissive = new THREE.Color(0xffffcc);
            materials.earth.emissiveIntensity = 1.0;

            materials.earth.onBeforeCompile = (shader) => {
                // Inject custom uniforms
                shader.uniforms.uSunDirection = { value: new THREE.Vector3(1, 0, 0) };
                shader.uniforms.uTerminatorWidth = { value: dayNightBlend };
                shader.uniforms.uNightIntensity = { value: nightEmissive * 2.5 };
                shader.uniforms.uBrightness = { value: brightness };
                shader.uniforms.uContrast = { value: contrast };
                shader.uniforms.uDayVibrancy = { value: dayVibrancy };
                shader.uniforms.uNightContrast = { value: nightContrast };
                shader.uniforms.uNightVibrancy = { value: nightVibrancy };
                shader.uniforms.tClouds = { value: textures.clouds };
                shader.uniforms.uCloudRotation = { value: (cloudRotation * Math.PI / 180) + animatedCloudRotation };

                materials.earth.userData.shader = shader;

                // Prepend uniforms to fragment shader
                shader.fragmentShader =
                    `uniform vec3 uSunDirection;
                     uniform float uTerminatorWidth;
                     uniform float uNightIntensity;
                     uniform float uBrightness;
                     uniform float uContrast;
                     uniform float uDayVibrancy;
                     uniform float uNightContrast;
                     uniform float uNightVibrancy;
                     uniform sampler2D tClouds;
                     uniform float uCloudRotation;
                    ` + shader.fragmentShader;

                // ── Brightness, Contrast, Vibrancy, and Cloud Shadows ──
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <map_fragment>',
                    `
                    #include <map_fragment>
                    #ifdef USE_MAP
                        // Sample cloud texture to create shadows on the surface
                        vec2 cloudUv = vMapUv;
                        cloudUv.x -= uCloudRotation / (2.0 * 3.14159265);
                        float cloudShadow = texture2D(tClouds, cloudUv).r;
                        
                        // Fake parallax offset based on sun direction
                        vec3 wNorm = normalize((viewMatrix * vec4(vNormal, 0.0)).xyz * -1.0); // Rough approximation for world normal
                        float sDot = dot(wNorm, normalize(uSunDirection));
                        
                        // Darken diffuse where clouds are (only on sunlit side)
                        float shadowIntensity = cloudShadow * smoothstep(-0.2, 0.2, sDot) * 0.6;
                        diffuseColor.rgb *= 1.0 - shadowIntensity;

                        // Apply Day Vibrancy
                        float dayLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                        diffuseColor.rgb = mix(vec3(dayLuma), diffuseColor.rgb, uDayVibrancy);
                        
                        // Apply Day Contrast (centered around 0.5)
                        diffuseColor.rgb = ((diffuseColor.rgb - 0.5) * max(uContrast, 0.0)) + 0.5;
                        
                        // Apply Day Brightness
                        diffuseColor.rgb *= uBrightness;
                        
                        // Clamp to prevent negative diffuse colors (which cause magenta/cyan lighting glitches)
                        diffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.0);
                    #endif
                    `
                );

                // ── Roughness: Invert specular map so oceans are smooth, land is rough ──
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <roughnessmap_fragment>',
                    `
                    float roughnessFactor = roughness;
                    #ifdef USE_ROUGHNESSMAP
                        vec4 texelRoughness = texture2D(roughnessMap, vRoughnessMapUv);
                        // Specular map: white = ocean (reflective), black = land (rough)
                        float oceanMask = texelRoughness.r;
                        roughnessFactor = mix(0.95, 0.08, oceanMask);
                    #endif
                    `
                );

                // ── Day/Night emissive blending with proper terminator and contrast/vibrancy ──
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <emissivemap_fragment>',
                    `
                    #ifdef USE_EMISSIVEMAP
                        vec4 emissiveColor = texture2D(emissiveMap, vEmissiveMapUv);
                        
                        // Apply Night Vibrancy
                        float nightLuma = dot(emissiveColor.rgb, vec3(0.299, 0.587, 0.114));
                        emissiveColor.rgb = mix(vec3(nightLuma), emissiveColor.rgb, uNightVibrancy);
                        
                        // Apply Night Contrast
                        emissiveColor.rgb = ((emissiveColor.rgb - 0.5) * max(uNightContrast, 0.0)) + 0.5;
                        emissiveColor.rgb = max(emissiveColor.rgb, vec3(0.0));

                        // We can use the normal calculated in normal_fragment_begin here
                        vec3 wNormal2 = normalize(inverseTransformDirection(normal, viewMatrix));
                        float sunDot2 = dot(wNormal2, normalize(uSunDirection));

                        // Multi-band terminator for realistic transition
                        float directCutoff = smoothstep(uTerminatorWidth * 0.5, -uTerminatorWidth * 0.3, sunDot2);
                        
                        // Combine: city lights appear in twilight, full brightness in night
                        float nightMix = directCutoff;

                        // Boost city lights
                        vec3 cityLights = emissiveColor.rgb * emissive * uNightIntensity * nightMix;

                        // Add a subtle blue ambient scatter to the dark side
                        float deepNight = smoothstep(0.1, -0.6, sunDot2);
                        vec3 nightAmbient = vec3(0.005, 0.008, 0.025) * deepNight;

                        totalEmissiveRadiance = cityLights + nightAmbient;
                    #endif
                    `
                );

                // ── Darken the diffuse contribution on the night side ──
                // This ensures the albedo map goes truly dark, not just "unlit grey"
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <lights_physical_fragment>',
                    `
                    #include <lights_physical_fragment>

                    // Reduce any remaining light leaking to the night side
                    vec3 wN = normalize(inverseTransformDirection(normal, viewMatrix));
                    float dayFade = smoothstep(-0.05, 0.15, dot(wN, normalize(uSunDirection)));
                    reflectedLight.directDiffuse *= dayFade;
                    reflectedLight.directSpecular *= dayFade;
                    `
                );
            };

            materials.earth.needsUpdate = true;

            // ── CLOUD MATERIAL (custom shader) ──────────────────────
            materials.clouds.alphaMap = textures.clouds;

            materials.clouds.onBeforeCompile = (shader) => {
                shader.uniforms.uSunDirection = { value: new THREE.Vector3(1, 0, 0) };
                shader.uniforms.uCloudOpacity = { value: cloudOpacity };
                materials.clouds.userData.shader = shader;

                shader.fragmentShader =
                    `uniform vec3 uSunDirection;
                     uniform float uCloudOpacity;
                    ` + shader.fragmentShader;

                // Replace the opacity/alpha logic to make clouds sun-aware
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <emissivemap_fragment>',
                    `
                    #include <emissivemap_fragment>

                    // Sun-aware cloud illumination
                    vec3 cloudWorldNormal = normalize(inverseTransformDirection(normal, viewMatrix));
                    float cloudSunDot = dot(cloudWorldNormal, normalize(uSunDirection));

                    // Day side: clouds are bright white, lit by the sun
                    // Terminator: orange/pink scattering
                    // Night side: very faint blue-grey from earthshine + moonlight

                    float cloudDay = smoothstep(-0.15, 0.3, cloudSunDot);
                    float cloudTerminator = smoothstep(-0.3, 0.0, cloudSunDot) * (1.0 - smoothstep(0.0, 0.3, cloudSunDot));

                    // Earthshine: the night side of clouds gets a tiny bit of light reflected from the earth
                    float earthshine = smoothstep(0.1, -0.5, cloudSunDot) * 0.04;

                    // Mix cloud color based on sun position
                    vec3 dayColor = vec3(1.0);
                    vec3 terminatorColor = vec3(1.0, 0.6, 0.35);
                    vec3 nightColor = vec3(0.06, 0.08, 0.14);

                    vec3 cloudColor = dayColor * cloudDay
                                    + terminatorColor * cloudTerminator * 0.6
                                    + nightColor * earthshine;

                    // Override the diffuse color
                    diffuseColor.rgb = cloudColor;
                    `
                );
            };
            materials.clouds.needsUpdate = true;

            updateScene();
            requestRender();
        }

        earthMesh = new THREE.Mesh(geometry, materials.earth);
        tiltGroup.add(earthMesh);

        // ─── CLOUDS ─────────────────────────────────────────────
        materials.clouds = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: cloudOpacity,
            alphaMap: null, // set after load
            blending: THREE.NormalBlending,
            depthWrite: false,
            roughness: 1.0,
            metalness: 0.0,
        });
        cloudsMesh = new THREE.Mesh(
            new THREE.SphereGeometry(radius * 1.0, segments, segments),
            materials.clouds
        );
        cloudsMesh.scale.setScalar(cloudSize);
        tiltGroup.add(cloudsMesh);
        // ─── ATMOSPHERE (Fresnel Rim Glow) ───
        materials.atmosphere = new THREE.ShaderMaterial({
            uniforms: {
                uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
                uAtmoColor: { value: new THREE.Color(atmosphereColorR / 255, atmosphereColorG / 255, atmosphereColorB / 255) },
                uIntensity: { value: atmosphereIntensity },
                uAtmosphereSize: { value: 1.0 + (atmosphereSize * 0.15) },
                uAtmosphereFalloff: { value: atmosphereFalloff },
                uOrthoBlend: { value: orthoBlend },
                uCameraForward: { value: new THREE.Vector3(0, 0, -1) }
            },
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vPosition;
                varying vec3 vSphereCenter;
                void main() {
                    vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
                    vec4 worldPos = modelMatrix * vec4(position, 1.0);
                    vPosition = worldPos.xyz;
                    vSphereCenter = modelMatrix[3].xyz;
                    gl_Position = projectionMatrix * viewMatrix * worldPos;
                }
            `,
            fragmentShader: `
                uniform vec3 uSunDirection;
                uniform vec3 uAtmoColor;
                uniform float uIntensity;
                uniform float uAtmosphereSize;
                uniform float uAtmosphereFalloff;
                uniform float uOrthoBlend;
                uniform vec3 uCameraForward;
                
                varying vec3 vNormal;
                varying vec3 vPosition;
                varying vec3 vSphereCenter;

                void main() {
                    vec3 perspViewDir = normalize(cameraPosition - vPosition);
                    vec3 viewDirection = normalize(mix(perspViewDir, -uCameraForward, uOrthoBlend));
                    vec3 normal = normalize(vNormal);

                    // Fresnel rim effect
                    float dotVN = max(dot(viewDirection, normal), 0.0);
                    float edge = 1.0 - dotVN;
                    
                    // Tune the falloff power based on atmosphere size.
                    // We want the glow to be thick and smooth.
                    float glow = pow(edge, max(uAtmosphereFalloff, 0.1));
                    
                    // Sun lighting (day/night transition)
                    float sunIntensity = dot(normal, uSunDirection);
                    float sunGlow = smoothstep(-0.25, 0.5, sunIntensity);
                    
                    // Combine color
                    vec3 finalColor = uAtmoColor * glow * sunGlow * uIntensity * 1.5;
                    
                    // Fade out at the absolute geometry edge to prevent sharp polygon clipping lines
                    float geometryFade = smoothstep(0.0, 0.1, dotVN);
                    vec3 finalColorFaded = finalColor * geometryFade;
                    
                    // Since the canvas is transparent, outputting alpha=1.0 for black pixels
                    // causes the browser compositor to draw black over the HTML background.
                    // Instead, use the luminance of the glow as the alpha channel.
                    float luminance = max(max(finalColorFaded.r, finalColorFaded.g), finalColorFaded.b);
                    
                    gl_FragColor = vec4(finalColorFaded, luminance);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
            depthWrite: false
        });

        innerAtmoMesh = new THREE.Mesh(
            new THREE.SphereGeometry(radius * 1.0, segments, segments),
            materials.atmosphere
        );
        innerAtmoMesh.scale.setScalar(1.0 + (atmosphereSize * 0.15)); 
        tiltGroup.add(innerAtmoMesh);

        updateScene();

        const onResize = () => {
            renderer.setSize(window.innerWidth, window.innerHeight);
            updateScene();
        };
        window.addEventListener("resize", onResize);

        const timeInterval = setInterval(() => {
            if (timeMode === "realtime") updateScene();
        }, 60000);

        return () => {
            clearInterval(timeInterval);
            window.removeEventListener("resize", onResize);
            if (renderer) {
                renderer.dispose();
                container?.removeChild(renderer.domElement);
            }
        };
    });

    $effect(() => {
        const _ = [
            size, positionX, positionY, tiltX, tiltZ, rotationY, speedY, cloudSpeed, cloudSize, opacity, bumpScale, sheen, dayNightBlend,
            timeMode, manualHour, sunIntensity, ambientLight, cloudOpacity, cloudRotation,
            atmosphereIntensity, atmosphereColorR, atmosphereColorG, atmosphereColorB, atmosphereFalloff, atmosphereSize,
            brightness, contrast, dayVibrancy, nightEmissive, nightContrast, nightVibrancy, orthoBlend
        ];
        updateScene();
    });
</script>

<div
    bind:this={container}
    class="earth-globe fixed inset-0 pointer-events-none transition-opacity duration-1000 ease-in-out"
    style="opacity: {texturesLoaded ? '1' : '0.001'}; z-index: -1;"
></div>
