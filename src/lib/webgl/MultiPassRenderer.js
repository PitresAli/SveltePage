/**
 * Lightweight multi-pass WebGL2 renderer for the liquid glass pipeline.
 * 
 * Pipeline:
 *   Pass 0 (bgPass)     — render source image to FBO (for blur input)
 *   Pass 1 (vBlurPass)  — vertical Gaussian blur → FBO
 *   Pass 2 (hBlurPass)  — horizontal Gaussian blur → FBO
 *   Pass 3 (mainPass)   — final compositing → screen
 */

// ─── Shader compilation helpers ───

function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const info = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        console.error('Shader compile error:', info);
        return null;
    }
    return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program link error:', gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        return null;
    }

    // Clean up shader objects (they're linked into the program now)
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    return program;
}

// ─── Framebuffer with float texture ───

function createFramebuffer(gl, width, height) {
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);

    // Use RGBA16F for higher precision (requires EXT_color_buffer_float)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
        console.error('Framebuffer incomplete:', status);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return { fbo, texture, width, height };
}

function resizeFramebuffer(gl, fb, width, height) {
    fb.width = width;
    fb.height = height;
    gl.bindTexture(gl.TEXTURE_2D, fb.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.FLOAT, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
}

// ─── Uniform setter helpers ───

function getUniformLocations(gl, program) {
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (!info) continue;
        // For arrays like u_blurWeights[0], strip the [0] to get the base name
        const baseName = info.name.replace(/\[0\]$/, '');
        if (info.size > 1) {
            // It's an array uniform — store locations for each element
            for (let j = 0; j < info.size; j++) {
                const elemName = `${baseName}[${j}]`;
                uniforms[elemName] = gl.getUniformLocation(program, elemName);
            }
            // Also store base name pointing to [0]
            uniforms[baseName] = gl.getUniformLocation(program, `${baseName}[0]`);
        } else {
            uniforms[info.name] = gl.getUniformLocation(program, info.name);
        }
    }
    return uniforms;
}

// ─── RenderPass ───

// Clip-space triangle strip covering the whole viewport.
const FULLSCREEN_QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

