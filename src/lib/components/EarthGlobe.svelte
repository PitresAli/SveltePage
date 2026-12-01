<script>
    import { onMount, untrack } from "svelte";
    import * as THREE from 'three';
    import { createContactBloom } from '$lib/contactBloom.js';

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
        cloudHue = 0, cloudVibrancy = 1, cloudSaturation = 1, nightHue = 0,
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
        textureQuality = 'auto',
        revealDelay = 650,
        fadeDuration = 2200,
        scaleRevealEnabled = true,
        scaleRevealFrom = 0,
        scaleRevealTo = 200,
        scaleRevealDuration = 2200,
        liquidTextureEnabled = false,
        liquidTextureAmount = 0,
        liquidTextureFrequency = 2.4,
        liquidTextureSpeed = 0.12,
        liquidTextureDirection = 18,
        liquidTextureComplexity = 1,
        liquidDayAmount = 1,
        liquidNightAmount = 1,
        liquidCloudAmount = 1,
        contactText = null,
        contactHoverIndex = -1,
        contactSun = null,
        contactHover = null,
        refractionEnabled = false,
        bloom = null,
        onupdate = () => {}
    } = $props();

    let container = $state();
    let texturesLoaded = $state(false);
    let renderer, scene, camera;
    let bloomPass, bloomLayers;
    let perspCam, orthoCam;
    let tiltGroup;
    let earthMesh, cloudsMesh, contactTextMesh, innerAtmoMesh, outerAtmoMesh;
    let directionalLight, ambientLightObj;
    let mounted = false;
    let renderFrame = null;
    let revealProgress = $state(0);
    let scaleRevealProgress = $state(0);
    let revealStartedAt = 0;
    let revealTimer;
    let revealPending = false;
    function scheduleReveal() {
        if (!texturesLoaded || revealStartedAt > 0 || revealPending || document.documentElement.dataset.navigationCovered === 'true' || document.querySelector('.navigation-loader')) return;
        clearTimeout(revealTimer);
        revealTimer = setTimeout(() => {
            // Begin on a rendered frame, after shader compilation and the page cover.
            revealPending = true;
            requestRender();
        }, Math.max(0, revealDelay));
    }
    let contactGeometryVersion = 0;
    let contactMaskCanvas, contactMaskContext;
    let contactHitCanvas, contactHitContext;
    let contactMaskDirty = true;
    let contactBoundsDirty = true;
    let contactBounds = [];
    let contactMaskVersion = 0;
    const contactFontCache = new Map();

    let animatedRotationY = 0;
    let animatedCloudRotation = 0;
    let lastTime = 0;
    let lastRealtimeMinute = null;

    const textureLoader = new THREE.TextureLoader();
    let textures = {};
    let materials = {};

    function contactFontUrl(family, weight) {
        const suffix = weight >= 650 ? 'Bold'
            : weight >= 550 ? 'Semibold'
                : weight >= 450 ? 'Medium'
                    : weight >= 350 ? 'Regular'
                        : weight >= 250 ? 'Light' : 'Extralight';
        if (family === 'NeueMetanaNext') return '/fonts/NeueMetanaNext/NeueMetanaNext-SemiBold.otf';
        if (family === 'ClashDisplay') return `/fonts/ClashDisplay/fonts/ClashDisplay-${suffix}.ttf`;
        if (family === 'Panchang') return `/fonts/Panchang/fonts/Panchang-${suffix}.ttf`;
        return weight >= 600
            ? '/fonts/NeueMetana/NeueMetana-Bold.otf'
            : '/fonts/NeueMetana/NeueMetana-Regular.otf';
    }

    async function loadContactFont(family, weight) {
        const url = contactFontUrl(family, weight);
        if (!contactFontCache.has(url)) {
            contactFontCache.set(url, Promise.all([import('opentype.js'), fetch(url)])
                .then(async ([openTypeModule, response]) => {
                    if (!response.ok) throw new Error(`Could not load contact font: ${url}`);
                    const buffer = await response.arrayBuffer();
                    const parse = openTypeModule.parse || openTypeModule.default?.parse;
                    if (!parse) throw new Error('OpenType parser is unavailable');
                    return parse(buffer);
                }));
        }
        return contactFontCache.get(url);
    }

    function disposeContactGeometry() {
        if (!contactTextMesh) return;
        for (const child of [...contactTextMesh.children]) {
            child.traverse((part) => {
                part.geometry?.dispose();
                if (Array.isArray(part.material)) part.material.forEach((material) => material.dispose());
                else part.material?.dispose();
            });
            contactTextMesh.remove(child);
        }
    }

    function outlineShapes(font, value) {
        const outline = font.getPath(value, 0, 0, 1);
        const shapePath = new THREE.ShapePath();
        for (const command of outline.commands) {
            if (command.type === 'M') shapePath.moveTo(command.x, -command.y);
            else if (command.type === 'L') shapePath.lineTo(command.x, -command.y);
            else if (command.type === 'C') shapePath.bezierCurveTo(
                command.x1, -command.y1, command.x2, -command.y2, command.x, -command.y
            );
            else if (command.type === 'Q') shapePath.quadraticCurveTo(
                command.x1, -command.y1, command.x, -command.y
            );
            else if (command.type === 'Z') shapePath.currentPath?.closePath();
        }
        return shapePath.toShapes(false);
    }

    function curvedTextGeometry(font, value, longitude, latitude, arcWidth, surfaceRadius, text) {
        const depth = text.bevelDepth ?? 0.035;
        const bevelSize = Math.min(text.bevelSize ?? 0.012, depth * 0.48);
        const geometry = new THREE.ExtrudeGeometry(outlineShapes(font, value), {
            curveSegments: 24,
            steps: 1,
            depth,
            bevelEnabled: bevelSize > 0.0001,
            bevelThickness: bevelSize,
            bevelSize,
            bevelSegments: 3
        });
        geometry.computeBoundingBox();
        const bounds = geometry.boundingBox;
        if (!bounds || bounds.isEmpty()) {
            geometry.dispose();
            return null;
        }

        const width = Math.max(bounds.max.x - bounds.min.x, 0.001);
        const centerX = (bounds.min.x + bounds.max.x) * 0.5;
        const centerY = (bounds.min.y + bounds.max.y) * 0.5;
        const height = Math.max(bounds.max.y - bounds.min.y, 0.001);
        const angularScale = arcWidth / width;
        const positions = geometry.attributes.position;
        const textCoords = new Float32Array(positions.count * 2);
        let minLongitude = Infinity, maxLongitude = -Infinity;
        let minLatitude = Infinity, maxLatitude = -Infinity;
        for (let vertex = 0; vertex < positions.count; vertex++) {
            const localX = positions.getX(vertex);
            const localY = positions.getY(vertex);
            const localZ = positions.getZ(vertex);
            const vertexLongitude = longitude + (localX - centerX) * angularScale;
            const vertexLatitude = latitude + (localY - centerY) * angularScale;
            minLongitude = Math.min(minLongitude, vertexLongitude);
            maxLongitude = Math.max(maxLongitude, vertexLongitude);
            minLatitude = Math.min(minLatitude, vertexLatitude);
            maxLatitude = Math.max(maxLatitude, vertexLatitude);
            const cosLatitude = Math.cos(vertexLatitude);
            const radius = surfaceRadius + localZ * angularScale * 0.45;
            positions.setXYZ(
                vertex,
                radius * Math.sin(vertexLongitude) * cosLatitude,
                radius * Math.sin(vertexLatitude),
                radius * Math.cos(vertexLongitude) * cosLatitude
            );
            textCoords[vertex * 2] = (localX - bounds.min.x) / width;
            textCoords[vertex * 2 + 1] = (localY - bounds.min.y) / height;
        }
        geometry.setAttribute('aTextCoord', new THREE.BufferAttribute(textCoords, 2));
        geometry.userData.sphericalBounds = { minLongitude, maxLongitude, minLatitude, maxLatitude };
        positions.needsUpdate = true;
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        return geometry;
    }

    function contactTextMaterial(text, baseColor, alpha, lineIndex) {
        const highlightColor = new THREE.Color(
            (text.highlightR ?? 255) / 255,
            (text.highlightG ?? 244) / 255,
            (text.highlightB ?? 214) / 255
        );
        return new THREE.ShaderMaterial({
            uniforms: {
                uBaseColor: { value: baseColor },
                uShadowColor: { value: new THREE.Color((text.shadowR ?? 3) / 255, (text.shadowG ?? 8) / 255, (text.shadowB ?? 24) / 255) },
                uHighlightColor: { value: highlightColor },
                uSunColor: { value: new THREE.Color((contactSun?.colorR ?? 255) / 255, (contactSun?.colorG ?? 226) / 255, (contactSun?.colorB ?? 196) / 255) },
                uLightDirection: { value: new THREE.Vector3(1, 0.25, 1).normalize() },
                uOpacity: { value: alpha },
                uEmissive: { value: text.emissiveIntensity ?? 0.2 },
                uRoughness: { value: text.roughness ?? 0.38 },
                uMetalness: { value: text.metalness ?? 0.12 },
                uHighlightIntensity: { value: (text.highlightEnabled ?? true) ? (text.highlightIntensity ?? 0.55) : 0 },
                uHighlightSharpness: { value: text.highlightSharpness ?? 0.62 },
                uRimIntensity: { value: text.rimIntensity ?? 0.24 },
                uShadowOpacity: { value: (text.shadowEnabled ?? true) ? (text.shadowOpacity ?? 0.42) : 0 },
                uShadowSoftness: { value: text.shadowSoftness ?? 0.55 },
                uHover: { value: 0 },
                uHoverIntensity: { value: contactHover?.innerGlowOpacity ?? 0.72 },
                uShimmerProgress: { value: 1 },
                uShimmerEnabled: { value: contactHover?.shimmerEnabled === false ? 0 : 1 },
                uShimmerBrightness: { value: contactHover?.shimmerBrightness ?? 1.2 },
                uShimmerWidth: { value: contactHover?.shimmerWidth ?? 0.22 },
                uShimmerColorMix: { value: contactHover?.shimmerColorMix ?? 1 },
                uStretchScale: { value: new THREE.Vector2(1, 1) },
                uStretchPivot: { value: new THREE.Vector2(0, 0) },
                uTime: { value: 0 },
                uSunEnabled: { value: contactSun?.enabled ? 1 : 0 },
                uSunAngle: { value: THREE.MathUtils.degToRad(contactSun?.angle ?? 118) },
                uSunPosition: { value: (contactSun?.position ?? 48) / 100 },
                uSunWidth: { value: Math.max(0.01, (contactSun?.spread ?? 14) / 100) },
                uSunIntensity: { value: contactSun?.intensity ?? 0.52 },
                uSunSpeed: { value: contactSun?.speed ?? 0.12 },
                uEdgeOnly: { value: contactSun?.edgeOnly ? 1 : 0 }
            },
            vertexShader: `
                attribute vec2 aTextCoord;
                uniform float uHover;
                uniform vec2 uStretchScale;
                uniform vec2 uStretchPivot;
                varying vec3 vWorldPosition;
                varying vec3 vWorldNormal;
                varying vec2 vTextCoord;
                void main() {
                    float radius = length(position);
                    float longitude = atan(position.x, position.z);
                    float latitude = asin(clamp(position.y / max(radius, 0.0001), -1.0, 1.0));
                    vec2 animatedScale = mix(vec2(1.0), uStretchScale, uHover);
                    longitude = uStretchPivot.x + (longitude - uStretchPivot.x) * animatedScale.x;
                    latitude = uStretchPivot.y + (latitude - uStretchPivot.y) * animatedScale.y;
                    vec3 stretchedPosition = vec3(
                        radius * sin(longitude) * cos(latitude),
                        radius * sin(latitude),
                        radius * cos(longitude) * cos(latitude)
                    );
                    vec4 worldPosition = modelMatrix * vec4(stretchedPosition, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    vWorldNormal = normalize(mat3(modelMatrix) * normal);
                    vTextCoord = aTextCoord;
                    gl_Position = projectionMatrix * viewMatrix * worldPosition;
                }
            `,
            fragmentShader: `
                uniform vec3 uBaseColor;
                uniform vec3 uShadowColor;
                uniform vec3 uHighlightColor;
                uniform vec3 uSunColor;
                uniform vec3 uLightDirection;
                uniform float uOpacity;
                uniform float uEmissive;
                uniform float uRoughness;
                uniform float uMetalness;
                uniform float uHighlightIntensity;
                uniform float uHighlightSharpness;
                uniform float uRimIntensity;
                uniform float uShadowOpacity;
                uniform float uShadowSoftness;
                uniform float uHover;
                uniform float uHoverIntensity;
                uniform float uShimmerProgress;
                uniform float uShimmerEnabled;
                uniform float uShimmerBrightness;
                uniform float uShimmerWidth;
                uniform float uShimmerColorMix;
                uniform float uTime;
                uniform float uSunEnabled;
                uniform float uSunAngle;
                uniform float uSunPosition;
                uniform float uSunWidth;
                uniform float uSunIntensity;
                uniform float uSunSpeed;
                uniform float uEdgeOnly;
                varying vec3 vWorldPosition;
                varying vec3 vWorldNormal;
                varying vec2 vTextCoord;
                void main() {
                    vec3 normal = normalize(vWorldNormal);
                    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
                    vec3 lightDirection = normalize(uLightDirection);
                    float lightFacing = dot(normal, lightDirection);
                    float diffuse = smoothstep(-0.32, 0.72, lightFacing);
                    float shadowWidth = mix(0.12, 0.72, clamp(uShadowSoftness, 0.0, 1.0));
                    float shadowMask = 1.0 - smoothstep(-shadowWidth, shadowWidth, lightFacing);
                    vec3 color = uBaseColor * mix(0.46, 1.0, diffuse);
                    color = mix(color, uShadowColor, shadowMask * uShadowOpacity);

                    vec3 halfVector = normalize(lightDirection + viewDirection);
                    float specularPower = mix(18.0, 180.0, clamp(uHighlightSharpness, 0.0, 1.0))
                        * mix(1.15, 0.42, clamp(uRoughness, 0.0, 1.0));
                    float specular = pow(max(dot(normal, halfVector), 0.0), specularPower);
                    float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 2.4);
                    float materialHighlight = specular * mix(0.55, 1.25, uMetalness) + fresnel * uRimIntensity;
                    color += uHighlightColor * materialHighlight * uHighlightIntensity;

                    float sweepAngle = uSunAngle + uTime * uSunSpeed;
                    vec2 sweepDirection = vec2(cos(sweepAngle), sin(sweepAngle));
                    float sweepCoordinate = dot(vTextCoord - 0.5, sweepDirection) + 0.5;
                    float sweepBand = 1.0 - smoothstep(uSunWidth * 0.35, uSunWidth, abs(sweepCoordinate - uSunPosition));
                    float bevelPreference = mix(1.0, smoothstep(0.08, 0.72, fresnel + specular), uEdgeOnly);
                    color += uSunColor * sweepBand * bevelPreference * uSunIntensity * uSunEnabled;

                    float shimmerCenter = mix(-0.24, 1.24, smoothstep(0.0, 1.0, uShimmerProgress));
                    float shimmerBand = 1.0 - smoothstep(uShimmerWidth * 0.25, uShimmerWidth, abs(vTextCoord.x - shimmerCenter));
                    float shimmerActive = (1.0 - smoothstep(0.88, 1.0, uShimmerProgress)) * uShimmerEnabled;
                    float settledHighlight = 1.0 - smoothstep(shimmerCenter - 0.16, shimmerCenter + 0.02, vTextCoord.x);
                    settledHighlight = mix(settledHighlight, 1.0, smoothstep(0.84, 1.0, uShimmerProgress));

                    float gradientPosition = clamp(vTextCoord.y * 0.82 + shimmerBand * 0.18, 0.0, 1.0);
                    vec3 shimmerColor = mix(vec3(0.30, 0.86, 1.0), vec3(0.67, 0.34, 1.0), smoothstep(0.0, 0.48, gradientPosition));
                    shimmerColor = mix(shimmerColor, vec3(1.0, 0.40, 0.72), smoothstep(0.48, 0.78, gradientPosition));
                    shimmerColor = mix(shimmerColor, vec3(1.0, 0.88, 0.55), smoothstep(0.78, 1.0, gradientPosition));
                    shimmerColor = mix(uHighlightColor, shimmerColor, clamp(uShimmerColorMix, 0.0, 1.0));

                    float hoverPulse = 0.94 + 0.06 * sin(uTime * 2.4);
                    float hoverLight = uHover * uHoverIntensity * hoverPulse * settledHighlight;
                    color = mix(color, uHighlightColor, hoverLight * 0.26);
                    color += uHighlightColor * hoverLight * (0.24 + specular * 0.62 + fresnel * 0.42);
                    float shimmerLight = smoothstep(0.0, 0.08, uHover) * shimmerBand * shimmerActive * uHoverIntensity * uShimmerBrightness;
                    color += shimmerColor * shimmerLight * (0.24 + specular * 0.62 + fresnel * 0.42);
                    color += uBaseColor * uEmissive * 0.09;
                    gl_FragColor = vec4(color, uOpacity);
                }
            `,
            transparent: alpha < 0.999,
            depthWrite: true,
            depthTest: true,
            side: THREE.FrontSide,
            toneMapped: false
        });
    }

    function addContactPass(group, geometry, material, renderOrder) {
        if (!geometry) return null;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.renderOrder = renderOrder;
        group.add(mesh);
        return mesh;
    }

    function renderContactMask() {
        if (!contactMaskCanvas || !contactMaskContext || !contactHitCanvas || !contactHitContext || !renderer || !camera || !contactTextMesh) return;
        const width = renderer.domElement.width;
        const height = renderer.domElement.height;
        if (contactMaskCanvas.width !== width || contactMaskCanvas.height !== height) {
            contactMaskCanvas.width = width;
            contactMaskCanvas.height = height;
            contactHitCanvas.width = width;
            contactHitCanvas.height = height;
        }
        const ctx = contactMaskContext;
        const hitCtx = contactHitContext;
        ctx.clearRect(0, 0, width, height);
        hitCtx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#fff';
        const projected = new THREE.Vector3();

        for (let lineIndex = 0; lineIndex < contactTextMesh.children.length; lineIndex++) {
            const lineGroup = contactTextMesh.children[lineIndex];
            const mesh = lineGroup.userData.hitMesh;
            if (!mesh?.geometry) continue;
            hitCtx.fillStyle = `rgb(${Math.min(255, (lineIndex + 1) * 64)},0,0)`;
            mesh.updateWorldMatrix(true, false);
            const positions = mesh.geometry.attributes.position;
            const indices = mesh.geometry.index;
            const triangleCount = indices ? indices.count : positions.count;
            for (let offset = 0; offset + 2 < triangleCount; offset += 3) {
                const triangle = [];
                ctx.beginPath();
                let visible = true;
                for (let corner = 0; corner < 3; corner++) {
                    const vertex = indices ? indices.getX(offset + corner) : offset + corner;
                    projected.fromBufferAttribute(positions, vertex).applyMatrix4(mesh.matrixWorld).project(camera);
                    if (projected.z < -1 || projected.z > 1) visible = false;
                    const x = (projected.x + 1) * 0.5 * width;
                    const y = (1 - projected.y) * 0.5 * height;
                    triangle.push([x, y]);
                    if (corner === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                if (visible) {
                    ctx.closePath();
                    ctx.fill();
                    hitCtx.beginPath();
                    triangle.forEach(([x, y], corner) => corner === 0 ? hitCtx.moveTo(x, y) : hitCtx.lineTo(x, y));
                    hitCtx.closePath();
                    hitCtx.fill();
                }
            }
        }
        contactMaskDirty = false;
        contactMaskVersion++;
    }

    async function updateContactGeometry() {
        if (!contactTextMesh) return;
        const version = ++contactGeometryVersion;
        contactBoundsDirty = true;
        disposeContactGeometry();
        contactTextMesh.visible = !!contactText?.enabled;
        if (!contactText?.enabled) {
            requestRender();
            return;
        }

        const layout = contactText.layout || {};
        const text = contactText.text || {};
        const items = text.items || [];
        contactTextMesh.rotation.x = THREE.MathUtils.degToRad(layout.wrapTiltX ?? 0);
        contactTextMesh.rotation.y = THREE.MathUtils.degToRad(layout.wrapTiltY ?? 0);
        try {
            const font = await loadContactFont(text.fontFamily || 'NeueMetana', text.fontWeight ?? 400);
            if (version !== contactGeometryVersion || !contactTextMesh) return;

            const centerLongitude = THREE.MathUtils.degToRad(layout.wrapLongitude ?? -26);
            const centerLatitude = THREE.MathUtils.degToRad(layout.wrapLatitude ?? -8);
            const lineSpacing = THREE.MathUtils.degToRad(layout.wrapLineSpacingDegrees ?? 11);
            const baseArc = THREE.MathUtils.degToRad(layout.wrapArcDegrees ?? 76);
            const textScale = (text.fontScale ?? 1) * (layout.wrapTextScale ?? 1);
            const surfaceRadius = 2 * (1 + (layout.wrapSurfaceOffset ?? 0.025));
            const middle = (items.length - 1) / 2;
            const longitudeStep = (layout.lineStepX ?? 0) * Math.PI;

            items.forEach((item, index) => {
                const lengthFactor = Math.min(0.94, 0.7 + item.text.length * 0.025);
                const lineArc = baseArc * lengthFactor * textScale;
                const lineLatitude = centerLatitude - (index - middle) * lineSpacing;
                const lineLongitude = centerLongitude + (index - middle) * longitudeStep;
                const progress = index / Math.max(items.length - 1, 1);
                const greyMix = (255 - progress * (255 - (text.bottomGrey ?? 203))) / 255;
                const alpha = (text.topOpacity ?? 1) + progress * ((text.bottomOpacity ?? 0.68) - (text.topOpacity ?? 1));
                const lineGroup = new THREE.Group();

                const baseGeometry = curvedTextGeometry(
                    font, item.text, lineLongitude, lineLatitude, lineArc, surfaceRadius, text
                );
                const baseColor = new THREE.Color(
                    (text.colorR ?? 232) / 255 * greyMix,
                    (text.colorG ?? 238) / 255 * greyMix,
                    (text.colorB ?? 255) / 255 * greyMix
                );
                const material = contactTextMaterial(text, baseColor, alpha, index);
                const baseMesh = addContactPass(lineGroup, baseGeometry, material, 4);
                lineGroup.userData.hitMesh = baseMesh;
                lineGroup.userData.textMaterial = material;
                lineGroup.userData.hoverValue = 0;
                lineGroup.userData.lineIndex = index;
                lineGroup.userData.sphericalBounds = baseGeometry.userData.sphericalBounds;

                contactTextMesh.add(lineGroup);
            });
            contactMaskDirty = true;
            contactBoundsDirty = true;
            requestRender();
        } catch (error) {
            console.error(error);
        }
    }

    function applyContactStretch(point, lineGroup) {
        const material = lineGroup.userData.textMaterial;
        const hover = lineGroup.userData.hoverValue ?? 0;
        if (!material?.uniforms || hover <= 0.0001) return point;
        const scale = material.uniforms.uStretchScale.value;
        if (scale.x === 1 && scale.y === 1) return point;
        const pivot = material.uniforms.uStretchPivot.value;
        const radius = point.length();
        let longitude = Math.atan2(point.x, point.z);
        let latitude = Math.asin(THREE.MathUtils.clamp(point.y / Math.max(radius, 0.0001), -1, 1));
        longitude = pivot.x + (longitude - pivot.x) * THREE.MathUtils.lerp(1, scale.x, hover);
        latitude = pivot.y + (latitude - pivot.y) * THREE.MathUtils.lerp(1, scale.y, hover);
        const cosLatitude = Math.cos(latitude);
        return point.set(
            radius * Math.sin(longitude) * cosLatitude,
            radius * Math.sin(latitude),
            radius * Math.cos(longitude) * cosLatitude
        );
    }

    function projectContactBounds() {
        if (!contactTextMesh || !contactText?.enabled || !contactTextMesh.children.length) return [];
        contactTextMesh.updateWorldMatrix(true, false);
        const projected = [];
        for (const lineGroup of contactTextMesh.children) {
            const mesh = lineGroup.userData.hitMesh;
            if (!mesh) continue;
            let minX = 1, minY = 1, maxX = 0, maxY = 0;
            mesh.updateWorldMatrix(true, false);
            const positions = mesh.geometry.attributes.position;
            const point = new THREE.Vector3();
            for (let vertex = 0; vertex < positions.count; vertex++) {
                point.fromBufferAttribute(positions, vertex);
                applyContactStretch(point, lineGroup);
                point.applyMatrix4(mesh.matrixWorld).project(camera);
                const x = (point.x + 1) * 0.5;
                const y = (1 - point.y) * 0.5;
                minX = Math.min(minX, x); minY = Math.min(minY, y);
                maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
            }
            projected.push([
                // Track the generated glyph geometry, with only a small optical
                // allowance for refraction. Large fixed padding made the sun
                // band and hover mask include unrelated planet pixels.
                Math.max(0, minX - 0.012), Math.max(0, minY - 0.015),
                Math.min(1, maxX + 0.012), Math.min(1, maxY + 0.015)
            ]);
        }
        return projected;
    }

    function requestRender() {
        if (renderFrame === null && mounted) {
            renderFrame = requestAnimationFrame(render);
        }
    }

    function updateContactMaterialUniforms(time, dt, snap = false) {
        if (!contactTextMesh) return false;
        const text = contactText?.text || {};
        const azimuth = THREE.MathUtils.degToRad(text.lightAzimuth ?? -32);
        const elevation = THREE.MathUtils.degToRad(text.lightElevation ?? 28);
        const lightDirection = new THREE.Vector3(
            Math.sin(azimuth) * Math.cos(elevation),
            Math.sin(elevation),
            Math.cos(azimuth) * Math.cos(elevation)
        ).normalize();
        let animating = false;
        const hoverSpeed = Math.max(0.02, contactHover?.stretchSpeed ?? contactHover?.transitionSpeed ?? 0.12);
        const hoverStep = snap ? 1 : 1 - Math.exp(-Math.max(dt, 0) * hoverSpeed * 0.055);
        for (const lineGroup of contactTextMesh.children) {
            const material = lineGroup.userData.textMaterial;
            if (!material?.uniforms) continue;
            const target = lineGroup.userData.lineIndex === contactHoverIndex ? 1 : 0;
            const previousTarget = lineGroup.userData.hoverTarget ?? 0;
            if (target === 1 && previousTarget === 0) lineGroup.userData.shimmerStartedAt = time;
            if (target === 0) lineGroup.userData.shimmerStartedAt = 0;
            lineGroup.userData.hoverTarget = target;
            const current = lineGroup.userData.hoverValue ?? 0;
            const next = current + (target - current) * hoverStep;
            const hover = Math.abs(target - next) < 0.002 ? target : next;
            lineGroup.userData.hoverValue = hover;
            if (hover !== current && (contactHover?.stretchEnabled ?? true)) contactBoundsDirty = true;
            if (hover !== target) animating = true;
            material.uniforms.uHover.value = lineGroup.userData.hoverValue;
            material.uniforms.uHoverIntensity.value = contactHover?.innerGlowOpacity ?? 0.72;
            material.uniforms.uShimmerEnabled.value = contactHover?.shimmerEnabled === false ? 0 : 1;
            material.uniforms.uShimmerBrightness.value = contactHover?.shimmerBrightness ?? 1.2;
            material.uniforms.uShimmerWidth.value = contactHover?.shimmerWidth ?? 0.22;
            material.uniforms.uShimmerColorMix.value = contactHover?.shimmerColorMix ?? 1;
            const shimmerStartedAt = lineGroup.userData.shimmerStartedAt ?? 0;
            const shimmerProgress = target === 1 && shimmerStartedAt > 0
                ? Math.min(1, Math.max(0, (time - shimmerStartedAt) / Math.max(150, contactHover?.shimmerDuration ?? 900)))
                : 1;
            material.uniforms.uShimmerProgress.value = shimmerProgress;
            if (shimmerProgress < 1) animating = true;
            const sphericalBounds = lineGroup.userData.sphericalBounds;
            if (sphericalBounds) {
                const longitudeOrigin = contactHover?.longitudeOrigin ?? 'center';
                const latitudeOrigin = contactHover?.latitudeOrigin ?? 'center';
                const longitudePivot = longitudeOrigin === 'left' ? sphericalBounds.minLongitude
                    : longitudeOrigin === 'right' ? sphericalBounds.maxLongitude
                        : (sphericalBounds.minLongitude + sphericalBounds.maxLongitude) * 0.5;
                const latitudePivot = latitudeOrigin === 'bottom' ? sphericalBounds.minLatitude
                    : latitudeOrigin === 'top' ? sphericalBounds.maxLatitude
                        : (sphericalBounds.minLatitude + sphericalBounds.maxLatitude) * 0.5;
                const stretchEnabled = contactHover?.stretchEnabled ?? true;
                material.uniforms.uStretchScale.value.set(
                    stretchEnabled ? contactHover?.longitudeScale ?? 1.12 : 1,
                    stretchEnabled ? contactHover?.latitudeScale ?? 1.04 : 1
                );
                material.uniforms.uStretchPivot.value.set(longitudePivot, latitudePivot);
            }
            material.uniforms.uLightDirection.value.copy(lightDirection);
            material.uniforms.uTime.value = time * 0.001;
            material.uniforms.uSunEnabled.value = contactSun?.enabled ? 1 : 0;
            material.uniforms.uSunAngle.value = THREE.MathUtils.degToRad(contactSun?.angle ?? 118);
            material.uniforms.uSunPosition.value = (contactSun?.position ?? 48) / 100;
            material.uniforms.uSunWidth.value = Math.max(0.01, (contactSun?.spread ?? 14) / 100);
            material.uniforms.uSunIntensity.value = contactSun?.intensity ?? 0.52;
            material.uniforms.uSunSpeed.value = contactSun?.speed ?? 0.12;
            material.uniforms.uEdgeOnly.value = contactSun?.edgeOnly ? 1 : 0;
            material.uniforms.uSunColor.value.setRGB(
                (contactSun?.colorR ?? 255) / 255,
                (contactSun?.colorG ?? 226) / 255,
                (contactSun?.colorB ?? 196) / 255
            );
        }
        return animating;
    }

    function render(time) {
        renderFrame = null;
        if (revealPending) {
            revealStartedAt = time;
            revealPending = false;
        }

        if (revealStartedAt > 0 && revealProgress < 1) {
            const linearProgress = Math.min(1, (time - revealStartedAt) / Math.max(fadeDuration, 100));
            revealProgress = linearProgress * linearProgress * (3 - 2 * linearProgress);
        }
        const scaleAnimating = scaleRevealEnabled && revealStartedAt > 0 && scaleRevealProgress < 1;
        if (scaleAnimating) {
            const linearScaleProgress = Math.min(1, (time - revealStartedAt) / Math.max(scaleRevealDuration, 100));
            scaleRevealProgress = linearScaleProgress * linearScaleProgress * (3 - 2 * linearScaleProgress);
        }

        if (!lastTime) lastTime = time;
        const dt = time - lastTime;
        lastTime = time;

        if (speedY !== 0 || cloudSpeed !== 0) {
            animatedRotationY += (speedY * 0.0001) * dt;
            animatedCloudRotation += (cloudSpeed * 0.0001) * dt;
        }

        if (scaleAnimating || (timeMode === "realtime" && Math.floor(Date.now() / 60000) !== lastRealtimeMinute)) {
            updateScene();
        } else if (speedY !== 0 || cloudSpeed !== 0) {
            updateSceneRotation();
        }

        const contactEffectsAnimating = updateContactMaterialUniforms(time, dt);
        updateLiquidTextureUniforms(time);

        if (renderer && scene && camera) {
            renderer.render(scene, camera);
            if (bloom && bloomLayers.some(({ key, object }) => bloom[key] > 0 && object.visible)) {
                bloomPass ??= createContactBloom(renderer);
                bloomPass.render(scene, camera, bloomLayers, bloom);
            }
            if (refractionEnabled && contactMaskDirty) renderContactMask();
            // The globe and clouds rotate independently of the contact text.
            if (contactBoundsDirty) {
                contactBounds = projectContactBounds();
                contactBoundsDirty = false;
            }
            onupdate({
                texturesLoaded,
                revealProgress,
                contactBounds,
                contactMask: contactMaskCanvas,
                contactHitMap: contactHitCanvas,
                contactMaskVersion
            });
        }

        const sunSweepAnimating = contactSun?.enabled && Math.abs(contactSun?.speed ?? 0) > 0.0001;
        const liquidTextureAnimating = liquidTextureEnabled && liquidTextureAmount > 0.00001 && Math.abs(liquidTextureSpeed) > 0.00001;
        if ((speedY !== 0 || cloudSpeed !== 0 || liquidTextureAnimating || contactEffectsAnimating || sunSweepAnimating || (revealStartedAt > 0 && revealProgress < 1) || (scaleRevealEnabled && revealStartedAt > 0 && scaleRevealProgress < 1)) && mounted) {
            requestRender();
        }
    }

    // This is deliberately sampled in each material shader: it moves the map
    // pixels over the sphere, rather than adding a flat overlay above the globe.
    function updateLiquidTextureUniforms(time = performance.now()) {
        const amount = Math.max(0, liquidTextureAmount);
        const frequency = Math.max(0.05, liquidTextureFrequency);
        const direction = THREE.MathUtils.degToRad(liquidTextureDirection);
        const enabledValue = liquidTextureEnabled && amount > 0.00001 ? 1 : 0;
        const assign = (shader) => {
            if (!shader?.uniforms?.uLiquidTextureEnabled) return;
            shader.uniforms.uLiquidTextureEnabled.value = enabledValue;
            shader.uniforms.uLiquidTextureAmount.value = amount;
            shader.uniforms.uLiquidTextureFrequency.value = frequency;
            shader.uniforms.uLiquidTextureSpeed.value = liquidTextureSpeed;
            shader.uniforms.uLiquidTextureDirection.value = direction;
            shader.uniforms.uLiquidTextureComplexity.value = liquidTextureComplexity;
            shader.uniforms.uLiquidTextureTime.value = time * 0.001;
            shader.uniforms.uLiquidDayAmount.value = liquidDayAmount;
            shader.uniforms.uLiquidNightAmount.value = liquidNightAmount;
            shader.uniforms.uLiquidCloudAmount.value = liquidCloudAmount;
        };
        assign(materials.earth?.userData?.shader);
        assign(materials.clouds?.userData?.shader);
    }

    function updateSceneRotation() {
        const earthRotation = THREE.MathUtils.degToRad(rotationY) + animatedRotationY;
        const cloudOffset = THREE.MathUtils.degToRad(cloudRotation) + animatedCloudRotation;
        if (earthMesh) earthMesh.rotation.y = earthRotation;
        if (cloudsMesh) cloudsMesh.rotation.y = earthRotation + cloudOffset;
        const earthShader = materials.earth?.userData.shader;
        if (earthShader) earthShader.uniforms.uCloudRotation.value = cloudOffset;
    }

    function updateScene() {
        if (!mounted || !scene) return;
        contactBoundsDirty = true;
        if (refractionEnabled) contactMaskDirty = true;

        const aspect = window.innerWidth / window.innerHeight;

        // Camera positioning
        const revealSize = THREE.MathUtils.lerp(scaleRevealFrom, scaleRevealTo, scaleRevealProgress);
        const effectiveSize = scaleRevealEnabled ? revealSize : size;
        const distance = 5 / (Math.max(effectiveSize, 0.01) / 100);
        // A scale near zero puts the camera far away. Keep the sphere inside
        // both projection ranges so it cannot suddenly cross the far plane.
        perspCam.far = orthoCam.far = Math.max(1000, distance + 100);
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

        updateSceneRotation();
        if (cloudsMesh) cloudsMesh.scale.setScalar(cloudSize);

        // Lighting
        ambientLightObj.intensity = ambientLight;
        directionalLight.intensity = sunIntensity;

        // Sun position from time
        let hour = manualHour;
        if (timeMode === "realtime") {
            const now = new Date();
            lastRealtimeMinute = Math.floor(now.getTime() / 60000);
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
            s.uniforms.uNightHue.value = nightHue;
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
            s.uniforms.uCloudSaturation.value = cloudSaturation;
            s.uniforms.uCloudVibrancy.value = cloudVibrancy;
            s.uniforms.uCloudHue.value = cloudHue;
            s.uniforms.uCloudTerminatorWidth.value = Math.max(dayNightBlend, 0.02);
        }

        updateLiquidTextureUniforms();

        if (materials.atmosphere) {
            materials.atmosphere.uniforms.uIntensity.value = atmosphereIntensity;
            materials.atmosphere.uniforms.uAtmoColor.value.setRGB(atmosphereColorR / 255, atmosphereColorG / 255, atmosphereColorB / 255);
            materials.atmosphere.uniforms.uAtmosphereSize.value = 1.0 + (atmosphereSize * 0.15);
            materials.atmosphere.uniforms.uAtmosphereFalloff.value = atmosphereFalloff;
            innerAtmoMesh.scale.setScalar(1.0 + (atmosphereSize * 0.15));
            materials.atmosphere.uniforms.uSunDirection.value.copy(sunPos).normalize();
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

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: refractionEnabled });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0;
        if (container) container.appendChild(renderer.domElement);
        contactMaskCanvas = document.createElement('canvas');
        contactMaskContext = contactMaskCanvas.getContext('2d');
        contactHitCanvas = document.createElement('canvas');
        contactHitContext = contactHitCanvas.getContext('2d', { willReadFrequently: true });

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
            if (!mounted) return;
            texturesLoaded = true;
            applyTextures();
            scheduleReveal();
        };

        const textureLoader = new THREE.TextureLoader(loadingManager);
        const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        const automaticTier = connection?.saveData
            || ['slow-2g', '2g'].includes(connection?.effectiveType)
            || (connection?.downlink > 0 && connection.downlink < 2.5)
            || (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2)
            ? 'low'
            : connection?.effectiveType === '3g'
                ? 'balanced'
                : 'high';
        const resolvedTextureQuality = textureQuality === 'auto' ? automaticTier : textureQuality;
        const texturePath = (name) => {
            if (resolvedTextureQuality === 'low') return `/images/earth/1k_earth_${name}.webp`;
            if (resolvedTextureQuality === 'balanced' || ['normal_map', 'specular_map'].includes(name)) {
                return `/images/earth/2k_earth_${name}.jpg`;
            }
            return `/images/earth/4k_earth_${name}.webp`;
        };
        textures.day = textureLoader.load(texturePath('daymap'));
        textures.night = textureLoader.load(texturePath('nightmap'));
        textures.clouds = textureLoader.load(texturePath('clouds'));
        textures.normal = textureLoader.load(texturePath('normal_map'));
        textures.specular = textureLoader.load(texturePath('specular_map'));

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
                shader.uniforms.uNightHue = { value: nightHue };
                shader.uniforms.tClouds = { value: textures.clouds };
                shader.uniforms.uCloudRotation = { value: (cloudRotation * Math.PI / 180) + animatedCloudRotation };
                shader.uniforms.uLiquidTextureEnabled = { value: 0 };
                shader.uniforms.uLiquidTextureAmount = { value: liquidTextureAmount };
                shader.uniforms.uLiquidTextureFrequency = { value: liquidTextureFrequency };
                shader.uniforms.uLiquidTextureSpeed = { value: liquidTextureSpeed };
                shader.uniforms.uLiquidTextureDirection = { value: THREE.MathUtils.degToRad(liquidTextureDirection) };
                shader.uniforms.uLiquidTextureComplexity = { value: liquidTextureComplexity };
                shader.uniforms.uLiquidTextureTime = { value: 0 };
                shader.uniforms.uLiquidDayAmount = { value: liquidDayAmount };
                shader.uniforms.uLiquidNightAmount = { value: liquidNightAmount };
                shader.uniforms.uLiquidCloudAmount = { value: liquidCloudAmount };

                // The canvas and bloom target compile separate variants. Share the
                // custom values so both variants follow the same live scene settings.
                const previousShader = materials.earth.userData.shader;
                if (previousShader) {
                    for (const [key, uniform] of Object.entries(previousShader.uniforms)) {
                        if (/^u[A-Z]/.test(key) || key === 'tClouds') shader.uniforms[key] = uniform;
                    }
                }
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
                     uniform float uNightHue;
                     vec3 textureHue(vec3 c, float degrees) {
                        vec3 axis = normalize(vec3(1.0));
                        float a = radians(degrees);
                        return max(vec3(0.0), c * cos(a) + cross(axis, c) * sin(a) + axis * dot(axis, c) * (1.0 - cos(a)));
                     }

                     uniform sampler2D tClouds;
                     uniform float uCloudRotation;
                     uniform float uLiquidTextureEnabled;
                     uniform float uLiquidTextureAmount;
                     uniform float uLiquidTextureFrequency;
                     uniform float uLiquidTextureSpeed;
                     uniform float uLiquidTextureDirection;
                     uniform float uLiquidTextureComplexity;
                     uniform float uLiquidTextureTime;
                     uniform float uLiquidDayAmount;
                     uniform float uLiquidNightAmount;
                     uniform float uLiquidCloudAmount;

                     // The About page's liquid overlay field, converted back
                     // to equirectangular UVs. Working from a unit direction
                     // prevents a visible seam at longitude ±180° or pole pinch.
                     float liquidHash(vec3 p) {
                        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
                        p += dot(p, p.yxz + 33.33);
                        return fract((p.x + p.y) * p.z);
                     }
                     float liquidNoise(vec3 x) {
                        vec3 i = floor(x); vec3 f = fract(x);
                        f = f * f * (3.0 - 2.0 * f);
                        return mix(mix(mix(liquidHash(i), liquidHash(i + vec3(1.,0.,0.)), f.x), mix(liquidHash(i + vec3(0.,1.,0.)), liquidHash(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(liquidHash(i + vec3(0.,0.,1.)), liquidHash(i + vec3(1.,0.,1.)), f.x), mix(liquidHash(i + vec3(0.,1.,1.)), liquidHash(i + vec3(1.,1.,1.)), f.x), f.y), f.z);
                     }
                     float liquidFbm(vec3 p) {
                        float value = 0.0; float amplitude = 0.5; float frequency = 1.0;
                        for (int i = 0; i < 4; i++) { value += amplitude * liquidNoise(p * frequency); frequency *= 2.0; amplitude *= 0.5; }
                        return value;
                     }
                     // The day, cloud-shadow and city-light maps share sphere UVs.
                     // Cache the field within this fragment; each map keeps its own influence.
                     bool liquidFieldReady = false;
                     vec2 liquidFieldUv;
                     vec3 liquidFieldDirection;
                     vec3 liquidFieldWarp;

                     vec2 liquidTextureUv(vec2 uv, float influence) {
                        if (uLiquidTextureEnabled < 0.5 || influence <= 0.0001) return uv;
                        const float PI = 3.14159265359;
                        if (!liquidFieldReady || any(notEqual(uv, liquidFieldUv))) {
                            vec3 rd = vec3(cos((uv.y - .5) * PI) * cos((uv.x - .5) * 2.0 * PI), sin((uv.y - .5) * PI), cos((uv.y - .5) * PI) * sin((uv.x - .5) * 2.0 * PI));
                            vec3 samplePoint = rd * max(uLiquidTextureFrequency, .05);
                            float t = uLiquidTextureTime * uLiquidTextureSpeed;
                            vec3 warp = vec3(liquidFbm(samplePoint + t * .5), liquidFbm(samplePoint - t * .3 + vec3(100.)), liquidFbm(samplePoint + t * .2 + vec3(-50.))) * 2.0 - 1.0;
                            if (uLiquidTextureComplexity > 1.0) warp += (vec3(liquidFbm(samplePoint + warp * uLiquidTextureComplexity), liquidFbm(samplePoint - warp * uLiquidTextureComplexity + vec3(100.)), liquidFbm(samplePoint + warp * uLiquidTextureComplexity + vec3(-50.))) * 2.0 - 1.0);
                            liquidFieldReady = true;
                            liquidFieldUv = uv;
                            liquidFieldDirection = rd;
                            liquidFieldWarp = warp;
                        }
                        vec3 rd = normalize(liquidFieldDirection + liquidFieldWarp * uLiquidTextureAmount * influence * .5);
                        return vec2(atan(rd.z, rd.x) / (2.0 * PI) + .5, asin(clamp(rd.y, -1., 1.)) / PI + .5);
                     }
                    ` + shader.fragmentShader;

                // ── Brightness, Contrast, Vibrancy, and Cloud Shadows ──
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <map_fragment>',
                    `
                    #ifdef USE_MAP
                        vec2 dayUv = liquidTextureUv(vMapUv, uLiquidDayAmount);
                        vec4 sampledDiffuseColor = texture2D(map, dayUv);
                        diffuseColor *= sampledDiffuseColor;
                        if (uBrightness == 0.0) {
                            diffuseColor.rgb = vec3(0.0);
                        } else {
                            float dayContrast = max(uContrast, 0.0);
                            if (dayContrast == 0.0) {
                                diffuseColor.rgb = vec3(0.5);
                            } else {
                                // Cloud shadows only contribute on the lit side.
                                vec3 wNorm = normalize((viewMatrix * vec4(vNormal, 0.0)).xyz * -1.0);
                                float shadowWeight = smoothstep(-0.2, 0.2, dot(wNorm, normalize(uSunDirection)));
                                if (shadowWeight > 0.0) {
                                    vec2 cloudUv = liquidTextureUv(vMapUv, uLiquidCloudAmount);
                                    cloudUv.x -= uCloudRotation / (2.0 * 3.14159265);
                                    float cloudShadow = texture2D(tClouds, cloudUv).r;
                                    diffuseColor.rgb *= 1.0 - cloudShadow * shadowWeight * 0.6;
                                }
                                float dayLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                                diffuseColor.rgb = mix(vec3(dayLuma), diffuseColor.rgb, uDayVibrancy);
                                diffuseColor.rgb = ((diffuseColor.rgb - 0.5) * dayContrast) + 0.5;
                            }
                            diffuseColor.rgb = clamp(diffuseColor.rgb * uBrightness, 0.0, 1.0);
                        }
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
                        // We can use the normal calculated in normal_fragment_begin here
                        vec3 wNormal2 = normalize(inverseTransformDirection(normal, viewMatrix));
                        float sunDot2 = dot(wNormal2, normalize(uSunDirection));

                        // Multi-band terminator for realistic transition
                        float terminatorWidth = max(uTerminatorWidth, 0.02);
                        float directCutoff = 1.0 - smoothstep(
                            -terminatorWidth * 0.65,
                            terminatorWidth * 0.85,
                            sunDot2
                        );

                        vec3 cityLights = vec3(0.0);
                        if (directCutoff > 0.0 && uNightIntensity != 0.0) {
                            vec4 emissiveColor = texture2D(emissiveMap, liquidTextureUv(vEmissiveMapUv, uLiquidNightAmount));

                            // Apply Night Vibrancy
                            emissiveColor.rgb = textureHue(emissiveColor.rgb, uNightHue);
                            float nightLuma = dot(emissiveColor.rgb, vec3(0.299, 0.587, 0.114));
                            emissiveColor.rgb = mix(vec3(nightLuma), emissiveColor.rgb, uNightVibrancy);

                            // Apply Night Contrast
                            emissiveColor.rgb = ((emissiveColor.rgb - 0.5) * max(uNightContrast, 0.0)) + 0.5;
                            emissiveColor.rgb = max(emissiveColor.rgb, vec3(0.0));
                            cityLights = emissiveColor.rgb * emissive * uNightIntensity * directCutoff;
                        }

                        // Add a subtle blue ambient scatter to the dark side
                        float deepNight = 1.0 - smoothstep(-0.6, 0.1, sunDot2);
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
                shader.uniforms.uCloudSaturation = { value: cloudSaturation };
                shader.uniforms.uCloudVibrancy = { value: cloudVibrancy };
                shader.uniforms.uCloudHue = { value: cloudHue };
                shader.uniforms.uCloudTerminatorWidth = { value: Math.max(dayNightBlend, 0.02) };
                shader.uniforms.uLiquidTextureEnabled = { value: 0 };
                shader.uniforms.uLiquidTextureAmount = { value: liquidTextureAmount };
                shader.uniforms.uLiquidTextureFrequency = { value: liquidTextureFrequency };
                shader.uniforms.uLiquidTextureSpeed = { value: liquidTextureSpeed };
                shader.uniforms.uLiquidTextureDirection = { value: THREE.MathUtils.degToRad(liquidTextureDirection) };
                shader.uniforms.uLiquidTextureComplexity = { value: liquidTextureComplexity };
                shader.uniforms.uLiquidTextureTime = { value: 0 };
                shader.uniforms.uLiquidDayAmount = { value: liquidDayAmount };
                shader.uniforms.uLiquidNightAmount = { value: liquidNightAmount };
                shader.uniforms.uLiquidCloudAmount = { value: liquidCloudAmount };
                // The canvas and bloom target compile separate variants. Share the
                // custom values so both variants follow the same live scene settings.
                const previousShader = materials.clouds.userData.shader;
                if (previousShader) {
                    for (const [key, uniform] of Object.entries(previousShader.uniforms)) {
                        if (/^u[A-Z]/.test(key) || key === 'tClouds') shader.uniforms[key] = uniform;
                    }
                }
                materials.clouds.userData.shader = shader;

                shader.fragmentShader =
                    `uniform vec3 uSunDirection;
                     uniform float uCloudOpacity;
                     uniform float uCloudHue;
                     uniform float uCloudVibrancy;
                     uniform float uCloudSaturation;
                     vec3 textureHue(vec3 c, float degrees) {
                        vec3 axis = normalize(vec3(1.0));
                        float a = radians(degrees);
                        return max(vec3(0.0), c * cos(a) + cross(axis, c) * sin(a) + axis * dot(axis, c) * (1.0 - cos(a)));
                     }

                     uniform float uCloudTerminatorWidth;
                     uniform float uLiquidTextureEnabled;
                     uniform float uLiquidTextureAmount;
                     uniform float uLiquidTextureFrequency;
                     uniform float uLiquidTextureSpeed;
                     uniform float uLiquidTextureDirection;
                     uniform float uLiquidTextureComplexity;
                     uniform float uLiquidTextureTime;
                     uniform float uLiquidDayAmount;
                     uniform float uLiquidNightAmount;
                     uniform float uLiquidCloudAmount;

                     float liquidHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
                     float liquidNoise(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(liquidHash(i), liquidHash(i + vec3(1.,0.,0.)), f.x), mix(liquidHash(i + vec3(0.,1.,0.)), liquidHash(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(liquidHash(i + vec3(0.,0.,1.)), liquidHash(i + vec3(1.,0.,1.)), f.x), mix(liquidHash(i + vec3(0.,1.,1.)), liquidHash(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }
                     float liquidFbm(vec3 p) { float value = 0.; float amplitude = .5; float frequency = 1.; for (int i = 0; i < 4; i++) { value += amplitude * liquidNoise(p * frequency); frequency *= 2.; amplitude *= .5; } return value; }
                     vec2 liquidTextureUv(vec2 uv, float influence) {
                        if (uLiquidTextureEnabled < 0.5 || influence <= 0.0001) return uv;
                        const float PI = 3.14159265359;
                        vec3 rd = vec3(cos((uv.y - .5) * PI) * cos((uv.x - .5) * 2. * PI), sin((uv.y - .5) * PI), cos((uv.y - .5) * PI) * sin((uv.x - .5) * 2. * PI));
                        vec3 samplePoint = rd * max(uLiquidTextureFrequency, .05); float t = uLiquidTextureTime * uLiquidTextureSpeed;
                        vec3 warp = vec3(liquidFbm(samplePoint + t * .5), liquidFbm(samplePoint - t * .3 + vec3(100.)), liquidFbm(samplePoint + t * .2 + vec3(-50.))) * 2. - 1.;
                        if (uLiquidTextureComplexity > 1.) warp += vec3(liquidFbm(samplePoint + warp * uLiquidTextureComplexity), liquidFbm(samplePoint - warp * uLiquidTextureComplexity + vec3(100.)), liquidFbm(samplePoint + warp * uLiquidTextureComplexity + vec3(-50.))) * 2. - 1.;
                        rd = normalize(rd + warp * uLiquidTextureAmount * influence * .5);
                        return vec2(atan(rd.z, rd.x) / (2. * PI) + .5, asin(clamp(rd.y, -1., 1.)) / PI + .5);
                     }
                    ` + shader.fragmentShader;

                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <alphamap_fragment>',
                    `
                    #ifdef USE_ALPHAMAP
                        diffuseColor.a *= texture2D(alphaMap, liquidTextureUv(vAlphaMapUv, uLiquidCloudAmount)).g;
                        if (diffuseColor.a == 0.0) discard;
                    #endif
                    `
                );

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

                    float cloudBlendWidth = max(uCloudTerminatorWidth, 0.04);
                    float cloudDay = smoothstep(-cloudBlendWidth, cloudBlendWidth, cloudSunDot);
                    float cloudNight = 1.0 - cloudDay;
                    float cloudTerminator = 1.0 - smoothstep(
                        cloudBlendWidth * 0.12,
                        cloudBlendWidth * 1.8,
                        abs(cloudSunDot)
                    );

                    // Earthshine: a continuous low-level fill, never a second cutoff.
                    float earthshine = cloudNight * (1.0 - smoothstep(-0.65, 0.08, cloudSunDot)) * 0.08;

                    // Mix cloud color based on sun position
                    vec3 dayColor = vec3(1.0);
                    vec3 terminatorColor = vec3(1.0, 0.6, 0.35);
                    vec3 nightColor = vec3(0.06, 0.08, 0.14);

                    vec3 cloudColor = mix(nightColor, dayColor, cloudDay);
                    cloudColor += terminatorColor * cloudTerminator * 0.32;
                    cloudColor += nightColor * earthshine;

                    // Override the diffuse color
                    cloudColor = textureHue(cloudColor, uCloudHue);
                    float cloudLuma = dot(cloudColor, vec3(0.2126, 0.7152, 0.0722));
                    float cloudChroma = max(max(cloudColor.r, cloudColor.g), cloudColor.b) - min(min(cloudColor.r, cloudColor.g), cloudColor.b);
                    float cloudBoost = uCloudSaturation * (1.0 + (uCloudVibrancy - 1.0) * (1.0 - clamp(cloudChroma, 0.0, 1.0)));
                    diffuseColor.rgb = max(vec3(0.0), mix(vec3(cloudLuma), cloudColor, cloudBoost));
                    // Standard lighting clamps at N.L=0. Keep a small, smooth
                    // twilight/earthshine contribution across that boundary.
                    totalEmissiveRadiance += terminatorColor * cloudTerminator * 0.08
                        + nightColor * earthshine;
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

        // Each contact line is built from the font's actual OTF/TTF outlines.
        // Its vertices are bent onto the globe here, while this stationary
        // group remains independent from the rotating Earth texture below it.
        contactTextMesh = new THREE.Group();
        tiltGroup.add(contactTextMesh);
        updateContactGeometry();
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
                    float sunIntensity = dot(normal, normalize(uSunDirection));
                    float sunGlow = smoothstep(-0.35, 0.55, sunIntensity);

                    // Combine color
                    vec3 finalColor = uAtmoColor * glow * sunGlow * uIntensity * 1.5;

                    // Fade out at the absolute geometry edge to prevent sharp polygon clipping lines
                    float limbFeather = max(fwidth(dotVN) * 2.5, 0.012);
                    float geometryFade = smoothstep(0.0, limbFeather, dotVN);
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
            new THREE.SphereGeometry(radius * 1.0, segments * 2, segments * 2),
            materials.atmosphere
        );
        innerAtmoMesh.scale.setScalar(1.0 + (atmosphereSize * 0.15)); 
        tiltGroup.add(innerAtmoMesh);
        bloomLayers = [
            { key: 'planet', object: earthMesh },
            { key: 'clouds', object: cloudsMesh },
            { key: 'atmosphere', object: innerAtmoMesh },
            { key: 'text', object: contactTextMesh }
        ];

        updateScene();

        let resizeFrame = null;
        const onResize = () => {
            if (resizeFrame) return;
            resizeFrame = requestAnimationFrame(() => {
                resizeFrame = null;
                if (!renderer || !mounted) return;
                renderer.setSize(window.innerWidth, window.innerHeight);
                if (refractionEnabled) contactMaskDirty = true;
                updateScene();
            });
        };
        window.addEventListener("resize", onResize);
        document.addEventListener('sveltepage:uncovered', scheduleReveal);

        const timeInterval = setInterval(() => {
            if (timeMode === "realtime") updateScene();
        }, 60000);

        return () => {
            mounted = false;
            if (renderFrame !== null) cancelAnimationFrame(renderFrame);
            if (resizeFrame) cancelAnimationFrame(resizeFrame);
            clearInterval(timeInterval);
            clearTimeout(revealTimer);
            document.removeEventListener('sveltepage:uncovered', scheduleReveal);
            window.removeEventListener("resize", onResize);
            if (renderer) {
                contactGeometryVersion++;
                disposeContactGeometry();
                earthMesh.geometry.dispose();
                cloudsMesh.geometry.dispose();
                innerAtmoMesh.geometry.dispose();
                for (const material of Object.values(materials)) material.dispose();
                for (const texture of Object.values(textures)) texture.dispose();
                bloomPass?.dispose();
                renderer.dispose();
                container?.removeChild(renderer.domElement);
            }
        };
    });

    $effect(() => {
        const enabled = contactText?.enabled;
        const layout = contactText?.layout;
        const text = contactText?.text;
        const _ = enabled ? [
            enabled,
            text?.fontFamily,
            text?.fontWeight,
            text?.fontScale,
            text?.bevelDepth,
            text?.bevelSize,
            text?.items?.map(i => i.text).join(';'),
            layout?.wrapLongitude,
            layout?.wrapLatitude,
            layout?.wrapArcDegrees,
            layout?.wrapLineSpacingDegrees,
            layout?.wrapTextScale,
            layout?.wrapSurfaceOffset,
            layout?.lineStepX,
            layout?.wrapTiltX,
            layout?.wrapTiltY
        ] : ['disabled'];

        if (refractionEnabled) contactMaskDirty = true;
        updateContactGeometry();
    });

    $effect(() => {
        const _ = [
            size, positionX, positionY, tiltX, tiltZ, rotationY, speedY, cloudSpeed, cloudSize, opacity, bumpScale, sheen, dayNightBlend,
            timeMode, manualHour, sunIntensity, ambientLight, cloudOpacity, cloudRotation,
            atmosphereIntensity, atmosphereColorR, atmosphereColorG, atmosphereColorB, atmosphereFalloff, atmosphereSize,
            cloudHue, cloudVibrancy, cloudSaturation, nightHue, brightness, contrast, dayVibrancy, nightEmissive, nightContrast, nightVibrancy, orthoBlend,
            liquidTextureEnabled, liquidTextureAmount, liquidTextureFrequency, liquidTextureSpeed, liquidTextureDirection, liquidTextureComplexity,
            liquidDayAmount, liquidNightAmount, liquidCloudAmount,
            revealDelay, fadeDuration, scaleRevealEnabled, scaleRevealFrom,
            scaleRevealTo, scaleRevealDuration
        ];
        // The render loop handles scale progress; this effect handles settings.
        untrack(updateScene);
    });

    $effect(() => {
        if (bloom) for (const key of ['planet', 'clouds', 'atmosphere', 'text']) void bloom[key];
        requestRender();
    });

    $effect(() => {
        const _ = [contactHoverIndex, JSON.stringify(contactSun), JSON.stringify(contactHover)];
        if (mounted) {
            contactBoundsDirty = true;
            updateContactMaterialUniforms(performance.now(), 0, false);
            requestRender();
        }
    });
</script>

<div
    bind:this={container}
    class="earth-globe fixed inset-0 pointer-events-none"
    style="opacity: {revealProgress}; z-index: {refractionEnabled ? -1 : 1};"
></div>
