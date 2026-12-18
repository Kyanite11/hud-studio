// HUD Studio: dialect surface post-processing (WebGL2).
//
// The canvas is rendered by modules into a 2D source canvas. This pass turns
// that flat image into a screen that has been photographed: phosphor
// persistence, thresholded bloom, halation, chromatic aberration, RGB mask,
// scanlines, curvature, vignette, black lift, uneven brightness, grain and
// flicker. Every value comes from the dialect's `surface` block.
//
// Follows GRAPHICS-PERFORMANCE-STANDARDS.md:
//  - FXC-safe shaders: the only loop has a uniform bound (+ uZero_).
//  - KHR_parallel_shader_compile: programs are polled, never waited on.
//  - One context, alive only while the page is visible; destroy() loses it.
//  - Context loss: if not restored within 1 s, swap in a fresh canvas.

const VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
`;

// Phosphor persistence: the screen keeps a decaying memory of bright pixels.
const PERSIST = HEAD + `
uniform sampler2D uSrc;
uniform sampler2D uPrev;
uniform float uDecay;
void main() {
  // premultiplied: alpha persists with the light (transparent export)
  vec4 s = texture(uSrc, vUv);
  vec4 p = texture(uPrev, vUv) * uDecay;
  o = max(s, p);
}`;

// Bright pass with a soft knee, downsampled 2x with a 4-tap box.
const BRIGHT = HEAD + `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThresh;
uniform float uKnee;
uniform float uLumaPow; // 0 = threshold mode, >0 = luminance-weighted (halation feed)
uniform sampler2D uMask; // per-screen amounts: r tube, g noise, b glow (0.5 = 1x)
void main() {
  vec3 c = texture(uTex, vUv + uTexel * vec2(-0.5, -0.5)).rgb
         + texture(uTex, vUv + uTexel * vec2( 0.5, -0.5)).rgb
         + texture(uTex, vUv + uTexel * vec2(-0.5,  0.5)).rgb
         + texture(uTex, vUv + uTexel * vec2( 0.5,  0.5)).rgb;
  c *= 0.25 * texture(uMask, vUv).b * 2.0;
  float l = max(c.r, max(c.g, c.b));
  float w = smoothstep(uThresh - uKnee, uThresh + uKnee, l);
  float lw = pow(max(l, 1e-4), uLumaPow);
  o = vec4(c * mix(w, lw, step(0.001, uLumaPow)), 1.0);
}`;

// Separable gaussian. The tap count is a uniform plus uZero_ so FXC can't unroll it.
const BLUR = HEAD + `
uniform sampler2D uTex;
uniform vec2 uStep;     // texel * direction * spread
uniform int uTaps;      // taps each side
uniform highp int uZero_;
uniform float uSigma;
void main() {
  vec3 acc = texture(uTex, vUv).rgb;
  float wsum = 1.0;
  for (int i = 1; i <= uTaps + uZero_; i++) {
    float x = float(i);
    float w = exp(-x * x / (2.0 * uSigma * uSigma));
    acc += (texture(uTex, vUv + uStep * x).rgb + texture(uTex, vUv - uStep * x).rgb) * w;
    wsum += 2.0 * w;
  }
  o = vec4(acc / wsum, 1.0);
}`;

const COMPOSITE = HEAD + `
uniform sampler2D uImg;
uniform sampler2D uBloom;
uniform sampler2D uHal;
uniform vec2 uRes;          // output pixels
uniform vec2 uSrcRes;       // source pixels
uniform float uTime;
uniform float uBloomAmt;
uniform float uHalAmt;
uniform vec3 uHalTint;
uniform float uCA;          // aberration at the corner, in source px
uniform float uCurve;
uniform float uCorner;
uniform float uMaskAmt;
uniform float uMaskScale;
uniform float uMaskType;    // 0 none, 1 aperture grille, 2 slot mask
uniform float uScanAmt;
uniform float uScanLines;
uniform float uVignette;
uniform float uGrain;
uniform float uGrainSize;
uniform float uFlicker;
uniform float uHum;
uniform float uUneven;
uniform float uBlackLift;
uniform vec3 uBlackTint;
uniform float uSplit;       // >0: left of this x shows the raw source
uniform float uAlpha;       // 1: transparent output (alpha from content and glow)
uniform sampler2D uMask;    // per-screen amounts: r tube, g noise, b glow (0.5 = 1x); 0 on the housing

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  if (vUv.x < uSplit) { o = vec4(texture(uImg, vUv).rgb, 1.0); return; }

  // Tube curvature
  vec2 c = vUv * 2.0 - 1.0;
  c *= 1.0 + uCurve * dot(c, c) * vec2(0.85, 1.0);
  vec2 uv = c * 0.5 + 0.5;

  // Rounded tube edge
  vec2 q = abs(c) - (1.0 - uCorner);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uCorner;
  float edge = 1.0 - smoothstep(-0.004, 0.0, sd);

  // Screen mask: effects only on glass, never on the housing, each screen
  // with its own amounts
  vec3 mk = texture(uMask, uv).rgb * 2.0;
  float sm = mk.r, sn = mk.g;

  // Lateral chromatic aberration, growing toward the edges
  vec2 ca = c * (uCA / uSrcRes.x) * sm;
  vec3 col;
  col.r = texture(uImg, uv + ca).r;
  col.g = texture(uImg, uv).g;
  col.b = texture(uImg, uv - ca).b;

  float sa = mix(1.0, texture(uImg, uv).a, uAlpha);
  col += texture(uBloom, uv).rgb * uBloomAmt;
  col += texture(uHal, uv).rgb * uHalTint * uHalAmt;

  // Scanlines in source space, energy roughly preserved
  float sl = 0.5 + 0.5 * cos(uv.y * uScanLines * 6.2831853);
  col *= (1.0 - uScanAmt * sm * (1.0 - sl)) * (1.0 + uScanAmt * sm * 0.45);

  // Phosphor mask in output pixels
  vec2 px = gl_FragCoord.xy / uMaskScale;
  float row = floor(px.y);
  float colx = floor(px.x + step(1.5, uMaskType) * mod(floor(px.y / 2.0), 2.0) * 1.5);
  float k = mod(colx, 3.0);
  vec3 m = vec3(step(k, 0.5), step(0.5, k) * step(k, 1.5), step(1.5, k));
  m = mix(vec3(0.3), vec3(1.0), m);
  float slot = mix(1.0, 0.75 + 0.25 * step(0.5, mod(px.y, 2.0)), step(1.5, uMaskType));
  col *= mix(vec3(1.0), m * slot * 1.55, uMaskAmt * sm * step(0.5, uMaskType));

  // Uneven phosphor and a slow rolling hum bar
  float un = sin(uv.x * 3.1 + 1.3) * sin(uv.y * 2.3 + 0.7) + 0.5 * sin(uv.x * 7.7 - uv.y * 5.1);
  col *= 1.0 - uUneven * sm * (0.5 + 0.35 * un);
  float hum = 0.5 + 0.5 * sin((uv.y - uTime * 0.11) * 6.2831853);
  col *= 1.0 - uHum * sm * hum * hum;

  // Black lift: the glass never goes fully black
  col += uBlackTint * uBlackLift * sa * sm;

  // Vignette (camera + tube)
  float r = length(c * vec2(0.92, 1.0)) / 1.3;
  col *= 1.0 - uVignette * smoothstep(0.35, 1.05, r);

  // Flicker: 24 fps stepped, the way a camera sees a screen
  float fs = floor(uTime * 24.0);
  col *= 1.0 - uFlicker * sn * hash(vec2(fs, 3.7));

  // Grain, stronger in mid-tones
  float g = hash(floor(gl_FragCoord.xy / uGrainSize) + vec2(fs * 17.0, fs * 31.0)) - 0.5;
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col += g * uGrain * sa * sn * (0.35 + 0.65 * (1.0 - abs(luma * 2.0 - 1.0)));

  // Soft shoulder so bloomed highlights roll off instead of clipping flat
  vec3 over = max(col - 0.82, 0.0);
  col = min(col, 0.82) + 0.18 * (1.0 - exp(-over * 4.0));

  col = max(col, 0.0) * edge;
  float al = mix(1.0, clamp(max(sa * edge, max(col.r, max(col.g, col.b))), 0.0, 1.0), uAlpha);
  o = vec4(min(col, vec3(al)), al);
}`;

export const SURFACE_DEFAULTS = {
  persistence: 0, blackLift: 0, blackTint: [1, 1, 1],
  bloomThreshold: 0.8, bloomKnee: 0.1, bloomStrength: 0, bloomRadius: 1,
  halationStrength: 0, halationRadius: 1, halationTint: [1, 1, 1],
  aberration: 0, maskType: 0, maskStrength: 0, maskScale: 3,
  scanStrength: 0, scanLines: 540, curvature: 0, corner: 0,
  vignette: 0, grain: 0, grainSize: 1.5, flicker: 0, hum: 0, uneven: 0,
};

export function createPost(host, { srcW = 1920, srcH = 1080, onReady, wait = false } = {}) {
  let canvas, gl, ext, progs, targets, vao, srcTex, maskTex, maskKey = "", alive = false, ready = false;
  // the screen mask is drawn small in 2D and uploaded only when it changes
  const maskCv = document.createElement("canvas"); maskCv.width = 480; maskCv.height = 270;
  let lossTimer = 0, prevIdx = 0, lastDecayTime = null, fixed = null;

  function makeCanvas() {
    const c = document.createElement("canvas");
    c.className = "post-canvas";
    c.addEventListener("webglcontextlost", onLost);
    c.addEventListener("webglcontextrestored", onRestored);
    return c;
  }

  function onLost(e) {
    e.preventDefault();
    ready = false;
    host.classList.remove("post-ready");
    clearTimeout(lossTimer);
    // Evicted contexts often never come back: replace the canvas.
    lossTimer = setTimeout(() => { if (!gl || gl.isContextLost()) remount(true); }, 1000);
  }
  function onRestored() { clearTimeout(lossTimer); init(); }

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  function program(fs) {
    const p = gl.createProgram();
    const v = compile(gl.VERTEX_SHADER, VERT), f = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v); gl.attachShader(p, f);
    gl.linkProgram(p); // no status query here: polled later
    return { p, v, f, u: {} };
  }

  function makeTarget(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  function init() {
    gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance" });
    if (!gl) return;
    ext = gl.getExtension("KHR_parallel_shader_compile");
    progs = { persist: program(PERSIST), bright: program(BRIGHT), blur: program(BLUR), comp: program(COMPOSITE) };
    vao = gl.createVertexArray();
    maskTex = gl.createTexture(); maskKey = "";
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    srcTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const hw = srcW >> 1, hh = srcH >> 1, qw = srcW >> 2, qh = srcH >> 2;
    targets = {
      persist: [makeTarget(srcW, srcH), makeTarget(srcW, srcH)],
      halfA: makeTarget(hw, hh), halfB: makeTarget(hw, hh),
      quarterA: makeTarget(qw, qh), quarterB: makeTarget(qw, qh),
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    ready = false;
    lastDecayTime = null;
  }

  // Called every frame until all programs report completion.
  function pollReady() {
    if (ready || !gl || gl.isContextLost()) return ready;
    const list = Object.values(progs);
    if (ext && !list.every(x => gl.getProgramParameter(x.p, ext.COMPLETION_STATUS_KHR))) return false;
    for (const x of list) {
      if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) {
        console.error("post: link failed", gl.getProgramInfoLog(x.p), gl.getShaderInfoLog(x.f));
        return false;
      }
    }
    // Look every uniform up now. The first lookup waits for the GPU to catch up,
    // so doing it here, then drawing a frame later, keeps that wait short.
    if (!list[0].known) {
      for (const x of list) { x.known = true; for (let i = gl.getProgramParameter(x.p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) U(x, gl.getActiveUniform(x.p, i).name); }
      return false;
    }
    ready = true;
    host.classList.add("post-ready");
    onReady && onReady();
    return true;
  }

  function use(prog) { gl.useProgram(prog.p); return prog; }
  function U(prog, name) {
    if (!(name in prog.u)) prog.u[name] = gl.getUniformLocation(prog.p, name);
    return prog.u[name];
  }
  function bindTex(prog, name, unit, tex) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(U(prog, name), unit);
  }
  function draw(target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    if (target) gl.viewport(0, 0, target.w, target.h);
    else gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function blur(src, tmp, radius, sigma) {
    const b = use(progs.blur);
    const taps = Math.max(1, Math.min(12, Math.round(sigma * 2.5)));
    gl.uniform1i(U(b, "uTaps"), taps);
    gl.uniform1f(U(b, "uSigma"), sigma);
    bindTex(b, "uTex", 0, src.tex);
    gl.uniform2f(U(b, "uStep"), radius / src.w, 0);
    draw(tmp);
    bindTex(b, "uTex", 0, tmp.tex);
    gl.uniform2f(U(b, "uStep"), 0, radius / src.h);
    draw(src);
  }

  // Render one frame. `s` is a full surface block (see SURFACE_DEFAULTS).
  function setMask(rects) {
    const key = JSON.stringify(rects);
    if (key === maskKey) return;
    if (!rects) {
      maskKey = key;
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
      return;
    }
    maskKey = key;
    const g = maskCv.getContext("2d"), k = maskCv.width / srcW;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#000"; g.fillRect(0, 0, maskCv.width, maskCv.height);
    const ch = (v) => Math.round(Math.max(0, Math.min(2, v ?? 1)) * 127.5);
    for (const r of rects) {
      const f = r.fx || {};
      g.fillStyle = `rgb(${ch(f.tube)},${ch(f.noise)},${ch(f.glow)})`;
      g.beginPath(); g.roundRect(r.x * k, r.y * k, r.w * k, r.h * k, (r.r || 0) * k); g.fill();
    }
    gl.activeTexture(gl.TEXTURE3); // unit 3: never disturbs the composite's other inputs
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCv);
  }

  // mask: screen regions in source px with per-screen fx; null = all screen at 1x
  function render(source, s, time, { split = 0, alpha = false, mask = null } = {}) {
    if (!alive || !gl || gl.isContextLost() || !pollReady()) return false;
    gl.bindVertexArray(vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    // 1. persistence (decay normalised to 60 fps; a time jump clears the trail)
    // Same time again (paused): hold the trail. Big jump or rewind: clear it.
    const dt = lastDecayTime == null ? Infinity : time - lastDecayTime;
    lastDecayTime = time;
    const decay = dt === 0 ? 1 : (dt < 0 || dt > 0.25) ? 0 : Math.pow(s.persistence, dt * 60);
    const cur = targets.persist[prevIdx ^ 1], prev = targets.persist[prevIdx];
    let p = use(progs.persist);
    bindTex(p, "uSrc", 0, srcTex);
    bindTex(p, "uPrev", 1, prev.tex);
    gl.uniform1f(U(p, "uDecay"), decay);
    draw(cur);
    prevIdx ^= 1;

    setMask(mask || null);
    // 2. bloom: threshold, half res, tight blur
    p = use(progs.bright);
    bindTex(p, "uMask", 3, maskTex);
    bindTex(p, "uTex", 0, cur.tex);
    gl.uniform2f(U(p, "uTexel"), 1 / srcW, 1 / srcH);
    gl.uniform1f(U(p, "uThresh"), s.bloomThreshold);
    gl.uniform1f(U(p, "uKnee"), s.bloomKnee);
    gl.uniform1f(U(p, "uLumaPow"), 0);
    draw(targets.halfA);
    blur(targets.halfA, targets.halfB, s.bloomRadius, 3.0);

    // 3. halation: luminance-weighted, quarter res, wide blur
    p = use(progs.bright);
    bindTex(p, "uTex", 0, cur.tex);
    gl.uniform2f(U(p, "uTexel"), 2 / srcW, 2 / srcH);
    gl.uniform1f(U(p, "uLumaPow"), 2.0);
    draw(targets.quarterA);
    blur(targets.quarterA, targets.quarterB, s.halationRadius * 1.6, 5.0);
    blur(targets.quarterA, targets.quarterB, s.halationRadius * 3.2, 5.0);

    // 4. composite to screen
    p = use(progs.comp);
    bindTex(p, "uImg", 0, cur.tex);
    bindTex(p, "uBloom", 1, targets.halfA.tex);
    bindTex(p, "uHal", 2, targets.quarterA.tex);
    gl.uniform2f(U(p, "uRes"), canvas.width, canvas.height);
    gl.uniform2f(U(p, "uSrcRes"), srcW, srcH);
    gl.uniform1f(U(p, "uTime"), time);
    gl.uniform1f(U(p, "uBloomAmt"), s.bloomStrength);
    gl.uniform1f(U(p, "uHalAmt"), s.halationStrength);
    gl.uniform3fv(U(p, "uHalTint"), s.halationTint);
    gl.uniform1f(U(p, "uCA"), s.aberration);
    gl.uniform1f(U(p, "uCurve"), s.curvature);
    gl.uniform1f(U(p, "uCorner"), s.corner);
    gl.uniform1f(U(p, "uMaskAmt"), s.maskStrength);
    // maskScale is the stripe width in source px; never below one output px
    gl.uniform1f(U(p, "uMaskScale"), Math.max(1, s.maskScale * canvas.width / srcW));
    gl.uniform1f(U(p, "uMaskType"), s.maskType);
    gl.uniform1f(U(p, "uScanAmt"), s.scanStrength);
    gl.uniform1f(U(p, "uScanLines"), s.scanLines);
    gl.uniform1f(U(p, "uVignette"), s.vignette);
    gl.uniform1f(U(p, "uGrain"), s.grain);
    gl.uniform1f(U(p, "uGrainSize"), Math.max(1, s.grainSize * canvas.width / srcW * 1.5));
    gl.uniform1f(U(p, "uFlicker"), s.flicker);
    gl.uniform1f(U(p, "uHum"), s.hum);
    gl.uniform1f(U(p, "uUneven"), s.uneven);
    gl.uniform1f(U(p, "uBlackLift"), s.blackLift);
    gl.uniform3fv(U(p, "uBlackTint"), s.blackTint);
    gl.uniform1f(U(p, "uSplit"), split);
    gl.uniform1f(U(p, "uAlpha"), alpha ? 1 : 0);
    bindTex(p, "uMask", 3, maskTex);
    draw(null);
    return true;
  }

  function resize() {
    if (!canvas) return;
    if (fixed) { if (canvas.width !== fixed[0] || canvas.height !== fixed[1]) { canvas.width = fixed[0]; canvas.height = fixed[1]; } return; }
    const r = host.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    let w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    const maxPx = 3840 * 2160;
    if (w * h > maxPx) { const k = Math.sqrt(maxPx / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  const ro = new ResizeObserver(resize);

  function mount() {
    if (alive || wait) return;
    canvas = makeCanvas();
    host.appendChild(canvas);
    resize();
    ro.observe(host);
    init();
    alive = true;
  }
  function unmount() {
    if (!alive) return;
    alive = false; ready = false;
    clearTimeout(lossTimer);
    host.classList.remove("post-ready");
    ro.disconnect();
    const lose = gl && gl.getExtension("WEBGL_lose_context");
    if (lose && !gl.isContextLost()) lose.loseContext();
    canvas.remove();
    canvas = gl = null;
  }
  function remount(fresh) { unmount(); if (!document.hidden) mount(); }

  const onVis = () => (document.hidden ? unmount() : mount());
  const onHide = () => unmount();
  const onShow = () => { if (!document.hidden) mount(); };
  document.addEventListener("visibilitychange", onVis);
  addEventListener("pagehide", onHide);
  addEventListener("pageshow", onShow);
  if (!document.hidden) mount();

  return {
    render,
    // with `wait`, nothing touches WebGL until start(): a cold context takes a
    // few hundred ms in one call, so the interface is painted first
    start() { wait = false; if (!document.hidden) mount(); },
    get ready() { return ready; },
    // ask whether the shaders are in without drawing (a paused studio)
    poll() { return alive && pollReady(); },
    get canvas() { return canvas; },
    // Export: pin the drawing buffer to the output size (null returns to the display size)
    setFixedSize(w, h) { fixed = w ? [w, h] : null; resize(); },
    resetTrail() { lastDecayTime = null; },
    destroy() {
      document.removeEventListener("visibilitychange", onVis);
      removeEventListener("pagehide", onHide);
      removeEventListener("pageshow", onShow);
      unmount();
    },
  };
}
