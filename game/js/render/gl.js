/**
 * The WebGL 2 renderer. The whole frame is two draw calls: the ground, computed in a shader, and every sprite as one
 * instanced batch from a single texture. That is what lets hundreds of demons and effects share the screen.
 */
import { PATH } from './scenery.js';
import { STYLE } from './style.js';

/** Room for everything at every cap at once. */
const MAX_QUADS = 24000;
const FLOATS = 11;

/** Sprites: places, turns and scales one quad per instance. */
const QUAD_VERTEX = `#version 300 es
layout(location=0) in vec4 aPlace;   // centre, half size
layout(location=1) in vec4 aUv;
layout(location=2) in float aTurn;
layout(location=3) in vec4 aColor;   // rgb tint, alpha
layout(location=4) in vec4 aMix;     // glow, flash, tinted, lit
uniform vec4 uCamera;                // centre, 2 / view size
out vec2 vUv; out vec4 vColor; out vec4 vMix;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = (corner * 2.0 - 1.0) * aPlace.zw;
  float c = cos(aTurn), s = sin(aTurn);
  vec2 world = aPlace.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  gl_Position = vec4((world - uCamera.xy) * uCamera.zw * vec2(1.0, -1.0), 0.0, 1.0);
  vUv = mix(aUv.xy, aUv.zw, corner);
  vColor = aColor;
  vMix = aMix;
}`;

/** Sprites: attack sprites arrive as red, green and black, which stand for core, ink and tint (see sprites.js) and are recoloured here. */
const QUAD_FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D uAtlas;
uniform vec3 uHot, uInk, uFlash;
uniform float uDusk;
in vec2 vUv; in vec4 vColor; in vec4 vMix;
out vec4 outColor;
void main() {
  vec4 t = texture(uAtlas, vUv);
  if (t.a < 0.004) discard;
  vec3 c = t.rgb / t.a;
  vec3 tinted = mix(mix(vColor.rgb, uHot, c.r), uInk, c.g);
  c = mix(c, uFlash, vMix.y * (1.0 - vMix.z)) * mix(vColor.rgb, vec3(1), vMix.z); // a flash in colour is a silhouette
  c = mix(c, tinted, vMix.z);
  c *= mix(vec3(1), vec3(0.5, 0.48, 0.56), uDusk * (1.0 - vMix.w));
  float a = t.a * vColor.a;
  outColor = vec4(c * a, a * (1.0 - vMix.x * uDusk)); // glow adds light, but only at night
}`;

/** Ground: one triangle that covers the whole canvas. */
const GROUND_VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

/** Ground: washes, brush strokes, shrine paths and paper fibre, worked out from world coordinates, so it never ends or repeats. */
const GROUND_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uCamera;
uniform vec2 uPixels;
uniform vec3 uC[4];
uniform vec3 uNight;
uniform float uDusk;
const float PATH = ${PATH.toFixed(1)};
out vec4 outColor;
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * 0.6 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1) * 0.1; }
void main() {
  vec2 ndc = gl_FragCoord.xy / uPixels * 2.0 - 1.0;
  vec2 w = uCamera.xy + ndc * vec2(1.0, -1.0) / uCamera.zw;
  vec3 c = uC[0];
  // Pooled washes with a darker rim where the water dried.
  float wash = cloud(w / 330.0 + 3.0);
  c = mix(c, uC[1], smoothstep(0.42, 0.7, wash));
  c = mix(c, uC[2], smoothstep(0.035, 0.0, abs(wash - 0.56)) * noise(w / 34.0) * 0.6);
  // Big dry brush sweeps.
  float sweep = noise(vec2(w.x * 0.004 + w.y * 0.0016, w.y * 0.028 - w.x * 0.004) + 20.0);
  c = mix(c, uC[2], smoothstep(0.72, 0.9, sweep) * noise(vec2(w.x * 0.02, w.y * 0.6)) * 0.5);
  // The shrine path: bare paper between two rough strokes. PATH matches scenery.js.
  float off = abs(mod(w.x + PATH * 0.5, PATH) - PATH * 0.5) + (noise(vec2(w.y * 0.02, floor(w.x / PATH + 0.5))) - 0.5) * 14.0;
  c = mix(uC[3], c, smoothstep(40.0, 52.0, off) * 0.8 + 0.2);
  float stroke = smoothstep(4.5, 1.0, abs(off - 52.0)) * smoothstep(0.32, 0.6, noise(vec2(w.y * 0.016, 3.0)) + noise(w * vec2(0.4, 0.05)) * 0.3);
  c = mix(c, uC[2] * 0.62, stroke * 0.75);
  float slab = smoothstep(2.2, 0.6, abs(mod(w.y + noise(w * 0.03) * 8.0, 58.0) - 29.0)) * step(off, 44.0);
  c = mix(c, uC[2], slab * 0.5 * noise(w * vec2(0.07, 0.3)));
  // Paper fibre.
  c *= 0.965 + 0.05 * noise(w * vec2(0.5, 0.06)) + 0.025 * hash(floor(w * 1.5));
  c = mix(c, uNight + (c - 0.72) * 0.22, uDusk);
  vec2 v = ndc * ndc;
  c *= 1.0 - 0.16 * smoothstep(0.5, 2.0, v.x + v.y);
  outColor = vec4(c, 1.0);
}`;

