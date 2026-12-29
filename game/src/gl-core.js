// A small WebGL 3D core written for this game: perspective camera,
// diffuse-lit primitives, and a procedural ice shader that paints the
// sheet, house rings and lines from world coordinates.
const VERT = `
attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aCol;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vCol; varying vec3 vNorm; varying vec3 vWorld;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  vCol = aCol;
  gl_Position = uMVP * vec4(aPos,1.0);
}`;
const FRAG = `
precision highp float;
varying vec3 vCol; varying vec3 vNorm; varying vec3 vWorld;
uniform float uIce; uniform float uGlow; uniform float uTime;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
vec3 iceColour(vec3 w){
  // sheet: pale pebbled ice, house rings, lines — all in world space
  vec3 col = vec3(0.88, 0.95, 0.99);
  float pebble = hash(floor(w.xz * 14.0));
  col *= 0.96 + pebble * 0.07;
  float scratch = smoothstep(0.48, 0.5, abs(fract(w.z * 3.0 + hash(floor(w.xz*2.0))) - 0.5));
  col *= 0.985 + scratch * 0.015;
  float d = length(vec2(w.x - 14.0, w.z));
  if (d < 2.6) col = vec3(0.06, 0.30, 0.72);            // 12-foot ring
  if (d < 1.73) col = vec3(0.97, 0.98, 1.0);            // 8-foot
  if (d < 0.87) col = vec3(0.80, 0.07, 0.16);           // 4-foot
  if (d < 0.24) col = vec3(0.98, 0.99, 1.0);            // button
  if (abs(d - 2.6) < 0.035 || abs(d - 1.73) < 0.03 ||
      abs(d - 0.87) < 0.03) col *= 0.82;
  if (abs(w.z) < 0.035) col = mix(col, vec3(0.10,0.35,0.75), 0.55); // centre line
  if (abs(w.x - 14.0) < 0.035) col = mix(col, vec3(0.10,0.35,0.75), 0.5); // tee
  if (abs(w.x - 6.2) < 0.09) col = vec3(0.80, 0.07, 0.16);          // hog line
  if (abs(w.x - 17.1) < 0.06) col = vec3(0.10, 0.35, 0.75);         // back line
  if (abs(w.z) > 3.45) col = vec3(0.55, 0.75, 0.92);                // edge
  return col;
}
void main(){
  vec3 base = uIce > 0.5 ? iceColour(vWorld) : vCol;
  vec3 n = normalize(vNorm);
  vec3 lightDir = normalize(vec3(-0.35, 0.85, 0.45));
  float diff = max(dot(n, lightDir), 0.0);
  vec3 col = base * (0.52 + 0.58 * diff);
  col += base * uGlow;
  float fog = smoothstep(46.0, 95.0, length(vWorld.xz));
  col = mix(col, vec3(0.03, 0.08, 0.16), fog * 0.65);
  gl_FragColor = vec4(col, 1.0);
}`;

