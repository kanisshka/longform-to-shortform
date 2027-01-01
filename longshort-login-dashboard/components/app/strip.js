// The landing page reel, without the short: one strip of footage falling through a single loop. Plain WebGL2, no library.
const VS_STRIP = `#version 300 es
in vec3 p; in vec3 n; in vec2 uv; uniform mat4 M; uniform float T;
out vec3 vn, vp; out vec2 vu;
void main(){ vec3 q = p; q.y += sin(uv.x * 1.1 - T * .55) * .05; q.z += cos(uv.x * .8 + T * .4) * .05; vn = n; vp = q; vu = uv; gl_Position = M * vec4(q, 1.); }`;
const FS_STRIP = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec3 vn, vp; in vec2 vu; uniform sampler2DArray A; uniform float F; uniform vec3 E, C; out vec4 o;
float box(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
void main(){
  vec3 N = normalize(vn), V = normalize(E - vp), L = normalize(vec3(-.45, .75, .9));
  bool face = dot(N, V) > 0.; if (!face) N = -N;
  float spec = pow(max(dot(reflect(-L, N), V), 0.), 22.), dif = max(dot(N, L), 0.);
  vec3 c;
  if (face) {
    float q = vu.x - F, id = floor(q), f = q - id, w = fwidth(vu.x) * 1.2 + .001;
    float shot = floor(id / 3.), sub = id - shot * 3.;
    float lay = mod(shot * 5., 12.), pick = step(.5, 1. - abs(sub - 1.));
    vec2 g = vec2(1. - f, 1. - vu.y);
    vec2 z = (g - .5) * (.94 - sub * .05) + .5 + vec2(.012 * (sub - 1.), 0.);
    vec3 t = texture(A, vec3(z, lay)).rgb;
    float grey = dot(t, vec3(.3, .59, .11));
    vec3 mono = vec3(pow(grey, 1.15)) * vec3(.60, .605, .63);
    t = mix(mono, t * 1.04, pick);
    float d = box((g - .5) * vec2(1.7778, 1.), vec2(.8889 - .018, .5 - .045), .035);
    float m = 1. - smoothstep(-w, w, d);
    c = mix(vec3(.052, .052, .058), t, m);
    c *= .34 + .82 * dif; c += spec * .16;
  } else {
    c = C * (.30 + .72 * dif) + spec * .22;
    c *= mix(.86, 1., smoothstep(0., .06, vu.y) * smoothstep(1., .94, vu.y));
  }
  o = vec4(c, 1.);
}`;
function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export class Strip {
  // o: { atlas, tint: [r,g,b], still }
  constructor(cv, o) {
    this.cv = cv;
    this.o = o;
    this.flow = 0.4;
    this.vel = 0;
    this.t = 0;
    this.look = [0, 0];
    this.want = [0, 0];
    this.tint = o.tint;
    this.col = o.tint.slice();
    this.on = true;
    this.playing = !o.still;
    this.last = 0;
    const gl = (this.gl = cv.getContext('webgl2', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    }));
    if (!gl) throw new Error('no webgl2');
    const prog = (v, f) => {
      const p = gl.createProgram();
      [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ].forEach(([k, s]) => {
        const h = gl.createShader(k);
        gl.shaderSource(h, s);
        gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
        gl.attachShader(p, h);
      });
      gl.linkProgram(p);
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name;
        u[n] = gl.getUniformLocation(p, n);
      }
      return { p, u };
    };
    this.strip = prog(VS_STRIP, FS_STRIP);
    this.build();
  }
  path(k) {
    // control points: in from the top right, once round the back, out at the bottom left
    const P = [
      [7.5, 7.4, -3.4],
      [6, 5.5, -2],
      [4.3, 4.1, -0.4],
      [2.3, 2.9, 1.1],
      [0, 2.05, 1.95],
      [-2.05, 1.3, 1.2],
      [-2.65, 0.55, -0.4],
      [-1.25, 0.0, -1.8],
      [1.0, -0.42, -1.75],
      [2.6, -1.05, -0.2],
      [2.05, -1.85, 1.45],
      [-0.1, -2.8, 2.1],
      [-2.3, -4.0, 1.4],
      [-4.2, -5.6, -0.1],
      [-6, -7.4, -1.8],
    ];
    const n = P.length - 3,
      x = Math.min(k * n, n - 1e-4),
      i = Math.floor(x),
      t = x - i,
      [a, b, c, d] = [P[i], P[i + 1], P[i + 2], P[i + 3]];
    return [0, 1, 2].map(
      (j) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
    );
  }
  build() {
    const gl = this.gl,
      N = 460,
      J = 4,
      W = 1.5,
      v = [],
      idx = [];
    let s = 0,
      prev = this.path(0);
    for (let i = 0; i <= N; i++) {
      const p = this.path(i / N),
        a = this.path(Math.max(0, i / N - 0.002)),
        b = this.path(Math.min(1, i / N + 0.002));
      s += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
      prev = p;
      const T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
        roll = 0.22 * Math.sin((i / N) * 9),
        up = norm([Math.sin(roll) * 0.5, 1, Math.sin(roll) * 0.55]);
      const nn = norm(cross(up, T)),
        w = norm(cross(T, nn));
      for (let j = 0; j <= J; j++) {
        const h = (j / J - 0.5) * W;
        v.push(p[0] + w[0] * h, p[1] + w[1] * h, p[2] + w[2] * h, nn[0], nn[1], nn[2], s / (W * 1.7778), j / J);
      }
      if (i < N)
        for (let j = 0; j < J; j++) {
          const q = i * (J + 1) + j,
            r = q + J + 1;
          idx.push(q, r, q + 1, q + 1, r, r + 1);
        }
    }
    this.n = idx.length;
    this.va = gl.createVertexArray();
    gl.bindVertexArray(this.va);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    [
      ['p', 3, 0],
      ['n', 3, 12],
      ['uv', 2, 24],
    ].forEach(([a, c, off]) => {
      const l = gl.getAttribLocation(this.strip.p, a);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, c, gl.FLOAT, false, 32, off);
    });
  }
  async load() {
    const gl = this.gl,
      get = (u) =>
        new Promise((ok, no) => {
          const m = new Image();
          m.onload = () => ok(m);
          m.onerror = no;
          m.src = u;
        });
    const atlas = await get(this.o.atlas);
    if (this.dead) return;
    const an = gl.getExtension('EXT_texture_filter_anisotropic'),
      soft = (k) => {
        gl.generateMipmap(k);
        gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(k, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(k, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (an) gl.texParameterf(k, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      };
    const c = document.createElement('canvas'),
      x = c.getContext('2d', { willReadFrequently: true });
    c.width = 512;
    c.height = 288;
    this.arr = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 288, 12);
    for (let i = 0; i < 12; i++) {
      x.drawImage(atlas, (i % 4) * 512, Math.floor(i / 4) * 288, 512, 288, 0, 0, 512, 288);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 288, 1, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    soft(gl.TEXTURE_2D_ARRAY);
    this.ready = true;
  }
  step(dt) {
    const k = 1 - Math.exp(-dt * 5);
    this.t += dt;
    this.vel *= Math.exp(-dt * 2.4);
    this.flow += dt * (0.11 + this.vel);
    this.look[0] += (this.want[0] - this.look[0]) * k;
    this.look[1] += (this.want[1] - this.look[1]) * k;
    for (let j = 0; j < 3; j++) this.col[j] += (this.tint[j] - this.col[j]) * (1 - Math.exp(-dt * 4));
  }
  draw() {
    if (!this.ready || this.dead) return;
    const gl = this.gl,
      cv = this.cv,
      r = Math.min(window.devicePixelRatio || 1, 1.75),
      W = cv.clientWidth,
      H = cv.clientHeight;
    if (!W || !H) return;
    const pw = Math.round(W * r),
      ph = Math.round(H * r);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    const as = W / H,
      tall = as > 1.1 ? 4.6 : Math.max(6.1, 5.9 / as),
      f = 1 / Math.tan((16 * Math.PI) / 180),
      D = (tall / 2) * f,
      sx = 0,
      sy = 0,
      near = 1,
      far = 40;
    const PM = new Float32Array([
      f / as,
      0,
      0,
      0,
      0,
      f,
      0,
      0,
      -sx,
      -sy,
      (far + near) / (near - far),
      -1,
      0,
      0,
      (2 * far * near) / (near - far),
      0,
    ]);
    const spin = (ax, ay) => {
      const a = Math.cos(ay),
        b = Math.sin(ay),
        c = Math.cos(ax),
        d = Math.sin(ax);
      return new Float32Array([a, b * d, -b * c, 0, 0, c, d, 0, b, -a * d, a * c, 0, 0, 0, -D, 1]);
    };
    const ay = -0.1 + this.look[0] * 0.16,
      ax = 0.05 + this.look[1] * 0.09,
      V = spin(ax, ay),
      M = mul(PM, V);
    const cam = [-Math.sin(ay) * Math.cos(ax) * D, Math.sin(ax) * D, Math.cos(ay) * Math.cos(ax) * D];
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const u = this.strip.u;
    gl.useProgram(this.strip.p);
    gl.uniformMatrix4fv(u.M, false, M);
    gl.uniform1f(u.T, this.t);
    gl.uniform1f(u.F, this.flow);
    gl.uniform3fv(u.E, cam);
    gl.uniform3fv(u.C, this.col);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr);
    gl.uniform1i(u.A, 0);
    gl.bindVertexArray(this.va);
    gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0);
  }
  loop(now) {
    this.raf = 0;
    if (this.dead) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (this.playing && this.on) {
      this.step(dt);
      this.draw();
      this.go();
    } else this.last = 0;
  }
  go() {
    if (!this.raf && !this.dead) this.raf = requestAnimationFrame((n) => this.loop(n));
  }
  stop() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
  }
}
