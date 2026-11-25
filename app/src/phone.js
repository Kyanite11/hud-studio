// Phones get a player instead of the studio. The studio needs a mouse and a
// wide window; on a phone it shows finished screens, live, one at a time, in
// the ambient player, with a note to open it on a computer.
// One iframe at a time, so one WebGL context.

const PICKS = [
  ["boot", "mission", "Channel intro"],
  ["sun", "siren", "The Sun right now"],
  ["console", "cathode", "Mission console"],
  ["idcheck", "siren", "Identity check"],
  ["iss", "mission", "Station tracker"],
  ["asteroids", "cathode", "Asteroid flybys"],
  ["soon", "siren", "Starting soon"],
  ["weather", "mission", "Live weather"],
];
const LOOKS = [["mission", "Mission"], ["cathode", "Cathode"], ["siren", "Siren"]];
const HOLD = 18000;

const brand = document.querySelector(".brand")?.cloneNode(true);
document.documentElement.classList.add("phone");

const css = document.createElement("style");
css.textContent = `
html.phone body > :not(.ph) { display: none !important; }
html.phone, html.phone body { height: auto; min-height: 100%; overflow: auto; }
.ph { box-sizing: border-box; min-height: 100svh; padding: 20px 16px 32px; display: flex; flex-direction: column; gap: 24px; background: var(--bg-app); color: var(--text-hi); font: var(--type-body); }
.ph-top { display: flex; align-items: center; }
.ph-stage { position: relative; aspect-ratio: 16 / 9; border-radius: 10px; overflow: hidden; background: #000; }
.ph-stage iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.ph-bar { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
.ph-name { flex: 1; min-width: 0; }
.ph-name b { display: block; font-weight: 600; font-size: 15px; line-height: 20px; }
.ph-name span { color: var(--text-mid); font-size: 12px; }
.ph-btn { width: 44px; height: 44px; display: grid; place-items: center; border: 0; border-radius: 10px; background: var(--bg-raised); color: var(--text-hi); }
.ph-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ph-btn:active { transform: scale(0.97); }
.ph-looks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px; margin-top: 12px; border-radius: 10px; background: var(--bg-well); }
.ph-looks button { height: 40px; border: 0; border-radius: 7px; background: transparent; color: var(--text-mid); font: 600 13px/1 var(--font-sans); }
.ph-looks button[aria-pressed="true"] { background: var(--bg-raised); color: var(--text-hi); }
.ph h1 { margin: 0 0 8px; font: 600 22px/28px var(--font-sans); letter-spacing: -0.01em; text-wrap: balance; }
.ph p { margin: 0 0 8px; color: var(--text-mid); font-size: 15px; line-height: 22px; }
.ph-note { margin-top: auto; padding: 16px; border-radius: 10px; background: var(--bg-panel); }
.ph-note b { display: block; margin-bottom: 4px; font-size: 15px; }
.ph-anyway { margin-top: 8px; padding: 12px 0; border: 0; background: none; color: var(--accent-text); font: 600 13px/1 var(--font-sans); }
`;
document.head.append(css);

const root = document.createElement("main");
root.className = "ph";
root.innerHTML = `
  <div class="ph-top"></div>
  <section>
    <div class="ph-stage"><iframe title="A HUD Studio screen, playing live" allow="fullscreen"></iframe></div>
    <div class="ph-bar">
      <div class="ph-name" aria-live="polite"><b></b><span></span></div>
      <button class="ph-btn" data-step="-1" aria-label="Previous screen"><svg viewBox="0 0 16 16"><path d="M10 3.5L5.5 8l4.5 4.5"/></svg></button>
      <button class="ph-btn" data-step="1" aria-label="Next screen"><svg viewBox="0 0 16 16"><path d="M6 3.5L10.5 8 6 12.5"/></svg></button>
    </div>
    <div class="ph-looks" role="group" aria-label="Look">${LOOKS.map(([k, n]) => `<button data-look="${k}" aria-pressed="false">${n}</button>`).join("")}</div>
  </section>
  <section>
    <h1>Animated sci-fi screens for video, streams, film and live displays</h1>
    <p>Pick a template, type your words, choose a look. Export a video, a stream source, a wallpaper or a screensaver. Live screens pull real data: weather, the space station, launches, earthquakes, asteroids and the Sun.</p>
  </section>
  <div class="ph-note">
    <b>Made for a computer</b>
    <p>The studio needs a mouse and a wide window. Open this page on a desktop to make your own screens.</p>
    <button class="ph-anyway">Open the studio anyway</button>
  </div>`;
if (brand) root.querySelector(".ph-top").append(brand);
document.body.append(root);

const frame = root.querySelector("iframe");
const nameEl = root.querySelector(".ph-name b"), lookEl = root.querySelector(".ph-name span");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let i = 0, look = PICKS[0][1], timer = 0, touched = false;

function show() {
  const [id, , name] = PICKS[i];
  frame.src = `ambient.html?template=${id}&dialect=${look}&quiet`;
  nameEl.textContent = name;
  lookEl.textContent = `${LOOKS.find((l) => l[0] === look)[1]} · ${i + 1} of ${PICKS.length}`;
  root.querySelectorAll("[data-look]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.look === look));
  clearTimeout(timer);
  if (!touched && !calm) timer = setTimeout(() => go(1, true), HOLD);
}
function go(step, auto) {
  if (!auto) touched = true;
  i = (i + step + PICKS.length) % PICKS.length;
  look = PICKS[i][1];
  show();
}
root.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => go(+b.dataset.step));
root.querySelectorAll("[data-look]").forEach((b) => b.onclick = () => { touched = true; look = b.dataset.look; show(); });
root.querySelector(".ph-anyway").onclick = () => {
  try { sessionStorage.setItem("hud-studio-desktop", "1"); } catch {}
  location.reload();
};
show();
