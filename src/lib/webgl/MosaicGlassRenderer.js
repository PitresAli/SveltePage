import { cubicOut } from 'svelte/easing';
import { vertexShader } from './shaders.js';

// The gallery's liquid-glass model (rounded SDF, Snell refraction, edge lighting)
// in one atlas pass. Seam samples see BOTH cells, including four-way junctions.
const fragmentShader = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_atlas;
uniform sampler2D u_depths;
uniform vec2 u_size;
uniform vec2 u_grid;
uniform float u_count;
uniform float u_seam;
uniform float u_radius;
uniform float u_bevel;
uniform float u_lift;
uniform float u_shadow;

vec3 source(vec2 p) {
    vec2 uv = clamp(p / u_size, vec2(0.00001), vec2(0.99999));
    return texture(u_atlas, uv).rgb;
}

// A small neighborhood, rather than a repeated single edge pixel.
vec3 neighborhood(vec2 p) {
    return source(p) * 0.4 + (source(p + vec2(1., 0.)) + source(p - vec2(1., 0.))
        + source(p + vec2(0., 1.)) + source(p - vec2(0., 1.))) * 0.15;
}

vec3 joined(vec2 p) {
    vec2 tile = u_size / u_grid;
    vec2 seam = floor(p / tile + 0.5) * tile;
    vec2 delta = p - seam;
    float band = max(0.5, u_seam * 0.5);
    bool bx = abs(delta.x) < band && seam.x > 0.1 && seam.x < u_size.x - 0.1;
    bool by = abs(delta.y) < band && seam.y > 0.1 && seam.y < u_size.y - 0.1;
    if (!bx && !by) return source(p);
    float x0 = bx ? seam.x - 2.5 : p.x;
    float x1 = bx ? seam.x + 2.5 : p.x;
    float y0 = by ? seam.y - 2.5 : p.y;
    float y1 = by ? seam.y + 2.5 : p.y;
    float tx = bx ? smoothstep(-band, band, delta.x) : 0.;
    float ty = by ? smoothstep(-band, band, delta.y) : 0.;
    vec3 mixed = mix(mix(neighborhood(vec2(x0,y0)), neighborhood(vec2(x1,y0)), tx),
                     mix(neighborhood(vec2(x0,y1)), neighborhood(vec2(x1,y1)), tx), ty);
    // Fade the neighborhood sampling out at the band boundary, without a new seam.
    float strength = max(bx ? 1. - smoothstep(band * .65, band, abs(delta.x)) : 0.,
                         by ? 1. - smoothstep(band * .65, band, abs(delta.y)) : 0.);
    return mix(source(p), mixed, strength);
}

float sdf(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - radius;
}

float elevation(vec2 cell) {
    if (cell.x < 0. || cell.y < 0. || cell.x >= u_grid.x || cell.y >= u_grid.y || cell.y * u_grid.x + cell.x >= u_count) return 0.;
    return texture(u_depths, (cell + .5) / u_grid).r;
}

