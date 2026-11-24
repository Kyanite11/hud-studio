// Small drawing helpers shared by look-dev scenes.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ramp = (t, t0, dur) => clamp((t - t0) / dur);
export const easeOut = (k) => 1 - Math.pow(1 - k, 3);

// Deterministic noise so playback and export always match.
export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function vnoise(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 57.3), hash1(i + 1 + seed * 57.3), u) * 2 - 1;
}

export function font(g, family, size, weight = 400, track = 0) {
  g.font = `${weight} ${size}px "${family}"`;
  g.letterSpacing = `${track}px`;
}

export function text(g, s, x, y, o = {}) {
  font(g, o.font, o.size, o.weight ?? 400, o.track ?? 0);
  g.textAlign = o.align || "left";
  g.textBaseline = o.baseline || "alphabetic";
  g.fillStyle = o.color;
  const a = g.globalAlpha;
  g.globalAlpha = a * (o.alpha ?? 1);
  // letterSpacing adds trailing space; compensate when right/center aligned
  const tr = o.track ?? 0;
  const dx = o.align === "right" ? tr : o.align === "center" ? tr / 2 : 0;
  g.fillText(s, x + dx, y);
  g.globalAlpha = a;
}

// Tabular numbers: each glyph on a fixed advance so changing digits don't jitter.
export function tnum(g, s, x, y, o = {}) {
  font(g, o.font, o.size, o.weight ?? 400, 0);
  const adv = o.adv ?? o.size * 0.56;
  const w = adv * s.length;
  let x0 = o.align === "right" ? x - w : o.align === "center" ? x - w / 2 : x;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = o.color;
  const a = g.globalAlpha;
  g.globalAlpha = a * (o.alpha ?? 1);
  for (const ch of s) {
    const narrow = ch === ":" || ch === "." || ch === ",";
    g.fillText(ch, x0 + adv / 2, y);
    x0 += adv;
  }
  g.globalAlpha = a;
  return w;
}

export function line(g, x0, y0, x1, y1, color, w = 1, dash) {
  g.beginPath();
  g.moveTo(x0, y0); g.lineTo(x1, y1);
  g.strokeStyle = color; g.lineWidth = w;
  g.setLineDash(dash || []);
  g.stroke();
  g.setLineDash([]);
}

export function rect(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); }

export function strokeRect(g, x, y, w, h, color, lw = 1) {
  g.strokeStyle = color; g.lineWidth = lw;
  g.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
}

// Draw an image to cover a box.
export function cover(g, img, x, y, w, h, zoom = 1, ox = 0.5, oy = 0.5) {
  const k = Math.max(w / img.width, h / img.height) * zoom;
  const iw = img.width * k, ih = img.height * k;
  g.drawImage(img, x + (w - iw) * ox, y + (h - ih) * oy, iw, ih);
  return { k, x: x + (w - iw) * ox, y: y + (h - ih) * oy, iw, ih };
}

export const fmt = (v, d = 1) => v.toFixed(d);
export const pad = (v, n) => String(Math.floor(v)).padStart(n, "0");
