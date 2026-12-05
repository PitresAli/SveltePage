import { getDevice } from "@/lib/render/device";
import { ticker } from "@/lib/render/ticker";
import { vertexShader } from "@/lib/webgl/shaders";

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

/** One tile of the mosaic: the image to draw, and a full-size file to fall back on if that one is missing. */
export type MosaicTile = { src: string; fallback?: string };

export type MosaicOptions = {
  seam: number;
  radius: number;
  bevel: number;
  lift: number;
  shadow: number;
  /** How long a tile takes to rise or settle, in ms. */
  ease: number;
};

export type Mosaic = {
  /**
   * Lay the tiles out as a `columns`-wide grid of squares `width` CSS pixels
   * across and draw it. Resolves false if the grid is beyond what the GPU can
   * hold or a newer call replaced this one; the plain images stay in view then.
   */
  setImages(tiles: readonly MosaicTile[], columns: number, width: number): Promise<boolean>;
  setOptions(options: MosaicOptions): void;
  /** Raise one tile (-1 for none), eased unless `instant`. */
  setActive(index: number, instant?: boolean): void;
  setVisible(visible: boolean): void;
  destroy(): void;
};

const UNIFORMS = ["size", "grid", "count", "seam", "radius", "bevel", "lift", "shadow"] as const;

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string) {
  let pending = imageCache.get(src);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => resolve(image);
      image.onerror = () => {
        imageCache.delete(src);
        reject(new Error(`Cannot load ${src}`));
      };
      image.src = src;
    });
    imageCache.set(src, pending);
    const oldest = imageCache.keys().next();
    if (imageCache.size > 48 && !oldest.done) imageCache.delete(oldest.value);
  }
  return pending;
}

const loadTile = (tile: MosaicTile) => {
  const { fallback } = tile;
  return fallback ? loadImage(tile.src).catch(() => loadImage(fallback)) : loadImage(tile.src);
};

let instances = 0;

/**
 * The image grid drawn as one sheet of glass tiles: every image is packed
 * into a single atlas texture and one full-canvas pass rounds the corners,
 * blends the seams and lifts the tile under the pointer. It draws only when
 * something changes, and for the few frames a tile is rising or settling.
 * Throws if WebGL2 is unavailable.
 */