void main() {
    vec2 p = vec2(v_uv.x, 1. - v_uv.y) * u_size;
    vec2 tile = u_size / u_grid;
    vec2 cell = min(floor(p / tile), u_grid - 1.);
    if (cell.y * u_grid.x + cell.x >= u_count) { fragColor = vec4(1.); return; }
    vec2 local = p - cell * tile;
    vec2 centered = local - tile * .5;
    float radius = min(u_radius, tile.x * .2);
    float d = sdf(centered, tile * .5, radius);
    float mask = 1. - smoothstep(0., .85, d);
    if (mask < .001) { fragColor = vec4(1.); return; }
    float depth = max(0., -d);
    float hover = elevation(cell);
    float bevel = 1. - smoothstep(0., max(1., u_bevel), depth);
    vec2 gradient = vec2(
        sdf(centered + vec2(.5,0.), tile*.5, radius) - sdf(centered - vec2(.5,0.), tile*.5, radius),
        sdf(centered + vec2(0.,.5), tile*.5, radius) - sdf(centered - vec2(0.,.5), tile*.5, radius));
    vec2 normal = length(gradient) > .001 ? normalize(gradient) : vec2(0.);

    // Same edge-band Snell profile as the site's LiquidGlass polygon shader.
    float ratio = 1. - clamp(depth / max(1., u_bevel), 0., 1.);
    float thetaI = asin(pow(ratio, 2.));
    float thetaT = asin(sin(thetaI) / 1.4);
    float refraction = -tan(thetaT - thetaI);
    vec2 bentLocal = clamp(local - normal * refraction * u_lift * hover, vec2(.01), tile - .01);
    vec3 color = joined(cell * tile + bentLocal);

    float lighting = dot(normal, normalize(vec2(-.65,-.75)));
    color += max(lighting, 0.) * bevel * (.012 + hover * .13);
    color *= 1. - max(-lighting, 0.) * bevel * (.012 + hover * .22);
    // The lower neighbors receive the shadow; the image itself never scales.
    vec4 neighbor = vec4(elevation(cell + vec2(-1.,0.)), elevation(cell + vec2(1.,0.)),
                         elevation(cell + vec2(0.,-1.)), elevation(cell + vec2(0.,1.)));
    vec4 distances = vec4(local.x, tile.x - local.x, local.y, tile.y - local.y);
    vec4 falloff = exp(-distances / max(1., u_bevel * .65));
    float shade = dot(neighbor, falloff) * (1. - hover) * u_shadow;
    color *= 1. - min(.45, shade);
    fragColor = vec4(mix(vec3(1.), color, mask), 1.);
}`;

const imageCache = new Map();
function loadImage(src) {
    if (!imageCache.has(src)) {
        imageCache.set(src, new Promise((resolve, reject) => {
            const image = new Image();
            image.crossOrigin = 'anonymous';
            image.onload = () => resolve(image);
            image.onerror = () => { imageCache.delete(src); reject(new Error(`Cannot load ${src}`)); };
            image.src = src;
        }));
        if (imageCache.size > 48) imageCache.delete(imageCache.keys().next().value);
    }
    return imageCache.get(src);
}

export class MosaicGlassRenderer {
    constructor(canvas, onFirstFrame = () => {}) {
        this.canvas = canvas;
        this.onFirstFrame = onFirstFrame;
        // This renderer sleeps between interactions, so retain its last frame
        // when the browser composites again after scrolling or exposing it.
        this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
        const gl = this.gl;
        if (!gl) throw new Error('WebGL2 unavailable');
        this.generation = 0;
        this.visible = true;
        this.active = -1;
        this.frame = 0;
        this.program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source); gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
            gl.attachShader(this.program, shader); gl.deleteShader(shader);
        }
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program));
        gl.useProgram(this.program);
        this.buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
        const position = gl.getAttribLocation(this.program, 'a_position');
        gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
        this.uniforms = Object.fromEntries(['size','grid','count','seam','radius','bevel','lift','shadow'].map((name) => [name, gl.getUniformLocation(this.program, `u_${name}`)]));
        this.textures = [0,1].map((unit) => {
            const texture = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.NEAREST : gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, unit ? gl.NEAREST : gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.uniform1i(gl.getUniformLocation(this.program, unit ? 'u_depths' : 'u_atlas'), unit);
            return texture;
        });
    }

    async setImages(sources, columns, width) {
        const generation = ++this.generation;
        const gl = this.gl;
        this.ready = false;
        this.hasDrawn = false;
        if (!sources.length || !width) return false;
        const rows = Math.ceil(sources.length / columns);
        const height = width * rows / columns;
        const maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
        if (rows > maxSize) return false; // DOM fallback remains usable beyond GPU limits.
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(4_000_000 / (width * height)), maxSize / Math.max(width, height));
        this.canvas.width = Math.max(1, Math.round(width * pixelRatio));
        this.canvas.height = Math.max(1, Math.round(height * pixelRatio));
        const tileSize = Math.max(1, Math.floor(Math.min(512, maxSize / Math.max(columns, rows), Math.sqrt(5_000_000 / (columns * rows)))));
        const atlas = document.createElement('canvas');
        atlas.width = columns * tileSize; atlas.height = rows * tileSize;
        const ctx = atlas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, atlas.width, atlas.height);
        // Bound decoded-image memory and network concurrency for large galleries.
        for (let offset = 0; offset < sources.length; offset += 8) {
            const loaded = await Promise.allSettled(sources.slice(offset, offset + 8).map(loadImage));
            if (generation !== this.generation || this.destroyed) return false;
            loaded.forEach((result, batchIndex) => {
                if (result.status !== 'fulfilled') return;
                const index = offset + batchIndex;
                const image = result.value;
                const side = Math.min(image.naturalWidth, image.naturalHeight);
                ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, (index % columns) * tileSize, Math.floor(index / columns) * tileSize, tileSize, tileSize);
            });
        }
        gl.useProgram(this.program);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.textures[0]);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
        this.columns = columns; this.rows = rows; this.width = width; this.height = height;
        this.count = sources.length;
        this.depths = new Float32Array(columns * rows);
        this.depthPixels = new Uint8Array(columns * rows * 4);
        this.fromDepths = this.depths.slice();
        this.active = -1;
        this.ready = true;
        this.draw();
        return true;
    }

    setOptions(options) { this.options = options; this.draw(); }

    setActive(index, instant = false) {
        if (!this.ready || this.active === index) return;
        this.fromDepths = this.depths.slice();
        this.active = index;
        this.animationStart = instant ? performance.now() - 220 : performance.now();
        this.draw();
    }

    setVisible(visible) {
        this.visible = visible;
        if (visible) this.draw();
        else { cancelAnimationFrame(this.frame); this.frame = 0; }
    }

    draw = () => {
        if (!this.ready || !this.visible || this.destroyed) return;
        cancelAnimationFrame(this.frame); this.frame = 0;
        const gl = this.gl;
        const progress = Math.min(1, (performance.now() - (this.animationStart ?? 0)) / 220);
        const t = cubicOut(progress);
        this.depths.forEach((_, i) => {
            this.depths[i] = this.fromDepths[i] + ((i === this.active ? 1 : 0) - this.fromDepths[i]) * t;
            this.depthPixels[i * 4] = Math.round(this.depths[i] * 255);
        });
        gl.useProgram(this.program);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textures[1]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.columns, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.depthPixels);
        gl.uniform2f(this.uniforms.size, this.width, this.height);
        gl.uniform2f(this.uniforms.grid, this.columns, this.rows);
        gl.uniform1f(this.uniforms.count, this.count);
        for (const [name, fallback] of [['seam',3],['radius',14],['bevel',18],['lift',10],['shadow',.2]]) gl.uniform1f(this.uniforms[name], this.options?.[name] ?? fallback);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (!this.hasDrawn) { this.hasDrawn = true; this.onFirstFrame(); }
        if (progress < 1) this.frame = requestAnimationFrame(this.draw);
    };

    destroy(releaseContext = true) {
        this.destroyed = true; this.generation++;
        cancelAnimationFrame(this.frame);
        const gl = this.gl;
        if (releaseContext && !gl.isContextLost()) {
            this.textures.forEach((texture) => gl.deleteTexture(texture));
            gl.deleteBuffer(this.buffer); gl.deleteProgram(this.program);
            // Repeated client navigation must not retain GPU contexts.
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
    }
}
