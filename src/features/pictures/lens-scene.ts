/**
 * Every lens of the gallery, drawn on one canvas from one WebGL context.
 *
 * The original gave each lens its own canvas and context, which browsers cap
 * at around eight to sixteen a page. Here each lens is a viewport-sized draw
 * of the same organic glass shader, so any number of photos costs one context.
 *
 * Nothing is drawn unless something changed, and then only what changed: a
 * lens easing toward its hovered look repaints its own box, not the gallery.
 * That is why the drawing buffer is preserved between frames.
 */
import { getDevice } from "@/lib/render/device";
import type { Tick } from "@/lib/render/ticker";
import type { Scene } from "@/lib/render/use-scene";
import { rgb } from "@/lib/toolbox/schema";
import { computeGaussianKernel } from "@/lib/webgl/gaussian-kernel";
import { BLUR_MAX, resolveBlurRadius } from "@/lib/webgl/glass-blur";
import { createProgram } from "@/lib/webgl/multi-pass-renderer";
import { blurHShader, blurVShader, mainFragmentShaderOrganicVoronoi, vertexShader } from "@/lib/webgl/shaders";
import { EMPTY_LAYOUT, type Layout, MAX_CELLS } from "./layout";
import { picturesSettings } from "./settings";

export type LensScene = Scene & {
  setLayout(layout: Layout): void;
  setDrum(axis: number, radius: number, height: number): void;
  /** The photos to show as hovered: under the pointer, previewed by a tap, or focused. */
  setActive(photos: readonly number[]): void;
  /** Begin the entrance. Lenses appear from now on, as their photos arrive. */
  reveal(): void;
};

type Target = { fbo: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number };

type Lens = {
  /** The decoded photo, kept so it can be uploaded again at another size. */
  image: HTMLImageElement | null;
  texture: WebGLTexture | null;
  textureWidth: number;
  textureHeight: number;
  blur: Target | null;
  /** What the blurred copy was made from; it is redone when this changes. */
  blurKey: string;
  /** This lens's share (0..1) of the entrance stagger. */
  delay: number;
  /** When its entrance starts, in ticker time, once known. */
  shownAt: number | null;
  opacity: number;
  /** The shader's 0..1 from clear photo to full glass. */
  transition: number;
  hover: number;
  /** Eased 0..1 toward the hover brightness. */
  lift: number;
  tint: [number, number, number, number];
};

/** A CSS cubic-bezier timing function. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (at(x1, x2, mid) < x) low = mid;
      else high = mid;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

// The original faded each lens with two stacked CSS transitions: its cell (520 ms) and its canvas (1200 ms).
const cellFade = cubicBezier(0.22, 0.61, 0.36, 1);
const canvasFade = cubicBezier(0.1, 0.7, 0.2, 0.95);
const CELL_FADE_SHARE = 520 / 1200;

/** How quickly the tint follows (a 0.3 lerp per 60 Hz frame in the original). */
const TINT_EASE_MS = 47;
/** The hover brightness used a 300 ms CSS transition. */
const LIFT_EASE_MS = 90;

const FULLSCREEN_QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

/** A linked program with its own quad and name-addressed uniforms. */
function createPass(gl: WebGL2RenderingContext, quad: WebGLBuffer, fragment: string) {
  const program = createProgram(gl, vertexShader, fragment);
  if (!program) throw new Error("A lens shader failed to compile");
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const locations = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    let location = locations.get(name);
    if (location === undefined) {
      location = gl.getUniformLocation(program, name);
      locations.set(name, location);
    }
    return location;
  };

  return {
    use() {
      gl.useProgram(program);
      gl.bindVertexArray(vao);
    },
    draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4),
    float: (name: string, value: number) => gl.uniform1f(at(name), value),
    int: (name: string, value: number) => gl.uniform1i(at(name), value),
    vec2: (name: string, x: number, y: number) => gl.uniform2f(at(name), x, y),
    vec3: (name: string, x: number, y: number, z: number) => gl.uniform3f(at(name), x, y, z),
    vec4: (name: string, value: readonly number[]) => gl.uniform4fv(at(name), value),
    floats: (name: string, values: Float32Array) => gl.uniform1fv(at(name), values),
    vec2s: (name: string, values: Float32Array) => gl.uniform2fv(at(name), values),
    dispose() {
      gl.deleteProgram(program);
      gl.deleteVertexArray(vao);
    },
  };
}

