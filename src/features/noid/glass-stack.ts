import type { Quality } from "@/lib/render/device";
import { computeGaussianKernel } from "@/lib/webgl/gaussian-kernel";
import { BLUR_MAX, resolveBlurRadius, setupBlurPasses } from "@/lib/webgl/glass-blur";
import { MultiPassRenderer } from "@/lib/webgl/multi-pass-renderer";
import { mainFragmentShaderPolygon, vertexShader } from "@/lib/webgl/shaders";

/**
 * Draws every navigator cell into a single canvas with a single WebGL context.
 *
 * Each cell is a parallelogram sheared across a 1600-wide box, so on its own
 * it needs a canvas tall enough for the shear even when the visible band is 50
 * rows. Sharing one canvas lets the boxes overlap into the stack's own height:
 * one pixel budget for the whole navigator instead of one per cell.
 */

/** One cell to draw, in the stack's logical coordinates (y measured from the top). */
export type GlassCell = {
  src: string;
  /** The parallelogram: top-left, top-right, bottom-right, bottom-left as flat x, y pairs. */
  vertices: Float32Array;
  /** The rectangle the image is mapped across: x, y, width, height. */
  box: [number, number, number, number];
  center: [number, number];
  /** Largest inscribed distance, which the shader normalises depth by. */
  maxDepth: number;
  /** Whitening colour and its strength. */
  tint: [number, number, number, number];
  hovered: boolean;
  scale: number;
  offsetX: number;
  offsetY: number;
  /** Radians. */
  rotation: number;
  brightness: number;
  contrast: number;
  vibrance: number;
  saturation: number;
};

/** The glass material, with the same names and meanings as the page's toolbox. */
export type GlassParams = {
  refThickness: number;
  refFactor: number;
  baseDispersion: number;
  hoverDispersion: number;
  blurRadius: number;
  dispersionR: number;
  dispersionG: number;
  dispersionB: number;
  fresnelRange: number;
  fresnelHardness: number;
  fresnelFactor: number;
  glareAngle: number;
  glareFactor: number;
  glareConvergence: number;
  glareRange: number;
  glareHardness: number;
  shineStrength: number;
  lightingIntensity: number;
  highlightBias: number;
};

export type GlassFrame = {
  /** Back to front. */
  cells: readonly GlassCell[];
  params: GlassParams;
  quality: Quality;
  /** Width of the logical space the cells are described in. */
  logicalWidth: number;
  /** How far the backing store was shrunk below the device pixel ratio to fit the pixel budget (0..1). */
  renderScale: number;
};

export type GlassStack = {
  draw(frame: GlassFrame): void;
  dispose(): void;
};

type Texture = {
  texture: WebGLTexture;
  width: number;
  height: number;
  ready: boolean;
  blur: { texture: WebGLTexture; framebuffer: WebGLFramebuffer } | null;
  /** What the frosted copy was made for; it is remade when this changes. */
  blurKey: string;
};

const RASTER_MARGIN_PX = 3;
const SEAM_OVERLAP_PX = 1.25;
// Resolution the frosted copy of each image is blurred at. The blur only shows
// through near a cell's edge, so it does not need canvas resolution.
const BLUR_WIDTH = 384;
// Triangle-strip order for a quad given as a loop.
const STRIP_ORDER = [0, 1, 3, 2] as const;

/** The outward unit normal of edge (x0, y0)→(x1, y1) of a polygon centred on (cx, cy). */
function edgeNormal(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, out: [number, number]) {
  let nx = -(y1 - y0);
  let ny = x1 - x0;
  const length = Math.hypot(nx, ny) || 1;
  nx /= length;
  ny /= length;
  if (nx * ((x0 + x1) / 2 - cx) + ny * ((y0 + y1) / 2 - cy) < 0) {
    nx = -nx;
    ny = -ny;
  }
  out[0] = nx;
  out[1] = ny;
}

const previousNormal: [number, number] = [0, 0];
const nextNormal: [number, number] = [0, 0];

/** Offset a 4-vertex convex polygon outward by `margin` along each corner's miter. */
function growPolygon(polygon: Float32Array, margin: number, out: Float32Array) {
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < 8; i += 2) {
    cx += polygon[i];
    cy += polygon[i + 1];
  }
  cx /= 4;
  cy /= 4;

  for (let i = 0; i < 4; i++) {
    const p = i * 2;
    const a = ((i + 3) % 4) * 2;
    const b = ((i + 1) % 4) * 2;
    edgeNormal(polygon[a], polygon[a + 1], polygon[p], polygon[p + 1], cx, cy, previousNormal);
    edgeNormal(polygon[p], polygon[p + 1], polygon[b], polygon[b + 1], cx, cy, nextNormal);

    let mx = previousNormal[0] + nextNormal[0];
    let my = previousNormal[1] + nextNormal[1];
    const length = Math.hypot(mx, my) || 1;
    mx /= length;
    my /= length;

    const reach = margin / Math.max(mx * nextNormal[0] + my * nextNormal[1], 0.2);
    out[p] = polygon[p] + mx * reach;
    out[p + 1] = polygon[p + 1] + my * reach;
  }
}

