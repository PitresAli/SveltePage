/**
 * Lightweight multi-pass WebGL2 renderer for the liquid glass pipeline.
 *
 * Pipeline:
 *   Pass 0 (bgPass)     — render source image to FBO (for blur input)
 *   Pass 1 (vBlurPass)  — vertical Gaussian blur → FBO
 *   Pass 2 (hBlurPass)  — horizontal Gaussian blur → FBO
 *   Pass 3 (mainPass)   — final compositing → screen
 */

type Framebuffer = { fbo: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number };
type UniformValue = number | readonly number[] | Float32Array | WebGLTexture;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  if (gl.isContextLost()) return null;
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    if (!gl.isContextLost()) console.error("Shader compile error:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Compile and link a program, or null (with the reason logged) if either stage fails. */
export function createProgram(gl: WebGL2RenderingContext, vertSrc: string, fragSrc: string) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  // The shader objects are linked into the program now.
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Program link error:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/** RGBA16F where the device can render to it, RGBA8 otherwise. */
function allocate(gl: WebGL2RenderingContext, float: boolean, width: number, height: number) {
  if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
}

function createFramebuffer(gl: WebGL2RenderingContext, float: boolean, width: number, height: number): Framebuffer {
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  allocate(gl, float, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) console.error("Framebuffer incomplete:", status);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  return { fbo, texture, width, height };
}

function getUniformLocations(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const count: number = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (!info) continue;
    // For arrays like u_blurWeights[0], strip the [0] to get the base name.
    const baseName = info.name.replace(/\[0\]$/, "");
    if (info.size > 1) {
      for (let j = 0; j < info.size; j++) {
        uniforms[`${baseName}[${j}]`] = gl.getUniformLocation(program, `${baseName}[${j}]`);
      }
      uniforms[baseName] = gl.getUniformLocation(program, `${baseName}[0]`);
    } else {
      uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
  }
  return uniforms;
}

// Clip-space triangle strip covering the whole viewport.
const FULLSCREEN_QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

/** One fullscreen-quad shader pass, drawn to the canvas or to its own framebuffer. */
export class RenderPass {
  readonly program: WebGLProgram | null;
  readonly uniforms: Record<string, WebGLUniformLocation | null>;
  private fbo: Framebuffer | null = null;
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  private customGeometry = false;

  constructor(
    private gl: WebGL2RenderingContext,
    vertSrc: string,
    fragSrc: string,
    outputToScreen: boolean,
    private float: boolean,
  ) {
    this.program = createProgram(gl, vertSrc, fragSrc);
    this.uniforms = this.program ? getUniformLocations(gl, this.program) : {};
    if (!outputToScreen && this.program) {
      this.fbo = createFramebuffer(gl, float, gl.canvas.width, gl.canvas.height);
    }

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_QUAD, gl.DYNAMIC_DRAW);
    const loc = this.program ? gl.getAttribLocation(this.program, "a_position") : -1;
    if (loc >= 0) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
  }

  /**
   * Replace the pass geometry with an arbitrary 4-vertex triangle strip in
   * clip space. The vertex shader derives v_uv from a_position, so shrinking
   * the drawn area to the shape's silhouette leaves every rasterised fragment
   * identical; it just stops shading the ones that would be discarded.
   */
  setGeometry(clipStrip: Float32Array) {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buf);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, clipStrip, this.gl.DYNAMIC_DRAW);
    this.customGeometry = true;
  }

  /** Restore the default fullscreen quad. */
  resetGeometry() {
    if (!this.customGeometry) return;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buf);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, FULLSCREEN_QUAD, this.gl.DYNAMIC_DRAW);
    this.customGeometry = false;
  }

  resize(width: number, height: number) {
    if (!this.fbo || (this.fbo.width === width && this.fbo.height === height)) return;
    this.fbo.width = width;
    this.fbo.height = height;
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.fbo.texture);
    allocate(this.gl, this.float, width, height);
    this.gl.bindTexture(this.gl.TEXTURE_2D, null);
  }

  getOutputTexture() {
    return this.fbo?.texture ?? null;
  }

  /**
   * Set a float, vec2/3/4, float array or texture uniform. Call after
   * `gl.useProgram(pass.program)`. Textures need the unit to bind them to.
   */
  setUniform(name: string, value: UniformValue | null, textureUnit = 0) {
    const gl = this.gl;
    const loc = this.uniforms[name];
    if (!loc || value === null) return;

    if (value instanceof WebGLTexture) {
      gl.activeTexture(gl.TEXTURE0 + textureUnit);
      gl.bindTexture(gl.TEXTURE_2D, value);
      gl.uniform1i(loc, textureUnit);
    } else if (typeof value === "number") {
      gl.uniform1f(loc, value);
    } else if (value instanceof Float32Array || value.length > 4) {
      gl.uniform1fv(loc, value);
    } else if (value.length === 2) gl.uniform2fv(loc, value);
    else if (value.length === 3) gl.uniform3fv(loc, value);
    else if (value.length === 4) gl.uniform4fv(loc, value);
  }

  setUniformInt(name: string, value: number) {
    const loc = this.uniforms[name];
    if (loc) this.gl.uniform1i(loc, value);
  }

  /** Set a vec2 array uniform (e.g. polygon vertices) from a flat [x1,y1, x2,y2, …] list. */
  setUniform2fv(name: string, data: Float32Array | readonly number[]) {
    const loc = this.uniforms[name];
    if (loc) this.gl.uniform2fv(loc, data);
  }

  render() {
    const gl = this.gl;
    if (!this.program) return;
    if (this.fbo) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.fbo);
      gl.viewport(0, 0, this.fbo.width, this.fbo.height);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    }
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  dispose() {
    const gl = this.gl;
    if (this.program) gl.deleteProgram(this.program);
    if (this.fbo) {
      gl.deleteFramebuffer(this.fbo.fbo);
      gl.deleteTexture(this.fbo.texture);
    }
    gl.deleteBuffer(this.buf);
    gl.deleteVertexArray(this.vao);
  }
}