export function createMosaic(canvas: HTMLCanvasElement): Mosaic {
  // This renderer sleeps between interactions, so retain its last frame
  // when the browser composites again after scrolling or exposing it.
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  });
  if (!context) throw new Error("WebGL2 unavailable");
  const gl = context;
  const id = `mosaic-${++instances}`;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Could not create a shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "Link failed");
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, `u_${name}`)]));
  // Unit 0 is the image atlas, unit 1 a tiny texture holding each tile's height.
  const textures = ([0, 1] as const).map((unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, unit ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, unit ? "u_depths" : "u_atlas"), unit);
    return texture;
  });

  let generation = 0;
  let destroyed = false;
  let ready = false;
  let visible = true;
  let active = -1;
  let animationStart = 0;
  let options: MosaicOptions = { seam: 3, radius: 14, bevel: 18, lift: 10, shadow: 0.2, ease: 220 };
  let layout = { columns: 1, rows: 1, width: 1, height: 1, count: 0 };
  let depths = new Float32Array(0);
  let fromDepths = new Float32Array(0);
  let depthPixels = new Uint8Array(0);

  /** Draw one frame. Returns whether a tile is still moving. */
  function draw() {
    if (!ready || !visible || destroyed) return false;
    const progress = options.ease > 0 ? Math.min(1, (performance.now() - animationStart) / options.ease) : 1;
    const eased = 1 - (1 - progress) ** 3;
    for (let i = 0; i < depths.length; i++) {
      depths[i] = fromDepths[i] + ((i === active ? 1 : 0) - fromDepths[i]) * eased;
      depthPixels[i * 4] = Math.round(depths[i] * 255);
    }
    gl.useProgram(program);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures[1]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layout.columns, layout.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, depthPixels);
    gl.uniform2f(uniforms.size, layout.width, layout.height);
    gl.uniform2f(uniforms.grid, layout.columns, layout.rows);
    gl.uniform1f(uniforms.count, layout.count);
    gl.uniform1f(uniforms.seam, options.seam);
    gl.uniform1f(uniforms.radius, options.radius);
    gl.uniform1f(uniforms.bevel, options.bevel);
    gl.uniform1f(uniforms.lift, options.lift);
    gl.uniform1f(uniforms.shadow, options.shadow);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return progress < 1;
  }

  /** Draw now, and keep drawing on the shared ticker until the tiles have settled. */
  function refresh() {
    if (draw()) ticker.add(id, draw);
  }

  return {
    async setImages(tiles, columns, width) {
      const current = ++generation;
      ready = false;
      if (tiles.length === 0 || !width) return false;
      const rows = Math.ceil(tiles.length / columns);
      const height = (width * rows) / columns;
      const maxViewport: Int32Array = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
      const maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), ...maxViewport);
      if (rows > maxSize) return false; // The plain images remain usable beyond GPU limits.
      // The canvas is as tall as the whole grid, so on top of the device's
      // budget it has to stay inside the GPU's largest surface; that is why
      // it is sized here rather than by the shared canvas fitting.
      const pixelRatio = Math.min(
        getDevice().maxPixelRatio,
        1.75,
        Math.sqrt(4_000_000 / (width * height)),
        maxSize / Math.max(width, height),
      );
      canvas.width = Math.max(1, Math.round(width * pixelRatio));
      canvas.height = Math.max(1, Math.round(height * pixelRatio));
      const tileSize = Math.max(
        1,
        Math.floor(Math.min(512, maxSize / Math.max(columns, rows), Math.sqrt(5_000_000 / (columns * rows)))),
      );
      const atlas = document.createElement("canvas");
      atlas.width = columns * tileSize;
      atlas.height = rows * tileSize;
      const ctx = atlas.getContext("2d");
      if (!ctx) return false;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, atlas.width, atlas.height);
      // Bound decoded-image memory and network concurrency for large galleries.
      for (let offset = 0; offset < tiles.length; offset += 8) {
        const loaded = await Promise.allSettled(tiles.slice(offset, offset + 8).map(loadTile));
        if (current !== generation || destroyed) return false;
        loaded.forEach((result, batchIndex) => {
          if (result.status !== "fulfilled") return;
          const index = offset + batchIndex;
          const image = result.value;
          const side = Math.min(image.naturalWidth, image.naturalHeight);
          ctx.drawImage(
            image,
            (image.naturalWidth - side) / 2,
            (image.naturalHeight - side) / 2,
            side,
            side,
            (index % columns) * tileSize,
            Math.floor(index / columns) * tileSize,
            tileSize,
            tileSize,
          );
        });
      }
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
      layout = { columns, rows, width, height, count: tiles.length };
      depths = new Float32Array(columns * rows);
      depthPixels = new Uint8Array(columns * rows * 4);
      fromDepths = depths.slice();
      active = -1;
      ready = true;
      // Drawn even while off screen: the page swaps its plain images for this canvas as soon as it resolves.
      const wasVisible = visible;
      visible = true;
      draw();
      visible = wasVisible;
      return true;
    },

    setOptions(next) {
      options = next;
      refresh();
    },

    setActive(index, instant = false) {
      if (!ready || active === index) return;
      fromDepths = depths.slice();
      active = index;
      animationStart = instant ? -Infinity : performance.now();
      refresh();
    },

    setVisible(next) {
      visible = next;
      if (visible) refresh();
      else ticker.remove(id);
    },

    destroy() {
      destroyed = true;
      generation++;
      ticker.remove(id);
      if (gl.isContextLost()) return;
      for (const texture of textures) gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      // Repeated client navigation must not retain GPU contexts, so give this
      // one back once the canvas has really left the page. A page that is only
      // hidden keeps its canvas and builds a new mosaic on it when it returns.
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
      });
    },
  };
}