function setSampling(gl: WebGL2RenderingContext) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/**
 * Start drawing glass cells on `canvas`, or return null when WebGL2 is not
 * available (the navigator then shows its flat cells). `onImage` is called
 * whenever a cell image finishes loading, which is when a new frame is due.
 */
export function createGlassStack(canvas: HTMLCanvasElement, onImage: () => void): GlassStack | null {
  const renderer = MultiPassRenderer.create(canvas);
  if (!renderer) return null;
  const { gl } = renderer;

  setupBlurPasses(renderer);
  const main = renderer.addPass("main", vertexShader, mainFragmentShaderPolygon, true);
  const vBlur = renderer.getPass("vBlur");
  const hBlur = renderer.getPass("hBlur");
  if (!main.program || !vBlur.program || !hBlur.program) {
    renderer.dispose();
    return null;
  }

  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  // The blur passes work at their own small resolution, never the canvas.
  vBlur.resize(1, 1);
  hBlur.resize(1, 1);

  // Must match what the blur passes render into, so the frosted copy can be blitted out of them.
  const float = Boolean(gl.getExtension("EXT_color_buffer_float"));
  // Phones commonly stop at 4096; a couple of the process images are taller.
  const maxTextureSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096);
  const textures = new Map<string, Texture>();
  const started = performance.now();
  let disposed = false;
  let blurWeights: Float32Array | null = null;

  const polygon = new Float32Array(8);
  const shaderPolygon = new Float32Array(8);
  const rasterPolygon = new Float32Array(8);
  const clipStrip = new Float32Array(8);

  /** The texture for `src`, loading it the first time it is asked for. */
  function textureFor(src: string) {
    const known = textures.get(src);
    if (known) return known;
    const entry: Texture = { texture: gl.createTexture(), width: 1, height: 1, ready: false, blur: null, blurKey: "" };
    textures.set(src, entry);

    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (disposed) return;
      const shrink = Math.min(1, maxTextureSize / Math.max(image.naturalWidth, image.naturalHeight, 1));
      entry.width = Math.max(1, Math.round(image.naturalWidth * shrink));
      entry.height = Math.max(1, Math.round(image.naturalHeight * shrink));
      let source: TexImageSource = image;
      if (shrink < 1) {
        const scaled = document.createElement("canvas");
        scaled.width = entry.width;
        scaled.height = entry.height;
        scaled.getContext("2d")?.drawImage(image, 0, 0, entry.width, entry.height);
        source = scaled;
      }
      gl.bindTexture(gl.TEXTURE_2D, entry.texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      setSampling(gl);
      entry.ready = true;
      entry.blurKey = "";
      onImage();
    };
    image.src = src;
    return entry;
  }

  /**
   * The frosted copy of an image. Only the image, the blur radius and the
   * canvas width affect it, so it is made once and reused until one changes.
   */
  function blurredCopy(entry: Texture, boxAspect: number, blurRadius: number) {
    const width = BLUR_WIDTH;
    const height = Math.max(1, Math.round(BLUR_WIDTH / Math.max(boxAspect, 0.01)));
    const radius = Math.max(1, Math.round(Math.min(blurRadius, BLUR_MAX) * (width / Math.max(canvas.width, 1))));
    const key = `${width}x${height}:${radius}`;
    if (entry.blur && entry.blurKey === key) return entry.blur.texture;

    vBlur.resize(width, height);
    hBlur.resize(width, height);
    if (blurWeights?.length !== radius + 1) blurWeights = computeGaussianKernel(radius);

    gl.useProgram(vBlur.program);
    vBlur.setUniform("u_source", entry.texture, 0);
    vBlur.setUniform("u_resolution", [width, height]);
    vBlur.setUniformInt("u_blurRadius", radius);
    vBlur.setUniform("u_blurWeights", blurWeights);
    vBlur.render();

    gl.useProgram(hBlur.program);
    hBlur.setUniform("u_source", vBlur.getOutputTexture(), 0);
    hBlur.setUniform("u_resolution", [width, height]);
    hBlur.setUniformInt("u_blurRadius", radius);
    hBlur.setUniform("u_blurWeights", blurWeights);
    hBlur.render();

    // `render()` leaves the pass's framebuffer bound, so it is the read side of this blit.
    entry.blur ??= { texture: gl.createTexture(), framebuffer: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, entry.blur.texture);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    setSampling(gl);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, entry.blur.framebuffer);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, entry.blur.texture, 0);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    entry.blurKey = key;
    return entry.blur.texture;
  }

  return {
    draw({ cells, params, quality, logicalWidth, renderScale }) {
      const { width, height } = canvas;
      if (disposed || width <= 0 || height <= 0) return;
      const scale = width / logicalWidth;
      const blurRadius = resolveBlurRadius(params.blurRadius, quality);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(main.program);
      main.setUniform("u_resolution", [width, height]);
      main.setUniform("u_time", (performance.now() - started) / 1000);
      main.setUniform("u_transition", 1);
      main.setUniform("u_imageMix", 1);
      main.setUniform("u_hasOld", 0);
      main.setUniform("u_highlight", params.highlightBias);
      main.setUniform("u_refFactor", params.refFactor);
      main.setUniform("u_dispersionR", params.dispersionR);
      main.setUniform("u_dispersionG", params.dispersionG);
      main.setUniform("u_dispersionB", params.dispersionB);
      main.setUniform("u_baseDispersion", params.baseDispersion);
      main.setUniform("u_hoverDispersion", params.hoverDispersion);
      main.setUniform("u_fresnelRange", params.fresnelRange);
      main.setUniform("u_fresnelHardness", params.fresnelHardness);
      main.setUniform("u_fresnelFactor", params.fresnelFactor);
      main.setUniform("u_glareAngle", params.glareAngle);
      main.setUniform("u_glareFactor", params.glareFactor);
      main.setUniform("u_glareConvergence", params.glareConvergence);
      main.setUniform("u_glareRange", params.glareRange * Math.sqrt(renderScale));
      main.setUniform("u_glareHardness", params.glareHardness);
      main.setUniform("u_shineStrength", params.shineStrength);
      main.setUniform("u_lightingIntensity", params.lightingIntensity);
      main.setUniform("u_refThickness", params.refThickness * renderScale);
      main.setUniform("u_quality", quality === "high" ? 3 : quality === "medium" ? 2 : 1);
      main.setUniformInt("u_polyCount", 4);
      main.setUniform("u_cornerRadius", 0);

      for (const cell of cells) {
        const entry = textureFor(cell.src);
        if (!entry.ready) continue;

        const [x, y, boxWidth, boxHeight] = cell.box;
        const blurred = quality === "low" ? entry.texture : blurredCopy(entry, boxWidth / boxHeight, blurRadius);
        // Making a frosted copy switches programs; come back before setting this cell's uniforms.
        gl.useProgram(main.program);

        main.setUniform("u_texture", entry.texture, 0);
        main.setUniform("u_textureOld", entry.texture, 1);
        main.setUniform("u_blurred", blurred, 2);
        main.setUniform("u_textureSize", [entry.width, entry.height]);
        main.setUniform("u_textureSizeOld", [entry.width, entry.height]);
        main.setUniform("u_cellBox", [x * scale, y * scale, boxWidth * scale, boxHeight * scale]);
        main.setUniform("u_hovered", cell.hovered ? 1 : 0);
        main.setUniform("u_tint", cell.tint);
        main.setUniform("u_cellCenter", [cell.center[0] * scale, cell.center[1] * scale]);
        main.setUniform("u_maxDepth", cell.maxDepth * scale);
        main.setUniform("u_imageTransform", [cell.scale, cell.offsetX, cell.offsetY]);
        main.setUniform("u_imageTransformOld", [cell.scale, cell.offsetX, cell.offsetY]);
        main.setUniform("u_imageRotation", cell.rotation);
        main.setUniform("u_brightness", cell.brightness);
        main.setUniform("u_contrast", cell.contrast);
        main.setUniform("u_vibrance", cell.vibrance);
        main.setUniform("u_saturation", cell.saturation);

        for (let i = 0; i < 8; i++) polygon[i] = cell.vertices[i] * scale;
        // Adjacent cells meet at the same mathematical line. A tiny shared
        // overlap prevents downsampled canvases from exposing a white seam
        // where both antialiased edges otherwise have partial coverage.
        growPolygon(polygon, SEAM_OVERLAP_PX, shaderPolygon);
        main.setUniform2fv("u_polyVertices", shaderPolygon);

        // Rasterise only this cell's silhouette. With every cell sharing the
        // canvas this is what keeps them from each shading the full frame.
        growPolygon(polygon, RASTER_MARGIN_PX + SEAM_OVERLAP_PX, rasterPolygon);
        for (let k = 0; k < 4; k++) {
          const source = STRIP_ORDER[k] * 2;
          clipStrip[k * 2] = (rasterPolygon[source] / width) * 2 - 1;
          clipStrip[k * 2 + 1] = 1 - (rasterPolygon[source + 1] / height) * 2;
        }
        main.setGeometry(clipStrip);
        main.render();
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      for (const entry of textures.values()) {
        gl.deleteTexture(entry.texture);
        if (entry.blur) {
          gl.deleteTexture(entry.blur.texture);
          gl.deleteFramebuffer(entry.blur.framebuffer);
        }
      }
      textures.clear();
      renderer.dispose();
    },
  };
}
