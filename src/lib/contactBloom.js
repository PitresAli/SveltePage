import {
    AddEquation, CustomBlending, Mesh, MeshBasicMaterial, OneFactor, OneMinusSrcAlphaFactor,
    OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget
} from 'three';

export function createContactBloom(renderer) {
    const target = new WebGLRenderTarget(1, 1);
    const depthOnly = new MeshBasicMaterial({ colorWrite: false });
    const size = new Vector2();
    const screen = new Scene();
    const camera = new OrthographicCamera();
    const material = new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: OneFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
        uniforms: {
            source: { value: target.texture },
            stepSize: { value: new Vector2() },
            strength: { value: 0 }
        },
        vertexShader: `
            varying vec2 coord;
            void main() {
                coord = uv;
                gl_Position = vec4(position.xy, 0.0, 1.0);
            }
        `,
        fragmentShader: `
            uniform sampler2D source;
            uniform vec2 stepSize;
            uniform float strength;
            varying vec2 coord;

            vec3 highlight(vec2 offset) {
                vec2 uv = coord + offset * stepSize;
                if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec3(0.0);
                vec3 rgb = texture2D(source, uv).rgb;
                return rgb * smoothstep(0.0, 0.35, max(rgb.r, max(rgb.g, rgb.b)));
            }

            void main() {
                vec3 halo = 0.25 * highlight(vec2(0.0));
                halo += 0.125 * (highlight(vec2(-1, 0)) + highlight(vec2(1, 0))
                              + highlight(vec2(0, -1)) + highlight(vec2(0, 1)));
                halo += 0.0625 * (highlight(vec2(-1, -1)) + highlight(vec2(1, -1))
                               + highlight(vec2(-1, 1)) + highlight(vec2(1, 1)));
                halo *= strength;
                gl_FragColor = vec4(halo, clamp(max(halo.r, max(halo.g, halo.b)), 0.0, 1.0));
            }
        `
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    screen.add(quad);

    return {
        render(scene, sceneCamera, layers, settings) {
            const visible = layers.map(({ object }) => object.visible);
            const globe = layers[0].object;
            const globeMaterial = globe.material;
            const autoClear = renderer.autoClear;
            renderer.getSize(size);
            target.setSize(Math.max(1, Math.ceil(size.x / 4)), Math.max(1, Math.ceil(size.y / 4)));
            try {
                layers.forEach(({ key }, index) => {
                    const amount = settings[key];
                    if (!(amount > 0) || !visible[index]) return;
                    // Keep the solid globe in the depth buffer to occlude far-side glow.
                    layers.forEach((layer, i) => { layer.object.visible = visible[i] && (index === i || i === 0); });
                    globe.material = index === 0 ? globeMaterial : depthOnly;
                    renderer.setRenderTarget(target);
                    renderer.clear();
                    renderer.autoClear = false;
                    renderer.render(scene, sceneCamera);
                    renderer.setRenderTarget(null);
                    material.uniforms.stepSize.value.set(5 / size.x, 5 / size.y);
                    material.uniforms.strength.value = amount;
                    renderer.render(screen, camera);
                });
            } finally {
                globe.material = globeMaterial;
                renderer.setRenderTarget(null);
                renderer.autoClear = autoClear;
                layers.forEach(({ object }, index) => { object.visible = visible[index]; });
            }
        },
        dispose() {
            target.dispose();
            depthOnly.dispose();
            quad.geometry.dispose();
            material.dispose();
        }
    };
}