/**
 * Owns a WebGL2 context on `canvas` and a named set of passes. Use
 * `MultiPassRenderer.create`, which returns null when WebGL2 is unavailable so
 * callers can show their still instead.
 */
export class MultiPassRenderer {
  private passes = new Map<string, RenderPass>();

  private constructor(
    readonly gl: WebGL2RenderingContext,
    private float: boolean,
  ) {}

  static create(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (!gl) return null;
    // Needed to render into RGBA16F; without it the blur falls back to RGBA8.
    return new MultiPassRenderer(gl, Boolean(gl.getExtension("EXT_color_buffer_float")));
  }

  addPass(name: string, vertSrc: string, fragSrc: string, outputToScreen = false) {
    const pass = new RenderPass(this.gl, vertSrc, fragSrc, outputToScreen, this.float);
    this.passes.set(name, pass);
    return pass;
  }

  /** The named pass. Throws if it was never added, which is a programming error. */
  getPass(name: string) {
    const pass = this.passes.get(name);
    if (!pass) throw new Error(`Unknown render pass "${name}"`);
    return pass;
  }

  /**
   * Resize every pass's framebuffer. Passes named in `suspended` shrink to
   * 1x1 instead: they keep their program but release their memory, which
   * matters because the blur buffers are 8 bytes a pixel and are skipped
   * entirely at low quality.
   */
  resize(width: number, height: number, suspended?: ReadonlySet<string>) {
    for (const [name, pass] of this.passes) {
      const off = suspended?.has(name);
      pass.resize(off ? 1 : width, off ? 1 : height);
    }
  }

  /**
   * Free every pass. The context itself is left alive on purpose: Next.js keeps
   * a page's canvas around after you navigate away, and a scene that comes back
   * is handed the same context, which must still work.
   */
  dispose() {
    for (const pass of this.passes.values()) pass.dispose();
    this.passes.clear();
  }
}
