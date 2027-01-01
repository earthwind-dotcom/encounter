/**
 * Liquid glass for the land pages (land.tsx). It joins two things we already had: the slabs of understaffed.tech, cut from the
 * photo behind the page, and the dispatcher's glass (2027-01-01), where any number of shapes run together like drops and part
 * again, bend what lies behind them, carry ripples and catch the pointer's light. A pool is one canvas with its shapes: most are
 * drawn on a shared sheet and copied, the first screen has a context of its own. Draws only when asked. Without WebGL 2, or when
 * less see-through is asked for, the frost in land.css stays.
 */
const MAX = 20;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D P, Q;      // the scene that is leaving, the one coming up over it
uniform vec4 A, B;           // where each photo lies in the window: x, y, width, height
uniform vec4 U, V;           // what each scene is dimmed with: color, amount
uniform vec2 G, Y;           // how much darker each gets toward the bottom; where the coming scene starts, and how long it takes
uniform vec4 L;              // the sun: x, y, strength, how wide its light reaches
uniform vec2 O, S;           // the top left of the part being drawn; the stage: top, height
uniform float K, H, D;       // pixels per css px, drawn height, dark
uniform int N;
uniform vec4 F[${MAX}];      // shapes: middle x, y, half width, half height
uniform vec4 R[${MAX}];      // corner, steadiness (tint under words), signal, clearness
uniform vec4 E;              // an arch: middle of its foot x, y, half width, height
uniform float W, J, Z, I, X; // the arch's half thickness; how far shapes reach for each other; rim; frost; bend
uniform vec3 T, C;           // the glass's own tint, the signal color
uniform vec3 M;              // the pointer: x, y, strength
uniform vec4 w[3];           // ripples: x, y, radius, strength
uniform vec4 z;              // a lens: middle and magnification
out vec4 o;
vec3 one(sampler2D s, vec4 r, vec4 v, float g, vec2 p, float px) {
  vec2 z = vec2(textureSize(s, 0));
  vec3 c = mix(textureLod(s, (p - r.xy) / r.zw, max(0., log2(px * z.y / r.w))).rgb, v.rgb, v.a);
  return mix(c, v.rgb, g * clamp(((p.y - S.x) / S.y - .2) / .55, 0., 1.));
}
vec3 photo(vec2 p, float px) {
  float t = clamp((p.y - Y.x) / Y.y, 0., 1.);
  vec3 c = t < .999 ? one(P, A, U, G.x, p, px) : vec3(0.);
  return t > .001 ? mix(c, one(Q, B, V, G.y, p, px), t) : c;
}
vec3 look(vec2 p, float px) {
  vec3 c = photo(p, px);
  if (L.z > 0.) { // the same light as .ld-glow, so the glass and the sky agree
    float d = length(p - L.xy) / L.w, a = d < .36 ? mix(.62, .27, d / .36) : d < .68 ? mix(.27, .08, (d - .36) / .32) : mix(.08, 0., min(1., (d - .68) / .32));
    c = mix(c, mix(vec3(1., .81, .55), vec3(1., .62, .39), min(1., d * 1.6)), a * L.z);
  }
  return c;
}
vec3 rbox(vec2 p, vec2 b, float r) {
  vec2 s = vec2(p.x < 0. ? -1. : 1., p.y < 0. ? -1. : 1.), v = abs(p) - b + r; float g = max(v.x, v.y); vec2 q = max(v, 0.); float l = max(length(q), 1e-4);
  float k = clamp(.5 + (v.x - v.y) / 36., 0., 1.); // inside, the slope turns gently from side to side, or the light shows a crease
  return g > 0. ? vec3(l - r, s * q / l) : vec3(g - r, s * normalize(vec2(k, 1. - k) + 1e-4));
}
vec3 arch(vec2 p) {
  vec2 q = p - E.xy;
  if (q.y > 0.) { vec2 v = q - vec2(q.x < 0. ? -E.z : E.z, 0.); float l = max(length(v), 1e-4); return vec3(l - W, v / l); }
  vec2 e = E.zw * E.zw; float a = length(q / E.zw), b = max(length(q / e), 1e-6), d = a * (a - 1.) / b; vec2 n = q / e / b;
  return vec3(abs(d) - W, d < 0. ? -n : n);
}
float join(float d, float e) { float h = max(J - abs(d - e), 0.) / J; return min(d, e) - h * h * J * .25; }
float shape(vec2 p) {
  float d = W > 0. ? arch(p).x : 1e5;
  for (int i = 0; i < N; i++) d = join(d, rbox(p - F[i].xy, F[i].zw, R[i].x).x);
  return d;
}
vec2 ripple(vec2 p, out float crest) {
  vec2 v = vec2(0.); crest = 0.;
  for (int i = 0; i < 3; i++) if (w[i].w > .01) { vec2 q = p - w[i].xy; float l = max(length(q), .01), x = (l - w[i].z) / 26., e = exp(-x * x); v += q / l * e * x * w[i].w; crest += e * w[i].w * .016; }
  return v;
}
void main() {
  vec2 p = O + vec2(gl_FragCoord.x, H - gl_FragCoord.y) / K;
  float d = 1e5, rim = Z; vec2 n = vec2(0., -1.); vec4 m = vec4(0.);
  if (W > 0.) { vec3 e = arch(p); d = e.x; n = e.yz; m = vec4(W, .12, 0., 1.); rim = min(Z, W); }
  for (int i = 0; i < N; i++) {
    vec3 e = rbox(p - F[i].xy, F[i].zw, R[i].x);
    float h = max(J - abs(d - e.x), 0.) / J, k = e.x < d ? 1. - h * .5 : h * .5;
    d = min(d, e.x) - h * h * J * .25; n = mix(n, e.yz, k); m = mix(m, R[i], k); rim = mix(rim, min(Z, min(F[i].z, F[i].w)), k); // a thin neck bends no wider than it is
  }
  float cov = clamp(.5 - d * K, 0., 1.), ins = -d;
  float drop = shape(p - vec2(0., 12.)), sh = (1. - smoothstep(-22., 26., drop)) * mix(.2, .46, D) + (1. - smoothstep(-2., 7., drop + 9.)) * mix(.08, .2, D);
  vec4 b = vec4(mix(vec3(.2, .13, .16), vec3(.01, 0., .03), D) * sh, sh);
  if (cov <= 0.) { o = b * (1. - smoothstep(20., 30., drop)); return; }
  float t = clamp(1. - ins / rim, 0., 1.), u = t <= 0. ? 0. : .5 * (t * t + 1. - sqrt(max(0., 1. - t * t))), crest;
  vec2 rp = ripple(p, crest), c0 = (z.z > 1. ? z.xy + (p - z.xy) / z.z : p) + rp;
  float s = rim * X, body = smoothstep(.2, .9, ins / rim), fog = body * (1. - m.w);
  vec3 c = vec3(look(c0 - n * u * s * 1.06, 1.3).r, look(c0 - n * u * s, 1.3).g, look(c0 - n * u * s * .94, 1.3).b);
  if (fog > .01) {
    vec3 f = vec3(0.); float q = 0.;
    for (int i = 0; i < 12; i++) { float a = (float(i) + .5) / 12., r = sqrt(a) * I * 2., v = float(i) * 2.39996, g = exp(-1.6 * a); f += g * look(c0 + r * vec2(cos(v), sin(v)), I); q += g; }
    c = mix(c, f / q, fog);
  }
  float y = dot(c, vec3(.299, .587, .114));
  c = clamp(mix(vec3(y), c, z.z > 1. ? 1.1 : 1.36), 0., 1.);
  c = mix(c, sqrt(c), (1. - D) * .8 * (1. - smoothstep(.3, .75, y)) * (1. - m.w * .6)); // white glass gathers light: over dark ground it glows with the color under it, not grey
  c = mix(c, T, mix(m.y * .35, m.y, smoothstep(0., .6, ins / rim)));
  c = mix(c, C, m.z * mix(.72, 1., smoothstep(0., 1.2, ins / rim)));
  vec2 sky = vec2(-.45, -.893), q = M.xy - p; float far = length(q); vec2 dir = q / max(far, 1.);
  float face = dot(n, sky), hit = dot(n, dir), near = exp(-far / 190.) * M.z;
  c *= 1. - mix(.1, .2, D) * exp(-ins / 2.6) * (1. - abs(face));
  c += mix(.1, .09, D) * pow(max(face, 0.), 3.) * exp(-ins / (rim * .5));
  float line = exp(-pow((ins - .9) / .8, 2.));
  c += line * (mix(.24, .14, D) + mix(.75, .5, D) * pow(abs(face), 2.5));
  c += near * (line * 1.1 * pow(max(hit, 0.), 2.) + .5 * exp(-ins / 5.) * pow(max(hit, 0.), 3.) + .22 * pow(max(-hit, 0.), 3.) * exp(-ins / (rim * .8)));
  c += M.z * mix(.05, .09, D) * exp(-far * far / 9000.);
  c += crest * mix(.4, 1., D);
  o = vec4(clamp(c, 0., 1.), 1.) * cov + b * (1. - cov);
}`;
const VERT = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
const NAMES = ["P", "Q", "A", "B", "U", "V", "G", "Y", "L", "O", "S", "K", "H", "D", "N", "F", "R", "E", "W", "J", "Z", "I", "X", "T", "C", "M", "w", "z"];

export type Rect = [number, number, number, number];
type RGB = [number, number, number];
/** One photo and its light, as the page shows it this moment. */
export interface Scene { src: string; rect: Rect; veil: [number, number, number, number]; low: number }
export interface View {
  from: Scene; to: Scene | null; y: number; soft: number; top: number; tall: number; dark: boolean;
  /** x, y, strength */
  pointer: RGB; sun: Rect | null; ripples: Rect[];
}
/** x and y are the middle, in the window. Steady: how much tint lies under the words. Clear: no frost. */
export interface Shape { x: number; y: number; w: number; h: number; r: number; steady?: number; signal?: number; clear?: number }
/** Shapes that can run together. An arch is its foot's middle, half width, height and half thickness. */
export interface Group { shapes: Shape[]; join?: number; rim?: number; frost?: number; bend?: number; tint?: RGB; signal?: RGB; lens?: RGB; arch?: [number, number, number, number, number] }
export interface Pool { canvas: HTMLCanvasElement; box: DOMRect; groups: Group[] }

export const TINT = { light: [0.996, 0.976, 0.949] as RGB, dark: [0.115, 0.098, 0.185] as RGB };
export const SUN = { light: [1, 0.79, 0.47] as RGB, dark: [0.98, 0.7, 0.46] as RGB };

export class Liquid {
  private gl: WebGL2RenderingContext; private at: Record<string, WebGLUniformLocation | null> = {};
  private tex = new Map<string, WebGLTexture | null>(); private lost = false;
  private box = new Float32Array(MAX * 4); private par = new Float32Array(MAX * 4); private waves = new Float32Array(12);

  /** With a canvas of the page it draws straight into it; without one it draws on a sheet and copies. */
  static make(changed: () => void, own?: HTMLCanvasElement): Liquid | null {
    if (matchMedia("(prefers-reduced-transparency:reduce), (forced-colors:active)").matches) return null;
    try { return new Liquid(changed, own ?? document.createElement("canvas"), !!own); } catch { return null; }
  }
  private constructor(private changed: () => void, private sheet: HTMLCanvasElement, private direct: boolean) {
    const gl = sheet.getContext("webgl2", { failIfMajorPerformanceCaveat: true, alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl; this.setUp();
    sheet.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; this.tex.clear(); changed(); });
    sheet.addEventListener("webglcontextrestored", () => { try { this.setUp(); } catch { return; } this.lost = false; changed(); });
  }
  private setUp() {
    const { gl } = this, pr = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("liquid");
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of NAMES) this.at[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(this.at.P, 0); gl.uniform1i(this.at.Q, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /** A photo the page already shows: taken once. */
  take(src: string) {
    if (!src || this.tex.has(src) || this.lost) return;
    this.tex.set(src, null);
    // Small, and unpacked away from the page's own thread: at full size this stopped the scroll for half a second. Glass needs no more.
    const size = { resizeWidth: /-(phone|tall)\./.test(src) ? 720 : 1440, resizeQuality: "medium" as const };
    fetch(src).then((r) => r.blob()).then((f) => createImageBitmap(f, size)).then((bit) => {
      if (this.lost) return;
      const { gl } = this, x = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x);
      for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bit); gl.generateMipmap(gl.TEXTURE_2D); bit.close();
      this.tex.set(src, x); this.changed();
    }, () => {}); // it didn't come: the frost stays, and the photo isn't asked for again on every frame
  }
  /** Draws the pools on screen. False when a photo they need isn't here yet: the frost stays until it is. */
  draw(pools: Pool[], v: View): boolean {
    const to = v.to ?? v.from, p = this.tex.get(v.from.src), q = this.tex.get(to.src);
    if (this.lost || !p || !q) return false;
    const { gl, at, sheet } = this, vh = innerHeight, tone = v.dark ? "dark" : "light";
    const list = pools.filter(({ box: r }) => r.bottom > 0 && r.top < vh && r.width > 2).map((pool) => {
      const r = pool.box, y0 = this.direct ? r.top : Math.max(r.top, -30), y1 = this.direct ? r.bottom : Math.min(r.bottom, vh + 30);
      const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt((this.direct ? 6e6 : 2.6e6) / (r.width * Math.max(1, y1 - y0))));
      return { pool, r, k, top: Math.floor((y0 - r.top) * k), w: Math.round(r.width * k), h: Math.ceil((y1 - y0) * k) };
    });
    if (!list.length) return true;
    const sw = Math.max(...list.map((l) => l.w)), shh = Math.max(...list.map((l) => l.h));
    if (this.direct ? sheet.width !== sw || sheet.height !== shh : sheet.width < sw || sheet.height < shh) { sheet.width = this.direct ? sw : Math.max(sw, sheet.width); sheet.height = this.direct ? shh : Math.max(shh, sheet.height); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, q);
    gl.uniform4f(at.A, ...v.from.rect); gl.uniform4f(at.B, ...to.rect); gl.uniform4f(at.U, ...v.from.veil); gl.uniform4f(at.V, ...to.veil);
    gl.uniform2f(at.G, v.from.low, to.low); gl.uniform2f(at.Y, v.to ? v.y : 1e6, v.soft); gl.uniform2f(at.S, v.top, v.tall);
    gl.uniform4f(at.L, ...(v.sun ?? [0, 0, 0, 1])); gl.uniform1f(at.D, v.dark ? 1 : 0); gl.uniform3f(at.M, ...v.pointer);
    this.waves.fill(0); v.ripples.slice(-3).forEach((r, i) => this.waves.set(r, i * 4)); gl.uniform4fv(at.w, this.waves);
    for (const { pool, r, k, top, w, h } of list) {
      const ox = r.left, oy = r.top + top / k;
      gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at.O, ox, oy); gl.uniform1f(at.K, k); gl.uniform1f(at.H, h);
      for (const g of pool.groups) {
        const s = g.shapes.filter((q) => q.w > 0.5 && q.h > 0.5).slice(0, MAX);
        if (!s.length && !g.arch) continue;
        let x0 = 1e5, y0 = 1e5, x1 = -1e5, y1 = -1e5;
        if (g.arch) { const [cx, cy, rx, ry, t] = g.arch; x0 = cx - rx - t; x1 = cx + rx + t; y0 = cy - ry - t; y1 = cy + t; }
        s.forEach((q, i) => {
          const a = q.w / 2, b = q.h / 2;
          this.box.set([q.x, q.y, a, b], i * 4); this.par.set([Math.min(q.r, a, b), q.steady ?? 0.7, q.signal ?? 0, q.clear ?? 0], i * 4);
          x0 = Math.min(x0, q.x - a); x1 = Math.max(x1, q.x + a); y0 = Math.min(y0, q.y - b); y1 = Math.max(y1, q.y + b);
        });
        const X0 = Math.max(0, Math.floor((x0 - 32 - ox) * k)), X1 = Math.min(w, Math.ceil((x1 + 32 - ox) * k)), Y0 = Math.max(0, Math.floor((y0 - 20 - oy) * k)), Y1 = Math.min(h, Math.ceil((y1 + 44 - oy) * k));
        if (X1 <= X0 || Y1 <= Y0) continue;
        gl.scissor(X0, h - Y1, X1 - X0, Y1 - Y0);
        gl.uniform1i(at.N, s.length); gl.uniform4fv(at.F, this.box); gl.uniform4fv(at.R, this.par);
        gl.uniform4f(at.E, ...((g.arch?.slice(0, 4) ?? [0, 0, 1, 1]) as Rect)); gl.uniform1f(at.W, g.arch?.[4] ?? 0);
        gl.uniform1f(at.J, g.join ?? 16); gl.uniform1f(at.Z, g.rim ?? 24); gl.uniform1f(at.I, g.frost ?? 9); gl.uniform1f(at.X, g.bend ?? 1.45);
        gl.uniform3f(at.T, ...(g.tint ?? TINT[tone])); gl.uniform3f(at.C, ...(g.signal ?? SUN[tone])); gl.uniform4f(at.z, ...(g.lens ?? ([0, 0, 1] as RGB)), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (this.direct) continue;
      const c = pool.canvas, full = Math.round(r.height * k);
      if (c.width !== w || c.height !== full) { c.width = w; c.height = full; }
      const x = c.getContext("2d")!; x.globalCompositeOperation = "copy"; x.drawImage(sheet, 0, sheet.height - h, w, h, 0, top, w, h);
    }
    return true;
  }
  /** A canvas of the page keeps its context: it goes with the canvas, and a remount draws on it again. */
  destroy() { this.lost = true; if (!this.direct) this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}

/** A number on a spring. */
export class Spring {
  to: number; v = 0;
  constructor(public x: number, public k = 260, public c = 22) { this.to = x; }
  step(h: number) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; const moving = Math.abs(this.to - this.x) > 0.004 || Math.abs(this.v) > 0.04; if (!moving) { this.x = this.to; this.v = 0; } return moving; }
  snap(x = this.to) { this.x = this.to = x; this.v = 0; }
}
