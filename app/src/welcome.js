// Welcome: the first thing a new visitor sees, and the app's "about" after
// that (click the logo). Nothing starts on its own: the tour runs only when
// it's picked here, in Help, or with the ? key.
import { TEMPLATES } from "./templates.js";

// Six of the studio's own screens, in all three dialects, mounted as one
// console. Stills cut from case-study/stills; in power-on order.
const SCREENS = ["lander", "docking", "title", "sun", "core", "mech"];

const listed = TEMPLATES.filter((t) => t.group !== "custom");
const live = listed.filter((t) => t.group === "live").length;

let root = null;

export async function openWelcome({ start, tour } = {}) {
  if (root) return;
  root = document.createElement("div");
  root.className = "wel";
  root.innerHTML = `<div class="wel-card" role="dialog" aria-modal="true" aria-labelledby="welTitle" tabindex="-1">
    <div class="wel-art" aria-hidden="true">${SCREENS.map((s, i) => `<i class="w-${s}" style="--k:${i}"><img src="assets/welcome/${s}.webp" alt="" draggable="false"></i>`).join("")}</div>
    <button class="wel-x" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
    <div class="wel-body">
      <div>
        <h1 id="welTitle">Welcome to HUD Studio</h1>
        <p>It's a creative tool for making animated sci-fi screens, like the ones on a spaceship in a movie. Pick a screen, type your own words and choose a look. Then export it for a video, a stream or a game, or leave it running as a wallpaper or screensaver. There are ${listed.length} screens to start from, and ${live} of them run on live${"\u00a0"}data.</p>
        <p class="wel-by">Made by <a href="https://stefantilke.com" target="_blank" rel="noopener">Stefan Tilke</a></p>
      </div>
      <div class="wel-act">
        <button class="export wel-start">Start creating</button>
        <button class="btn wel-tour">Take the tour</button>
      </div>
    </div>
  </div>`;
  const wrap = root, card = wrap.querySelector(".wel-card"), studio = document.querySelector(".studio"), back = document.activeElement;

  const close = (then) => {
    if (root !== wrap) return;
    root = null;
    removeEventListener("keydown", keys, true);
    studio.inert = false;
    wrap.classList.add("closing");
    setTimeout(() => wrap.remove(), 220);
    if (back && back.focus) back.focus({ preventScroll: true });
    if (then) then();
  };
  // studio shortcuts sleep while this is open, and Tab stays inside
  const keys = (e) => {
    e.stopImmediatePropagation();
    if (e.key === "Escape") { e.preventDefault(); close(start); return; }
    if (e.key !== "Tab") return;
    const f = [...card.querySelectorAll("button, a[href]")].filter((n) => n.offsetParent), first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || at === card)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  };
  wrap.addEventListener("pointerdown", (e) => { if (e.target === wrap) { e.preventDefault(); close(start); } });
  wrap.querySelector(".wel-x").addEventListener("click", () => close(start));
  wrap.querySelector(".wel-start").addEventListener("click", () => close(start));
  wrap.querySelector(".wel-tour").addEventListener("click", () => close(tour));
  addEventListener("keydown", keys, true);
  studio.inert = true;

  // have the pictures ready so the screens power on together, but never wait long
  await Promise.race([Promise.all([...wrap.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 900))]);
  if (root !== wrap) return; // closed with Esc before it appeared
  document.body.append(wrap);
  card.focus({ preventScroll: true });
}