/** '#rrggbb' as three numbers from 0 to 1. */
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);

/** '#rrggbb' packed for the instance buffer (alpha is filled in per quad). */
export const pack = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16);
};

/** Batches every sprite in the frame into one instanced draw. */
export class Renderer {
  /** Throws when the browser has no WebGL 2. */
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL 2');
    this.canvas = canvas;
    this.gl = gl;
    this.quads = this.program(QUAD_VERTEX, QUAD_FRAGMENT);
    this.ground = this.program(GROUND_VERTEX, GROUND_FRAGMENT);
    this.buffer = new ArrayBuffer(MAX_QUADS * FLOATS * 4);
    this.floats = new Float32Array(this.buffer);
    this.ints = new Uint32Array(this.buffer);
    this.count = 0;
    this.drawn = 0;
    this.emptyLayout = gl.createVertexArray();
    this.layout = gl.createVertexArray();
    gl.bindVertexArray(this.layout);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.buffer.byteLength, gl.DYNAMIC_DRAW);
    const attribute = (index, size, type, normalized, offset) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, type, normalized, FLOATS * 4, offset);
      gl.vertexAttribDivisor(index, 1);
    };
    attribute(0, 4, gl.FLOAT, false, 0);
    attribute(1, 4, gl.FLOAT, false, 16);
    attribute(2, 1, gl.FLOAT, false, 32);
    attribute(3, 4, gl.UNSIGNED_BYTE, true, 36);
    attribute(4, 4, gl.UNSIGNED_BYTE, true, 40);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Compiles a pair of shaders and looks up their uniforms by name. */
  program(vertex, fragment) {
    const { gl } = this;
    const handle = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(handle, shader);
    }
    gl.linkProgram(handle);
    const uniforms = {};
    const n = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS);
    for (let k = 0; k < n; k++) {
      const { name } = gl.getActiveUniform(handle, k);
      uniforms[name.replace('[0]', '')] = gl.getUniformLocation(handle, name);
    }
    return { handle, uniforms };
  }

  /** Uploads the atlas and the style's colours. */
  load(atlas) {
    const { gl } = this;
    if (this.texture) gl.deleteTexture(this.texture);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.useProgram(this.quads.handle);
    gl.uniform3fv(this.quads.uniforms.uHot, rgb(STYLE.hot));
    gl.uniform3fv(this.quads.uniforms.uInk, rgb(STYLE.ink));
    gl.uniform3fv(this.quads.uniforms.uFlash, rgb(STYLE.flash));
    gl.useProgram(this.ground.handle);
    gl.uniform3fv(this.ground.uniforms.uC, STYLE.ground.flatMap(rgb));
    gl.uniform3fv(this.ground.uniforms.uNight, rgb(STYLE.night));
  }

  /**
   * Queues a sprite. sx and sy scale it (negative sx mirrors), `color` comes from pack(),
   * `glow` 0..1 adds light at night, `flash` 0..1 whitens it (then `color` shows as a silhouette),
   * `lit` keeps it bright at night.
   */
  draw(frame, x, y, sx, sy, turn, color, alpha = 1, glow = 0, flash = 0, lit = frame.tinted) {
    if (this.count >= MAX_QUADS) return;
    const { floats, ints } = this;
    const o = this.count++ * FLOATS;
    floats[o] = x;
    floats[o + 1] = y;
    floats[o + 2] = frame.half * sx;
    floats[o + 3] = frame.half * sy;
    floats[o + 4] = frame.u0;
    floats[o + 5] = frame.v0;
    floats[o + 6] = frame.u1;
    floats[o + 7] = frame.v1;
    floats[o + 8] = turn;
    ints[o + 9] = (color | (Math.max(0, Math.min(255, alpha * 255)) << 24)) >>> 0;
    ints[o + 10] = ((glow * STYLE.glow * 255) | ((flash * 255) << 8) | (frame.tinted ? 0xff0000 : 0) | (lit ? 0xff000000 : 0)) >>> 0;
  }

  /** Paints the ground, then everything queued since the last call. `dusk` 0 is paper, 1 is night. */
  flush(camera, dusk = 0) {
    const { gl, canvas } = this;
    const view = [camera.x, camera.y, 2 / camera.width, 2 / camera.height];
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindVertexArray(this.emptyLayout);
    gl.useProgram(this.ground.handle);
    gl.uniform4fv(this.ground.uniforms.uCamera, view);
    gl.uniform1f(this.ground.uniforms.uDusk, dusk);
    gl.uniform2f(this.ground.uniforms.uPixels, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(this.layout);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.floats, 0, this.count * FLOATS);
    gl.useProgram(this.quads.handle);
    gl.uniform4fv(this.quads.uniforms.uCamera, view);
    gl.uniform1f(this.quads.uniforms.uDusk, dusk);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    this.drawn = this.count;
    this.count = 0;
  }
}
