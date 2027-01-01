// The hero reel: one long strip of footage coils around a finished 9:16 short. Plain WebGL2, no library.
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
  float back = 1. - .55 * smoothstep(1.7, .7, abs(vp.x)) * smoothstep(.2, -1., vp.z) * smoothstep(2.3, 1.5, abs(vp.y));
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
  o = vec4(c * back, 1.);
}`;
const VS_CARD = `#version 300 es
in vec2 q; uniform mat4 M; uniform vec2 S; out vec2 u; void main(){ u = vec2(q.x, -q.y) * .5 + .5; gl_Position = M * vec4(q * S * .5, 0., 1.); }`;
const FS_CARD = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D A, B, K; uniform vec2 S; uniform float P, Z, Q; uniform vec4 H; out vec4 o;
void main(){
  vec2 p = (u - .5) * S, d = abs(p) - S * .5 + .17; float r = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .17, w = fwidth(r);
  float y = u.y + P; bool nx = y >= 1.; vec2 v = vec2(u.x, nx ? y - 1. : y);
  float z = nx ? 1. : Z; vec2 k = (v - vec2(.5, .42)) * z + vec2(.5, .42);
  vec3 c = nx ? texture(B, k).rgb : texture(A, k).rgb;
  c *= 1. - .22 * smoothstep(.45, .9, u.y);
  float a1 = p.y * -1. - (H.x + H.y * p.x), a2 = p.y * -1. - (H.z + H.w * p.x);
  c *= 1. - .5 * smoothstep(-1.05, -.45, a1) * step(0., -p.y);
  c *= 1. - .45 * smoothstep(.95, .4, a2) * step(0., p.y);
  vec4 t = texture(K, u); c = mix(c, t.rgb / max(t.a, .001), t.a * Q);
  float a = 1. - smoothstep(-w, w, r); o = vec4(c * a, a);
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

export class Reel {
  // o: { atlas, clips: [{ src, color: [r,g,b], words, style }], onClip, still }
  constructor(cv, o) {
    this.cv = cv;
    this.o = o;
    this.i = 0;
    this.flow = 0;
    this.vel = 0;
    this.t = 0;
    this.clip = 0;
    this.p = 0;
    this.look = [0, 0];
    this.want = [0, 0];
    this.col = o.clips[0].color.slice();
    this.lastWord = -1;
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
    this.card = prog(VS_CARD, FS_CARD);
    this.build();
    this.cap = document.createElement('canvas');
    this.cap.width = 540;
    this.cap.height = 960;
    this.cx = this.cap.getContext('2d');
  }
  path(k) {
    // control points, relative to the short: in from the right, once round the back, out to the left
    const P = [
      [13, 4.6, -4],
      [9, 3.5, -1.6],
      [5.6, 2.7, 0.5],
      [2.9, 2.18, 1.75],
      [0, 1.78, 2.05],
      [-2.05, 1.1, 1.25],
      [-2.6, 0.5, -0.3],
      [-1.3, 0.1, -1.75],
      [0.9, -0.1, -1.85],
      [2.5, -0.55, -0.5],
      [2.35, -1.15, 1.1],
      [0.5, -1.72, 2.05],
      [-2.6, -2.0, 1.85],
      [-6, -2.08, 0.8],
      [-10, -1.8, -0.9],
      [-15, -1.0, -3.4],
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
      W = 1.12,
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
    this.vb = gl.createVertexArray();
    gl.bindVertexArray(this.vb);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(this.card.p, 'q');
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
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
    const [atlas, ...shots] = await Promise.all([this.o.atlas, ...this.o.clips.map((c) => c.src)].map(get));
    try {
      await Promise.all(this.o.clips.map((c) => document.fonts.load(c.style.font.replace('SZ', '60'), 'Aa')));
    } catch (e) {}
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
    this.tex = shots.map((m) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m);
      soft(gl.TEXTURE_2D);
      return t;
    });
    this.kt = gl.createTexture();
    this.ready = true;
  }
  caption() {
    const c = this.o.clips[this.i],
      st = c.style,
      w = c.words.split(' '),
      n = this.playing ? Math.min(w.length - 1, Math.floor((this.clip - 0.35) / 0.34)) : 1,
      age = (this.clip - 0.35) / 0.34 - n;
    const key = this.i * 100 + n;
    if (key === this.lastWord && age > 0.5) return;
    this.lastWord = key;
    const x = this.cx,
      gl = this.gl,
      sz = st.size;
    x.clearRect(0, 0, 540, 960);
    x.font = st.font.replace('SZ', sz);
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    x.lineJoin = 'round';
    const tx = w.map((t) => (st.upper ? t.toUpperCase() : t)),
      sp = sz * 0.27,
      lines = [[]];
    let cur = 0;
    tx.forEach((t, j) => {
      const m = x.measureText(t).width;
      if (cur + m > 440 && lines[lines.length - 1].length) {
        lines.push([]);
        cur = 0;
      }
      lines[lines.length - 1].push({ t, m, j });
      cur += m + sp;
    });
    lines.forEach((ln, r) => {
      let px = 270 - (ln.reduce((a, b) => a + b.m, 0) + sp * (ln.length - 1)) / 2;
      const py = 620 + r * sz * 1.12;
      ln.forEach((k) => {
        const on = k.j === n,
          e = on ? 1 + st.pop * (1 - Math.pow(1 - Math.min(1, Math.max(0, age * 3)), 3)) : 1;
        x.save();
        x.translate(px + k.m / 2, py - sz * 0.35);
        x.scale(e, e);
        if (on) x.rotate(st.tilt || 0);
        x.translate(-k.m / 2, sz * 0.35);
        if (on && st.box) {
          x.fillStyle = st.box;
          x.beginPath();
          x.roundRect(-sz * 0.16, -sz * 0.86, k.m + sz * 0.32, sz * 1.12, sz * 0.16);
          x.fill();
        } else {
          x.shadowColor = 'rgba(0,0,0,.55)';
          x.shadowBlur = 14;
          x.shadowOffsetY = 3;
        }
        if (st.line && !(on && st.box)) {
          x.strokeStyle = '#000';
          x.lineWidth = st.line;
          x.strokeText(k.t, 0, 0);
        }
        x.fillStyle = on || (st.fill && k.j < n) ? st.hot : '#fff';
        x.fillText(k.t, 0, 0);
        x.restore();
        px += k.m + sp;
      });
    });
    gl.bindTexture(gl.TEXTURE_2D, this.kt);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.cap);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  next() {
    if (this.p > 0) return;
    if (this.playing) {
      this.p = 0.0001;
    } else {
      this.i = (this.i + 1) % this.o.clips.length;
      this.lastWord = -1;
      this.col = this.o.clips[this.i].color.slice();
      this.o.onClip && this.o.onClip(this.i);
      this.draw();
    }
  }
  step(dt) {
    const o = this.o,
      k = 1 - Math.exp(-dt * 5);
    this.t += dt;
    this.vel *= Math.exp(-dt * 2.4);
    this.flow += dt * (0.16 + this.vel);
    this.look[0] += (this.want[0] - this.look[0]) * k;
    this.look[1] += (this.want[1] - this.look[1]) * k;
    this.clip += dt;
    if (this.clip > 4 && !this.p) this.p = 0.0001;
    if (this.p) {
      this.pt = (this.pt || 0) + dt / 0.62;
      const e = Math.min(1, this.pt);
      this.p = Math.max(0.0001, e < 0.5 ? 8 * e ** 4 : 1 - Math.pow(-2 * e + 2, 4) / 2);
      if (this.pt >= 1) {
        this.i = (this.i + 1) % o.clips.length;
        this.p = 0;
        this.pt = 0;
        this.clip = 0;
        this.lastWord = -1;
        o.onClip && o.onClip(this.i);
      }
    }
    const to = o.clips[this.p > 0.3 ? (this.i + 1) % o.clips.length : this.i].color;
    for (let j = 0; j < 3; j++) this.col[j] += (to[j] - this.col[j]) * (1 - Math.exp(-dt * 4));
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
    this.caption();
    const small = W < 900,
      as = W / H,
      tall = small ? Math.max(5.5, 4.5 / as) : Math.max(5.95, 10.9 / as),
      f = 1 / Math.tan((16 * Math.PI) / 180),
      D = (tall / 2) * f,
      sx = small ? 0 : 0.445,
      sy = small ? 0.0 : 0.045,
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
    let u = this.strip.u;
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
    u = this.card.u;
    gl.useProgram(this.card.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(u.M, false, M);
    gl.uniform2f(u.S, 2.24, 3.98);
    gl.uniform1f(u.P, this.p);
    gl.uniform1f(u.Z, 1 - Math.min(this.clip, 6) * 0.018);
    gl.uniform1f(u.Q, this.p ? Math.max(0, 1 - this.p * 6) : 1);
    gl.uniform4f(u.H, 1.42, 0.14, -1.42, 0.13);
    [this.tex[this.i], this.tex[(this.i + 1) % this.tex.length], this.kt].forEach((t, j) => {
      gl.activeTexture(gl.TEXTURE1 + j);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.uniform1i(u.A, 1);
    gl.uniform1i(u.B, 2);
    gl.uniform1i(u.K, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vb);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE3 - 0);
    gl.activeTexture(gl.TEXTURE0);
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
