/**
 * The glass of the land pages (land.tsx), brought over from understaffed.tech (2026-12-31) and warmed for Encounter: paper by
 * day, indigo before dawn. Every slab carries a small canvas; one WebGL 2 context cuts them all from the photo behind the page,
 * bending it at the edge and frosting it under the words, only what is on screen and only while something moves. Without
 * WebGL 2, or when less see-through is asked for, the frost in land.css stays.
 */
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D P, Q;      // the scene that is leaving, the one coming up over it
uniform vec4 A, B;           // where each photo lies in the window: x, y, width, height
uniform vec4 U, V;           // what each scene is dimmed with: color, amount
uniform vec2 G, Y;           // how much darker each gets toward the bottom; where the coming scene starts, and how long it takes
uniform vec4 R;              // this slab: x, y, width, height
uniform vec2 O, S;           // the top left of the part being drawn; the stage: top, height
uniform float C, K, D, X, W, H; // corner, pixels per css px, dark, light angle, bezel, drawn height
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
vec3 frost(vec2 p) {
  vec3 c = vec3(0.); float w = 0.;
  for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12., r = sqrt(f) * 24., a = float(i) * 2.39996, g = exp(-1.6 * f); c += g * photo(p + r * vec2(cos(a), sin(a)), 11.); w += g; }
  return c / w;
}
float box(vec2 q, vec2 h) { vec2 d = abs(q) - h + C; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - C; }
void main() {
  vec2 p = O + vec2(gl_FragCoord.x, H - gl_FragCoord.y) / K, h = R.zw * .5, q = p - R.xy - h;
  float ins = -box(q, h), a = clamp(ins * K + .5, 0., 1.);
  if (a <= 0.) { o = vec4(0.); return; }
  // Which way the edge faces. Near a corner it turns with the corner, a little before the cut itself does, so the bend has no seam.
  vec2 e = max(abs(q) - h + max(C, W), 0.); vec2 n = sign(q) * e / max(length(e), .001);
  float t = clamp(1. - ins / W, 0., 1.), m = t <= 0. ? 0. : .5 * (t * t + 1. - sqrt(max(0., 1. - t * t)));
  float s = 1.5 * W, body = smoothstep(.15, .7, ins / W);
  vec3 c = vec3(0.);
  if (body < 1.) c = vec3(photo(p - n * m * s * 1.06, 1.3).r, photo(p - n * m * s, 1.3).g, photo(p - n * m * s * .94, 1.3).b);
  if (body > 0.) c = mix(c, frost(p), body);
  float y = dot(c, vec3(.299, .587, .114));
  c = clamp(mix(vec3(y), c, mix(1.22, 1.25, D)), 0., 1.);
  c = mix(c, sqrt(c), (1. - D) * .9 * (1. - smoothstep(.3, .75, y)));          // white glass gathers light: over dark water it glows with the color under it, not grey
  float up = 1. - clamp((p.y - R.y) / R.w, 0., 1.);                            // a little more sky in the top of it
  c = mix(c, mix(vec3(.996, .972, .938), vec3(.082, .068, .118) + .03 * up, D), mix(mix(.34, .2, D), mix(.74 + .06 * up, .68, D), smoothstep(0., .5, ins / W)));
  float face = dot(n, vec2(sin(X), -cos(X)));
  c *= 1. - .2 * D * exp(-ins / (W * .1)) * (1. - abs(face));
  c += .2 * pow(max(face, 0.), 3.) * exp(-ins / (W * .42));
  c += exp(-pow((ins - .9) / .85, 2.)) * (.2 + .7 * pow(abs(face), 2.5)) * mix(1., .75, D);
  o = vec4(clamp(c, 0., 1.) * a, a);
}`;
const VERT = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;

export type Rect = [number, number, number, number];
/** One photo and its light, as the page shows it this moment. */
export interface Scene { src: string; rect: Rect; veil: [number, number, number, number]; low: number }
export interface View { from: Scene; to: Scene | null; y: number; soft: number; top: number; tall: number; dark: boolean; light: number }

export class Slabs {
  private gl: WebGL2RenderingContext; private sheet = document.createElement("canvas");
  private at: Record<string, WebGLUniformLocation | null> = {};
  private tex = new Map<string, WebGLTexture | null>(); private sizes = new Map<string, number>();
  private lost = false;
  ready = false;

  static make(changed: () => void): Slabs | null {
    if (matchMedia("(prefers-reduced-transparency:reduce), (forced-colors:active)").matches) return null;
    try { return new Slabs(changed); } catch { return null; }
  }
  private constructor(private changed: () => void) {
    const gl = this.sheet.getContext("webgl2", { failIfMajorPerformanceCaveat: true, alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl; this.setUp();
    this.sheet.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; this.ready = false; this.tex.clear(); changed(); });
    this.sheet.addEventListener("webglcontextrestored", () => { try { this.setUp(); } catch { return; } this.lost = false; changed(); });
  }
  private setUp() {
    const { gl } = this, pr = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("slab");
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of "PQABUVGYROSCKDXWH") this.at[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(this.at.P, 0); gl.uniform1i(this.at.Q, 1);
  }
  /** Width over height of a photo that has arrived. */
  ratio(src: string) { return this.sizes.get(src) ?? 0; }
  /** A photo the page already shows: taken once. */
  take(src: string) {
    if (!src || this.tex.has(src) || this.lost) return;
    this.tex.set(src, null);
    // Small, and unpacked away from the page's own thread: at full size this stopped the scroll for half a second. Frost needs no more.
    const size = { resizeWidth: /-(phone|tall)\./.test(src) ? 720 : 1440, resizeQuality: "medium" as const };
    fetch(src).then((r) => r.blob()).then((f) => createImageBitmap(f, size)).then((bit) => {
      if (this.lost) return;
      const { gl } = this, x = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x);
      for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bit); gl.generateMipmap(gl.TEXTURE_2D); this.sizes.set(src, bit.width / bit.height); bit.close();
      this.tex.set(src, x); this.changed();
    }, () => {}); // it didn't come: the frost stays, and the photo isn't asked for again on every frame
  }
  /** Draws the slabs on screen. False when a photo they need isn't here yet: the frost stays until it is. */
  draw(slabs: Iterable<HTMLCanvasElement>, v: View): boolean {
    const to = v.to ?? v.from, p = this.tex.get(v.from.src), q = this.tex.get(to.src);
    if (this.lost || !p || !q) return (this.ready = false);
    const { gl, at } = this, vh = innerHeight, list: [HTMLCanvasElement, DOMRect, number][] = [];
    let w = 1, h = 1;
    for (const c of slabs) {
      const r = c.parentElement!.getBoundingClientRect(); // the canvas itself has no size while the frost stands in
      if (r.bottom < -40 || r.top > vh + 40 || r.width < 2) continue;
      const K = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / (r.width * Math.min(r.height, vh + 80))));
      list.push([c, r, K]); w = Math.max(w, Math.ceil(r.width * K)); h = Math.max(h, Math.ceil(Math.min(r.height, vh + 80) * K) + 2);
    }
    if (!list.length) return (this.ready = true);
    if (this.sheet.width < w || this.sheet.height < h) { this.sheet.width = Math.max(w, this.sheet.width); this.sheet.height = Math.max(h, this.sheet.height); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, q);
    gl.uniform4f(at.A, ...v.from.rect); gl.uniform4f(at.B, ...to.rect); gl.uniform4f(at.U, ...v.from.veil); gl.uniform4f(at.V, ...to.veil);
    gl.uniform2f(at.G, v.from.low, to.low); gl.uniform2f(at.Y, v.to ? v.y : 1e6, v.soft); gl.uniform2f(at.S, v.top, v.tall);
    gl.uniform1f(at.D, v.dark ? 1 : 0); gl.uniform1f(at.X, v.light);
    for (const [c, r, K] of list) {
      const W = Math.round(r.width * K), full = Math.round(r.height * K), top = Math.max(0, Math.floor((-40 - r.top) * K)), H = Math.min(full, Math.ceil((vh + 40 - r.top) * K)) - top;
      if (H < 1) continue;
      if (c.width !== W || c.height !== full) { c.width = W; c.height = full; }
      gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, H);
      gl.uniform4f(at.R, r.left, r.top, r.width, r.height); gl.uniform2f(at.O, r.left, r.top + top / K); gl.uniform1f(at.K, K); gl.uniform1f(at.H, H);
      gl.uniform1f(at.C, Number(c.dataset.r) || 30); gl.uniform1f(at.W, Math.min(Number(c.dataset.w) || 34, r.height * 0.4, r.width * 0.2));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const x = c.getContext("2d")!;
      x.globalCompositeOperation = "copy"; x.drawImage(this.sheet, 0, this.sheet.height - H, W, H, 0, top, W, H);
    }
    return (this.ready = true);
  }
  destroy() { this.lost = true; this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