class RenderPass {
    /**
     * @param {WebGL2RenderingContext} gl
     * @param {string} vertSrc
     * @param {string} fragSrc
     * @param {boolean} outputToScreen - if true, renders to canvas; else to FBO
     */
    constructor(gl, vertSrc, fragSrc, outputToScreen = false) {
        this.gl = gl;
        this.program = createProgram(gl, vertSrc, fragSrc);
        this.uniforms = this.program ? getUniformLocations(gl, this.program) : {};
        this.outputToScreen = outputToScreen;
        this.fbo = null;

        if (!outputToScreen && this.program) {
            this.fbo = createFramebuffer(gl, gl.canvas.width, gl.canvas.height);
        }

        // Create VAO with fullscreen quad
        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);
        this.buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
        gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_QUAD, gl.DYNAMIC_DRAW);
        const loc = gl.getAttribLocation(this.program, 'a_position');
        if (loc >= 0) {
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        }
        gl.bindVertexArray(null);
        this.customGeometry = false;
    }

    /**
     * Replace the pass geometry with an arbitrary 4-vertex triangle strip in
     * clip space. The vertex shader derives v_uv from a_position, so shrinking
     * the drawn area to the shape's silhouette leaves every rasterised fragment
     * identical — it just stops shading the ones that would be discarded.
     * @param {Float32Array} clipStrip - [x0,y0, x1,y1, x2,y2, x3,y3]
     */
    setGeometry(clipStrip) {
        const gl = this.gl;
        if (!this.buf) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
        gl.bufferData(gl.ARRAY_BUFFER, clipStrip, gl.DYNAMIC_DRAW);
        this.customGeometry = true;
    }

    /** Restore the default fullscreen quad. */
    resetGeometry() {
        if (!this.customGeometry) return;
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
        gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_QUAD, gl.DYNAMIC_DRAW);
        this.customGeometry = false;
    }

    resize(width, height) {
        if (this.fbo) {
            resizeFramebuffer(this.gl, this.fbo, width, height);
        }
    }

    getOutputTexture() {
        return this.fbo ? this.fbo.texture : null;
    }

    /**
     * Set a uniform value. Supports float, int, vec2, vec3, vec4, float arrays, and textures.
     */
    setUniform(name, value, textureUnit) {
        const gl = this.gl;
        const loc = this.uniforms[name];
        if (loc === undefined || loc === null) return;

        if (value instanceof WebGLTexture) {
            gl.activeTexture(gl.TEXTURE0 + textureUnit);
            gl.bindTexture(gl.TEXTURE_2D, value);
            gl.uniform1i(loc, textureUnit);
        } else if (value instanceof Float32Array || (Array.isArray(value) && value.length > 4)) {
            gl.uniform1fv(loc, value);
        } else if (Array.isArray(value)) {
            if (value.length === 2) gl.uniform2fv(loc, value);
            else if (value.length === 3) gl.uniform3fv(loc, value);
            else if (value.length === 4) gl.uniform4fv(loc, value);
        } else if (typeof value === 'number') {
            if (Number.isInteger(value) && name.indexOf('float') === -1) {
                // Heuristic: if the uniform name suggests int, use uniform1i
                // Actually we should check the type. For simplicity, always use uniform1f
                // unless it's specifically marked. We'll handle int uniforms explicitly.
            }
            gl.uniform1f(loc, value);
        }
    }

    /**
     * Set an integer uniform explicitly
     */
    setUniformInt(name, value) {
        const gl = this.gl;
        const loc = this.uniforms[name];
        if (loc === undefined || loc === null) return;
        gl.uniform1i(loc, value);
    }

    /**
     * Set a vec2 array uniform (e.g. polygon vertices).
     * @param {string} name - Base uniform name (e.g. 'u_polyVertices')
     * @param {Float32Array|number[]} data - Flat array of [x1,y1, x2,y2, ...]
     */
    setUniform2fv(name, data) {
        const gl = this.gl;
        const loc = this.uniforms[name];
        if (loc === undefined || loc === null) return;
        gl.uniform2fv(loc, data instanceof Float32Array ? data : new Float32Array(data));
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
        if (this.buf) gl.deleteBuffer(this.buf);
        if (this.vao) gl.deleteVertexArray(this.vao);
    }
}

// ─── MultiPassRenderer ───

export class MultiPassRenderer {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {{ name: string, vertSrc: string, fragSrc: string, outputToScreen?: boolean }[]} passConfigs
     */
    constructor(canvas) {
        this.passes = new Map();
        this.passOrder = [];
        this.hasFloatFBO = false;
        const gl = canvas.getContext('webgl2', {
            alpha: true,
            antialias: false,
            premultipliedAlpha: false,
            preserveDrawingBuffer: false,
            powerPreference: 'high-performance',
        });

        if (!gl) {
            console.error('WebGL2 not available');
            this.gl = null;
            return;
        }

        // Required extension for RGBA16F framebuffers
        const ext = gl.getExtension('EXT_color_buffer_float');
        if (!ext) {
            console.warn('EXT_color_buffer_float not available, falling back to RGBA8');
        }

        this.gl = gl;
        this.hasFloatFBO = !!ext;
    }

    addPass(name, vertSrc, fragSrc, outputToScreen = false) {
        if (!this.gl) return;
        const pass = new RenderPass(this.gl, vertSrc, fragSrc, outputToScreen);
        this.passes.set(name, pass);
        this.passOrder.push(name);
    }

    getPass(name) {
        return this.passes.get(name);
    }

    /**
     * @param {number} width
     * @param {number} height
     * @param {Set<string>} [suspended] - passes to shrink to 1x1 instead. A
     *   suspended pass keeps its program but releases its framebuffer memory,
     *   which matters because the blur FBOs are RGBA16F (8 bytes/px) and are
     *   skipped entirely at low quality.
     */
    resize(width, height, suspended) {
        for (const [name, pass] of this.passes) {
            const off = suspended?.has(name);
            pass.resize(off ? 1 : width, off ? 1 : height);
        }
    }

    dispose() {
        for (const pass of this.passes.values()) {
            pass.dispose();
        }
        this.passes.clear();
        this.passOrder = [];
        if (this.gl) {
            this.gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
    }

    get context() {
        return this.gl;
    }
}