function setSampling(gl: WebGL2RenderingContext) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/**
 * Build the scene for `sources` (one lens per photo, in order). Throws when
 * WebGL2 or a shader is unavailable, so the page can show its plain version.
 */
export function createLensScene(canvas: HTMLCanvasElement, sources: readonly string[]): LensScene {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    // Each lens fades in on its own by scaling only the alpha it writes.
    premultipliedAlpha: false,
    // Frames repaint single lenses, so the rest of the picture has to survive.
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  if (!context || context.isContextLost()) throw new Error("WebGL2 is unavailable");
  // A const binding keeps the non-null type inside the closures below.
  const gl = context;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_QUAD, gl.STATIC_DRAW);
  const vBlur = createPass(gl, quad, blurVShader);
  const hBlur = createPass(gl, quad, blurHShader);
  const glass = createPass(gl, quad, mainFragmentShaderOrganicVoronoi);

  const reported: unknown = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const maxTextureSize = typeof reported === "number" ? Math.min(4096, reported) : 2048;
  // For scaling a photo down before upload: phones cannot take a 16 MP texture.
  const resizer = document.createElement("canvas");
  const resizerContext = resizer.getContext("2d");
  const kernels = new Map<number, Float32Array>();
  const centers = new Float32Array(MAX_CELLS * 2);

  let layout = EMPTY_LAYOUT;
  let pixelRatio = 1;
  let drum: { axis: number; radius: number; height: number } | null = null;
  let active: readonly number[] = [];
  let revealed = false;
  let disposed = false;
  /** Everything needs repainting (layout, size, a toolbox value, a new photo). */
  let dirty = true;
  /** Photos whose lens moved this frame. */
  const changed = new Set<number>();
  let lastValues: unknown = null;
  /** Shared intermediate for the vertical blur pass. */
  let scratch: Target | null = null;

  const lenses: Lens[] = sources.map((src) => {
    const lens: Lens = {
      image: null,
      texture: null,
      textureWidth: 1,
      textureHeight: 1,
      blur: null,
      blurKey: "",
      delay: Math.random(),
      shownAt: null,
      opacity: 0,
      transition: 0,
      hover: 0,
      lift: 0,
      tint: [1, 1, 1, 0],
    };
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.src = src;
    image
      .decode()
      .then(() => {
        if (disposed) return;
        lens.image = image;
        dirty = true;
      })
      .catch(() => {
        if (!disposed) console.warn("[pictures] could not load", src);
      });
    return lens;
  });

  function createTarget(width: number, height: number): Target {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    setSampling(gl);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { fbo, texture, width, height };
  }

  function sizeTarget(target: Target | null, width: number, height: number) {
    if (!target) return createTarget(width, height);
    if (target.width !== width || target.height !== height) {
      gl.bindTexture(gl.TEXTURE_2D, target.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      target.width = width;
      target.height = height;
    }
    return target;
  }

  function deleteTarget(target: Target | null) {
    if (!target) return;
    gl.deleteFramebuffer(target.fbo);
    gl.deleteTexture(target.texture);
  }

  /** Upload the photo no larger than it needs to be to cover a `width` × `height` box. */
  function uploadPhoto(lens: Lens, image: HTMLImageElement, width: number, height: number) {
    const { naturalWidth, naturalHeight } = image;
    const budget = Math.sqrt((getDevice().maxGlassPixels * 2) / (naturalWidth * naturalHeight));
    const scale = Math.min(
      1,
      Math.max(width / naturalWidth, height / naturalHeight),
      maxTextureSize / naturalWidth,
      maxTextureSize / naturalHeight,
      budget,
    );
    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));
    // Close enough already: a resize of a few pixels is not worth another upload.
    if (lens.texture && targetWidth <= lens.textureWidth * 1.15 && targetWidth >= lens.textureWidth * 0.5) return;

    let source: TexImageSource = image;
    if (scale < 1 && resizerContext) {
      resizer.width = targetWidth;
      resizer.height = targetHeight;
      resizerContext.imageSmoothingQuality = "high";
      resizerContext.drawImage(image, 0, 0, targetWidth, targetHeight);
      source = resizer;
    }
    lens.texture ??= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, lens.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    setSampling(gl);
    lens.textureWidth = source === image ? naturalWidth : targetWidth;
    lens.textureHeight = source === image ? naturalHeight : targetHeight;
    lens.blurKey = "";
  }

  /** The blurred copy of a lens's photo, stretched over its box as the shader expects. */
  function blurPhoto(lens: Lens, texture: WebGLTexture, width: number, height: number, radius: number) {
    // Keep each blur buffer inside the device's budget; the radius shrinks with it.
    const fit = Math.min(1, Math.sqrt(getDevice().maxGlassPixels / (width * height)));
    const targetWidth = Math.max(1, Math.round(width * fit));
    const targetHeight = Math.max(1, Math.round(height * fit));
    const size = Math.max(1, Math.round(Math.min(radius, BLUR_MAX) * fit));
    const key = `${targetWidth}x${targetHeight}:${size}`;
    if (lens.blur && lens.blurKey === key) return;
    lens.blurKey = key;

    let weights = kernels.get(size);
    if (!weights) {
      weights = computeGaussianKernel(size);
      kernels.set(size, weights);
    }
    const middle = (scratch = sizeTarget(scratch, targetWidth, targetHeight));
    const blurred = (lens.blur = sizeTarget(lens.blur, targetWidth, targetHeight));

    gl.disable(gl.BLEND);
    gl.viewport(0, 0, targetWidth, targetHeight);
    gl.activeTexture(gl.TEXTURE0);
    const passes = [
      { pass: vBlur, from: texture, to: middle },
      { pass: hBlur, from: middle.texture, to: blurred },
    ];
    for (const { pass, from, to } of passes) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      gl.bindTexture(gl.TEXTURE_2D, from);
      pass.use();
      pass.int("u_source", 0);
      pass.vec2("u_resolution", targetWidth, targetHeight);
      pass.int("u_blurRadius", size);
      pass.floats("u_blurWeights", weights);
      pass.draw();
    }
  }

  /** Each cell's box in device pixels, measured from the top-left like the layout. */
  function boxOf(index: number) {
    const cell = layout.cells[index];
    return {
      x: Math.round(cell.x * pixelRatio),
      y: Math.round(cell.y * pixelRatio),
      width: Math.round(cell.width * pixelRatio),
      height: Math.round(cell.height * pixelRatio),
    };
  }

  type Box = ReturnType<typeof boxOf>;
  const overlaps = (a: Box, b: Box) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  /** Repaint the whole gallery, or only the boxes of the `only` photos. */
  function draw(only: ReadonlySet<number> | null) {
    const values = picturesSettings.get();
    const quality = getDevice().quality;
    const blurRadius = resolveBlurRadius(values.blur.radius, quality);
    const boxes = layout.cells.map((_, index) => boxOf(index));
    const projection = drum;
    const projected = projection && boxes.map(box => {
      const radius = projection.radius * pixelRatio;
      const top = box.y - projection.axis * pixelRatio;
      const center = projection.height * pixelRatio / 2;
      const project = (y: number) => radius * Math.sin(Math.max(-Math.PI/2, Math.min(Math.PI/2, y / radius)));
      const start = Math.round(center + project(top));
      const end = Math.round(center + project(top + box.height));
      return { radius, top, start, height: end - start, offset: start - center };
    });

    // Uploads and blurs first: they change the framebuffer, viewport and program.
    for (let index = 0; index < layout.cells.length; index++) {
      const lens = lenses[layout.cells[index].photoIndex];
      const box = boxes[index];
      if (!lens?.image || box.width < 1 || box.height < 1) continue;
      uploadPhoto(lens, lens.image, box.width, box.height);
      if (lens.texture) blurPhoto(lens, lens.texture, box.width, box.height, blurRadius);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);

    glass.use();
    glass.int("u_texture", 0);
    glass.int("u_textureOld", 0);
    glass.int("u_blurred", 2);
    glass.float("u_highlight", values.light.shineBias);
    // No crossfade between photos here: every lens keeps its one photo.
    glass.float("u_imageMix", 1);
    glass.float("u_hasOld", 0);
    glass.vec3("u_imageTransform", 1, 0, 0);
    glass.vec3("u_imageTransformOld", 1, 0, 0);
    glass.float("u_refThickness", values.refraction.thickness);
    glass.float("u_refFactor", values.refraction.factor);
    glass.float("u_dispersionR", values.dispersion.red);
    glass.float("u_dispersionG", values.dispersion.green);
    glass.float("u_dispersionB", values.dispersion.blue);
    glass.float("u_baseDispersion", values.dispersion.base);
    glass.float("u_hoverDispersion", values.dispersion.hover);
    glass.float("u_fresnelHardness", values.fresnel.hardness);
    glass.float("u_fresnelFactor", values.fresnel.factor);
    glass.float("u_glareAngle", values.glare.angle);
    glass.float("u_glareFactor", values.glare.factor);
    glass.float("u_glareConvergence", values.glare.convergence);
    glass.float("u_glareRange", values.glare.range);
    glass.float("u_glareHardness", values.glare.hardness);
    glass.float("u_shineStrength", values.light.shine);
    glass.float("u_lightingIntensity", values.light.lighting);
    glass.float("u_quality", quality === "high" ? 3 : quality === "medium" ? 2 : 1);
    let previousField: Layout["cells"][number]["field"];
    function bindField(field: NonNullable<typeof previousField>) {
      if (field === previousField) return;
      previousField = field;
      for (let i = 0; i < field.centers.length; i++) centers[i] = field.centers[i] * pixelRatio;
      glass.vec2s("u_allCenters", centers);
      glass.int("u_cellCount", field.centers.length / 2);
      glass.float("u_gap", field.gap * pixelRatio);
      glass.float("u_smoothness", field.smoothness * pixelRatio);
    }

    const brightness = values.hover.brightness - 1;
    function drawLens(index: number) {
      const lens = lenses[layout.cells[index].photoIndex];
      if (!lens?.texture || !lens.blur || lens.opacity <= 0) return;
      const box = boxes[index];

      const arc = projected?.[index];
      if (arc) {
        if (arc.height <= 0 || arc.start >= canvas.height || arc.start + arc.height <= 0) return;
        gl.viewport(box.x, canvas.height - arc.start - arc.height, box.width, arc.height);
        glass.vec4("u_drum", [arc.radius, arc.top, arc.offset, arc.height]);
      } else {
        gl.viewport(box.x, canvas.height - box.y - box.height, box.width, box.height);
        glass.vec4("u_drum", [0, 0, 0, 0]);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, lens.texture);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, lens.blur.texture);
      glass.vec2("u_resolution", box.width, box.height);
      const local = layout.cells[index].field;
      bindField(local ?? layout);
      glass.vec2("u_boundsOffset", local ? 0 : box.x, local ? 0 : box.y);
      glass.vec2("u_textureSize", lens.textureWidth, lens.textureHeight);
      glass.vec2("u_textureSizeOld", lens.textureWidth, lens.textureHeight);
      glass.int("u_thisCellIndex", local ? 0 : index);
      glass.float("u_hovered", lens.hover);
      glass.float("u_transition", lens.transition);
      glass.vec4("u_tint", lens.tint);

      // Colour is written as is and alpha scaled by the lens's opacity. Lenses never overlap, so
      // what is under a lens is always still clear, and the pixels around it are left alone.
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.blendColor(0, 0, 0, lens.opacity);
      glass.draw();

      // The hover brightness (a CSS filter on the original's cell): add a share of the lens to itself.
      if (brightness * lens.lift > 0.002) {
        gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
        gl.blendColor(0, 0, 0, brightness * lens.lift);
        glass.draw();
      }
    }

    gl.enable(gl.BLEND);
    // Past a third of the lenses, box by box costs more than starting again.
    if (projection || !only || only.size * 3 > layout.cells.length) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (let index = 0; index < layout.cells.length; index++) drawLens(index);
      return;
    }

    // Boxes overlap their neighbours' edges, so a box is wiped and everything that reaches into it redrawn.
    gl.enable(gl.SCISSOR_TEST);
    for (let index = 0; index < layout.cells.length; index++) {
      if (!only.has(layout.cells[index].photoIndex)) continue;
      const box = boxes[index];
      gl.scissor(box.x, canvas.height - box.y - box.height, box.width, box.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (let other = 0; other < layout.cells.length; other++) {
        if (overlaps(box, boxes[other])) drawLens(other);
      }
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Move every lens's eased values on by one tick, noting in `changed` which lenses moved. */
  function step(tick: Tick) {
    const { hover, entrance, tint } = picturesSettings.get();
    const ease = (ms: number) => 1 - Math.exp(-tick.delta / Math.max(1, ms));
    const hoverEase = ease(hover.ease);
    const tintEase = ease(TINT_EASE_MS);
    const liftEase = ease(LIFT_EASE_MS);
    const [red, green, blue] = rgb(tint.colour);

    for (let photo = 0; photo < lenses.length; photo++) {
      const lens = lenses[photo];
      const approach = (current: number, target: number, amount: number) => {
        if (current === target) return current;
        changed.add(photo);
        const next = current + (target - current) * amount;
        return Math.abs(target - next) < 0.001 ? target : next;
      };

      const lit = active.includes(photo) ? 1 : 0;
      lens.hover = approach(lens.hover, lit, hoverEase);
      lens.lift = approach(lens.lift, lit, liftEase);
      lens.tint[0] = approach(lens.tint[0], red, tintEase);
      lens.tint[1] = approach(lens.tint[1], green, tintEase);
      lens.tint[2] = approach(lens.tint[2], blue, tintEase);
      // A lit lens takes a little more of the tint, and never less than 0.15.
      const alpha = lit ? Math.max(tint.opacity + hover.tintBoost, 0.15) : tint.opacity;
      lens.tint[3] = approach(lens.tint[3], alpha, tintEase);

      if (!lens.image || !revealed) continue;
      // With motion off the entrance lands at once; pointing at a lens still eases.
      lens.shownAt ??= tick.timestamp + (tick.still ? 0 : lens.delay * entrance.stagger);
      const since = tick.timestamp - lens.shownAt;
      if (since < 0) continue;
      const opacity =
        tick.still || entrance.fade <= 0
          ? 1
          : cellFade(Math.min(1, since / (entrance.fade * CELL_FADE_SHARE))) *
            canvasFade(Math.min(1, since / entrance.fade));
      if (opacity !== lens.opacity) {
        lens.opacity = opacity;
        changed.add(photo);
      }
      // From the clock rather than per frame, so a slow device settles in the same time.
      const settled = tick.still ? 1 : 1 - Math.exp(-since / entrance.settle);
      const transition = settled > 0.999 ? 1 : settled;
      if (transition !== lens.transition) {
        lens.transition = transition;
        changed.add(photo);
      }
    }
  }

  return {
    setDrum(axis, radius, height) {
      if (drum?.axis === axis && drum.radius === radius && drum.height === height) return;
      drum = { axis, radius, height };
      dirty = true;
    },
    setLayout(next) {
      layout = next;
      dirty = true;
    },
    setActive(photos) {
      active = photos;
    },
    reveal() {
      revealed = true;
    },
    frame(tick) {
      const values = picturesSettings.get();
      if (values !== lastValues) {
        lastValues = values;
        dirty = true;
      }
      changed.clear();
      step(tick);
      if (!dirty && changed.size === 0) return;
      draw(dirty ? null : changed);
      dirty = false;
    },
    resize(_width, _height, ratio) {
      pixelRatio = ratio;
      dirty = true;
    },
    dispose() {
      disposed = true;
      for (const lens of lenses) {
        gl.deleteTexture(lens.texture);
        deleteTarget(lens.blur);
      }
      deleteTarget(scratch);
      vBlur.dispose();
      hBlur.dispose();
      glass.dispose();
      gl.deleteBuffer(quad);
      // React may reactivate this same canvas after a route change.
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
