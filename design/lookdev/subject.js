// Stand-in subject photo for look-dev: a dim, grayscale head-and-shoulders
// portrait drawn procedurally, plus the facial landmarks the scan overlays use.
// Drop a real photo on the look-dev page to replace it.

export const PORTRAIT_W = 600, PORTRAIT_H = 720;

// Landmarks in normalised portrait coordinates (0..1). Shared by every dialect.
export const LANDMARKS = {
  eyeL: [0.415, 0.392], eyeR: [0.585, 0.392],
  browL: [0.405, 0.352], browR: [0.595, 0.352],
  nasion: [0.5, 0.375], noseTip: [0.5, 0.468], alarL: [0.462, 0.482], alarR: [0.538, 0.482],
  mouthL: [0.446, 0.535], mouthR: [0.554, 0.535], lipC: [0.5, 0.532],
  menton: [0.5, 0.612], zygL: [0.33, 0.41], zygR: [0.67, 0.41],
  jawL: [0.365, 0.54], jawR: [0.635, 0.54],
  face: [0.315, 0.235, 0.685, 0.63], // x0 y0 x1 y1
};

function rg(g, x, y, r0, r1, stops) {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}

export function makePortrait() {
  const W = PORTRAIT_W, H = PORTRAIT_H;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");

  // Wall: corridor light from the upper left, falling off
  let gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, "#3c3f43"); gr.addColorStop(0.5, "#1f2124"); gr.addColorStop(1, "#0c0d0f");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // an out-of-focus practical light panel behind, right of frame
  g.fillStyle = rg(g, W * 0.9, H * 0.22, 0, W * 0.32, [[0, "rgba(230,236,245,.55)"], [0.35, "rgba(200,210,225,.18)"], [1, "rgba(200,210,225,0)"]]);
  g.fillRect(0, 0, W, H);
  // a panel seam in the wall behind
  g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(W * 0.86, 0, 6, H);
  g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(W * 0.86 + 6, 0, 2, H);

  const cx = W * 0.5, cy = H * 0.42, rx = W * 0.178, ry = H * 0.205;

  // Shoulders: a work jacket with a stand collar
  g.beginPath();
  g.moveTo(-10, H + 10);
  g.bezierCurveTo(W * 0.02, H * 0.83, W * 0.18, H * 0.775, W * 0.39, H * 0.735);
  g.lineTo(W * 0.61, H * 0.735);
  g.bezierCurveTo(W * 0.82, H * 0.775, W * 0.98, H * 0.83, W + 10, H + 10);
  g.closePath();
  gr = g.createLinearGradient(0, H * 0.72, W, H);
  gr.addColorStop(0, "#3c3f43"); gr.addColorStop(0.4, "#1f2023"); gr.addColorStop(1, "#0c0d0f");
  g.fillStyle = gr; g.fill();
  // seams and a shoulder patch
  g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(W * 0.2, H * 0.8); g.quadraticCurveTo(W * 0.24, H * 0.9, W * 0.22, H); g.stroke();
  g.beginPath(); g.moveTo(W * 0.8, H * 0.8); g.quadraticCurveTo(W * 0.76, H * 0.9, W * 0.78, H); g.stroke();
  g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(W * 0.1, H * 0.86, W * 0.09, H * 0.05);

  // Neck
  g.beginPath();
  g.moveTo(W * 0.425, H * 0.56); g.lineTo(W * 0.575, H * 0.56);
  g.lineTo(W * 0.59, H * 0.745); g.lineTo(W * 0.41, H * 0.745); g.closePath();
  gr = g.createLinearGradient(W * 0.41, 0, W * 0.59, 0);
  gr.addColorStop(0, "#8f8a85"); gr.addColorStop(0.6, "#6a6560"); gr.addColorStop(1, "#3e3a37");
  g.fillStyle = gr; g.fill();
  g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(W * 0.41, H * 0.56, W * 0.18, H * 0.05); // chin shadow

  // Collar
  g.beginPath();
  g.moveTo(W * 0.38, H * 0.70); g.lineTo(W * 0.5, H * 0.77); g.lineTo(W * 0.62, H * 0.70);
  g.lineTo(W * 0.64, H * 0.76); g.lineTo(W * 0.5, H * 0.82); g.lineTo(W * 0.36, H * 0.76); g.closePath();
  g.fillStyle = "#575a5e"; g.fill();

  // Ears
  [[cx - rx * 0.98, "#7d7772"], [cx + rx * 0.98, "#4b4744"]].forEach(([x, col]) => {
    g.beginPath(); g.ellipse(x, cy + ry * 0.05, rx * 0.13, ry * 0.2, 0, 0, Math.PI * 2); g.fillStyle = col; g.fill();
  });

  // Head: key light from the upper left
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = rg(g, cx - rx * 0.5, cy - ry * 0.28, rx * 0.05, rx * 1.45, [[0, "#ddd7d1"], [0.32, "#aaa49e"], [0.62, "#5b5753"], [0.9, "#2a2826"], [1, "#1c1a19"]]);
  g.fill();
  // Jaw taper: shade the lower sides
  g.save(); g.clip();
  g.fillStyle = rg(g, cx, cy + ry * 1.25, rx * 0.3, rx * 1.25, [[0, "rgba(0,0,0,0)"], [0.7, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.35)"]]);
  g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  g.fillStyle = rg(g, cx + rx * 0.9, cy + ry * 0.1, 0, rx * 0.9, [[0, "rgba(0,0,0,.35)"], [1, "rgba(0,0,0,0)"]]);
  g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  g.restore();
  // Rim light from the panel behind: a thin bright edge on the shadow side
  g.save();
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, -1.25, 1.0); g.strokeStyle = "rgba(220,228,240,.5)"; g.lineWidth = 5; g.filter = "blur(2px)"; g.stroke();
  g.restore();

  // Hair: close-cropped, following the skull, with an uneven hairline
  g.beginPath();
  g.moveTo(cx - rx * 1.0, cy - ry * 0.12);
  g.bezierCurveTo(cx - rx * 1.06, cy - ry * 0.9, cx - rx * 0.35, cy - ry * 1.1, cx + rx * 0.15, cy - ry * 1.04);
  g.bezierCurveTo(cx + rx * 0.8, cy - ry * 0.98, cx + rx * 1.06, cy - ry * 0.55, cx + rx * 1.0, cy - ry * 0.1);
  g.bezierCurveTo(cx + rx * 0.93, cy - ry * 0.45, cx + rx * 0.72, cy - ry * 0.6, cx + rx * 0.35, cy - ry * 0.62);
  g.bezierCurveTo(cx + rx * 0.1, cy - ry * 0.7, cx - rx * 0.12, cy - ry * 0.58, cx - rx * 0.4, cy - ry * 0.64);
  g.bezierCurveTo(cx - rx * 0.75, cy - ry * 0.6, cx - rx * 0.92, cy - ry * 0.42, cx - rx * 1.0, cy - ry * 0.12);
  g.closePath();
  gr = g.createLinearGradient(cx - rx, cy - ry, cx + rx * 0.6, cy - ry * 0.2);
  gr.addColorStop(0, "#5a5450"); gr.addColorStop(0.4, "#2e2a28"); gr.addColorStop(1, "#151312");
  g.fillStyle = gr; g.fill();

  const P = (k) => [LANDMARKS[k][0] * W, LANDMARKS[k][1] * H];

  // Eye sockets, eyes, brows
  for (const side of ["L", "R"]) {
    const [ex, ey] = P("eye" + side);
    const dark = side === "R" ? 0.62 : 0.45;
    g.fillStyle = rg(g, ex, ey, 0, rx * 0.34, [[0, `rgba(30,24,22,${dark})`], [1, "rgba(30,24,22,0)"]]);
    g.fillRect(ex - rx * 0.4, ey - rx * 0.4, rx * 0.8, rx * 0.8);
    g.beginPath(); g.ellipse(ex, ey, rx * 0.15, rx * 0.06, 0, 0, Math.PI * 2); g.fillStyle = "rgba(215,210,205,.22)"; g.fill();
    g.beginPath(); g.arc(ex + (side === "L" ? 2 : 1), ey, rx * 0.055, 0, Math.PI * 2); g.fillStyle = "#26211f"; g.fill();
    g.beginPath(); g.ellipse(ex, ey - rx * 0.045, rx * 0.16, rx * 0.04, 0, Math.PI, 0); g.strokeStyle = "rgba(20,16,15,.55)"; g.lineWidth = 3; g.stroke();
    const [bx, by] = P("brow" + side);
    g.beginPath(); g.moveTo(bx - rx * 0.2, by + 4); g.quadraticCurveTo(bx, by - 6, bx + rx * 0.2, by + (side === "L" ? 2 : 6));
    g.strokeStyle = "rgba(35,30,28,.75)"; g.lineWidth = 7; g.lineCap = "round"; g.stroke();
  }

  // Nose: shadow side and nostrils
  const [nx, ny] = P("noseTip");
  gr = g.createLinearGradient(nx, 0, nx + rx * 0.2, 0);
  gr.addColorStop(0, "rgba(0,0,0,.28)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(nx + 2, H * 0.39); g.lineTo(nx + rx * 0.14, ny + 4); g.lineTo(nx + 2, ny + 6); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(nx - 5, H * 0.4, 5, ny - H * 0.4);
  for (const k of ["alarL", "alarR"]) { const [x, y] = P(k); g.beginPath(); g.ellipse(x + (k === "alarL" ? 6 : -6), y, 8, 4, 0, 0, Math.PI * 2); g.fillStyle = "rgba(25,20,18,.5)"; g.fill(); }

  // Mouth
  const [mlx, mly] = P("mouthL"), [mrx] = P("mouthR");
  g.beginPath(); g.moveTo(mlx, mly); g.quadraticCurveTo(nx, mly + 3, mrx, mly - 1);
  g.strokeStyle = "rgba(40,30,28,.75)"; g.lineWidth = 4; g.stroke();
  g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(mlx + 10, mly + 8, mrx - mlx - 20, 6);

  // Soften like a cheap lens, then sensor noise
  const s = document.createElement("canvas"); s.width = W; s.height = H;
  const sg = s.getContext("2d");
  sg.filter = "blur(3px)"; sg.drawImage(c, 0, 0); sg.filter = "none";
  const img = sg.getImageData(0, 0, W, H), d = img.data;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 18;
    const v = Math.max(0, Math.min(255, (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) + n));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  sg.putImageData(img, 0, 0);
  return s;
}

// A user photo: centre-crop to the portrait aspect, grayscale.
export function portraitFromImage(img) {
  const W = PORTRAIT_W, H = PORTRAIT_H;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const k = Math.max(W / img.width, H / img.height);
  const w = img.width * k, h = img.height * k;
  g.filter = "grayscale(1) contrast(1.05)";
  g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  return c;
}