export function mat4Identity() {
  return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
}
export function mat4Mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
export function mat4Perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return [f / aspect,0,0,0, 0,f,0,0, 0,0,(far + near) * nf,-1,
          0,0,2 * far * near * nf,0];
}
export function mat4LookAt(eye, centre, up) {
  const z = norm3(sub3(eye, centre));
  const x = norm3(cross3(up, z));
  const y = cross3(z, x);
  return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
          -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1];
}
export function mat4Translate(x, y, z) {
  const m = mat4Identity(); m[12] = x; m[13] = y; m[14] = z; return m;
}
export function mat4Scale(x, y, z) {
  const m = mat4Identity(); m[0] = x; m[5] = y; m[10] = z; return m;
}
export function mat4RotY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1];
}
export function mat4RotZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1];
}
export function mat4RotX(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1];
}
function sub3(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function cross3(a, b) {
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}
function dot3(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
function norm3(a) { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }

// --- primitive geometry builders (position, normal, colour) ---
function pushTri(arr, a, b, c, n, col) {
  for (const p of [a, b, c]) arr.push(p[0], p[1], p[2], n[0], n[1], n[2],
                                     col[0], col[1], col[2]);
}
export function boxGeom(col) {
  const v = [], h = 0.5;
  const faces = [
    [[0,0,1],[-h,-h,h],[h,-h,h],[h,h,h],[-h,h,h]],
    [[0,0,-1],[h,-h,-h],[-h,-h,-h],[-h,h,-h],[h,h,-h]],
    [[1,0,0],[h,-h,h],[h,-h,-h],[h,h,-h],[h,h,h]],
    [[-1,0,0],[-h,-h,-h],[-h,-h,h],[-h,h,h],[-h,h,-h]],
    [[0,1,0],[-h,h,h],[h,h,h],[h,h,-h],[-h,h,-h]],
    [[0,-1,0],[-h,-h,-h],[h,-h,-h],[h,-h,h],[-h,-h,h]],
  ];
  for (const [n, a, b, c, d] of faces) {
    pushTri(v, a, b, c, n, col); pushTri(v, a, c, d, n, col);
  }
  return new Float32Array(v);
}
export function cylinderGeom(col, seg = 24) {
  const v = [];
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const p = a => [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5];
    const n = a => [Math.cos(a), 0, Math.sin(a)];
    const b0 = p(a0), b1 = p(a1);
    const t0 = [b0[0], 1, b0[2]], t1 = [b1[0], 1, b1[2]];
    pushTri(v, b0, b1, t1, n(a0), col); pushTri(v, b0, t1, t0, n(a0), col);
    pushTri(v, [0, 1, 0], t0, t1, [0, 1, 0], col);
    pushTri(v, [0, 0, 0], b1, b0, [0, -1, 0], col);
  }
  return new Float32Array(v);
}
export function sphereGeom(col, seg = 14, rings = 9) {
  const v = [];
  const pt = (i, j) => {
    const th = i / seg * Math.PI * 2, ph = j / rings * Math.PI;
    return [Math.sin(ph) * Math.cos(th) * 0.5, Math.cos(ph) * 0.5,
            Math.sin(ph) * Math.sin(th) * 0.5];
  };
  for (let i = 0; i < seg; i++) for (let j = 0; j < rings; j++) {
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
    const n = p => { const l = Math.hypot(...p) || 1; return p.map(x => x / l); };
    pushTri(v, a, b, c, n(a), col); pushTri(v, a, c, d, n(a), col);
  }
  return new Float32Array(v);
}
export function quadGeom(col) {
  const v = [], n = [0, 1, 0];
  pushTri(v, [-0.5,0,-0.5], [0.5,0,-0.5], [0.5,0,0.5], n, col);
  pushTri(v, [-0.5,0,-0.5], [0.5,0,0.5], [-0.5,0,0.5], n, col);
  return new Float32Array(v);
}

export class Renderer {
  constructor(canvas) {
    this.gl = canvas.getContext('webgl', { antialias: true });
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(s));
      }
      return s;
    };
    this.prog = gl.createProgram();
    gl.attachShader(this.prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(this.prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(this.prog);
    gl.useProgram(this.prog);
    this.loc = {};
    for (const n of ['aPos', 'aNorm', 'aCol']) {
      this.loc[n] = gl.getAttribLocation(this.prog, n);
    }
    for (const n of ['uMVP', 'uModel', 'uIce', 'uGlow', 'uTime']) {
      this.loc[n] = gl.getUniformLocation(this.prog, n);
    }
    this.cache = new Map();
    gl.enable(gl.DEPTH_TEST);
  }
  buffer(geom) {
    let b = this.cache.get(geom);
    if (!b) {
      const gl = this.gl;
      b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, geom, gl.STATIC_DRAW);
      this.cache.set(geom, b);
    }
    return b;
  }
  frame(w, h, viewProj, time) {
    const gl = this.gl;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.027, 0.078, 0.16, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.vp = viewProj;
    gl.uniform1f(this.loc.uTime, time);
  }
  draw(geom, model, opts = {}) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer(geom));
    const stride = 9 * 4;
    gl.enableVertexAttribArray(this.loc.aPos);
    gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.loc.aNorm);
    gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(this.loc.aCol);
    gl.vertexAttribPointer(this.loc.aCol, 3, gl.FLOAT, false, stride, 24);
    gl.uniformMatrix4fv(this.loc.uModel, false, model);
    gl.uniformMatrix4fv(this.loc.uMVP, false, mat4Mul(this.vp, model));
    gl.uniform1f(this.loc.uIce, opts.ice ? 1 : 0);
    gl.uniform1f(this.loc.uGlow, opts.glow || 0);
    gl.drawArrays(gl.TRIANGLES, 0, geom.length / 9);
  }
}
export function place(x, y, z, sx, sy, sz, rotY = 0, rotZ = 0, rotX = 0) {
  let m = mat4Translate(x, y, z);
  if (rotY) m = mat4Mul(m, mat4RotY(rotY));
  if (rotZ) m = mat4Mul(m, mat4RotZ(rotZ));
  if (rotX) m = mat4Mul(m, mat4RotX(rotX));
  return mat4Mul(m, mat4Scale(sx, sy, sz));
}
