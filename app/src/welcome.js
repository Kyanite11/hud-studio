// Welcome: the first thing a new visitor sees, and the app's "about" after
// that (click the logo). Nothing starts on its own: the tour runs only when
// it's picked here, in Help, or with the ? key.

// Nothing is imported, so the screen can open before the studio has loaded.
// The numbers come from templates.js; hud/welcome.mjs (the check) compares them.
const COUNT = 25, LIVE = 12;

// Six of the studio's own screens, in all three dialects, mounted as one
// console. Stills cut from case-study/stills; in power-on order.
const SCREENS = ["lander", "docking", "title", "sun", "core", "mech"];

let root = null;

// Opens at once. The promise resolves when the entrance has played (or the
// screen was closed), which is when heavy work may start.
export async function openWelcome({ start, tour } = {}) {
  if (root) return;
  root = document.createElement("div");
  root.className = "wel";
  root.innerHTML = `<div class="wel-card" role="dialog" aria-modal="true" aria-labelledby="welTitle" tabindex="-1">
    <div class="wel-art" aria-hidden="true">${SCREENS.map((s) => `<i class="w-${s}"><img src="assets/welcome/${s}.webp" alt="" draggable="false"></i>`).join("")}</div>
    <button class="wel-x" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
    <div class="wel-body">
      <div>
        <h1 id="welTitle">Welcome to HUD Studio</h1>
        <p>It's a creative tool for making animated sci-fi screens, like the ones on a spaceship in a movie. Pick a screen, type your own words and choose a look. Then export it for a video, a stream or a game, or leave it running as a wallpaper or screensaver. There are ${COUNT} screens to start from, and ${LIVE} of them run on live${"\u00a0"}data.</p>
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
    setTimeout(() => wrap.remove(), 260);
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

  // the page was already dimmed for a first visit: take over from that
  const html = document.documentElement.classList;
  if (html.contains("greeting")) { wrap.classList.add("dimmed"); html.remove("greeting"); }
  document.body.append(wrap);
  card.focus({ preventScroll: true });

  // Each screen powers on in turn, as soon as its picture is in. Nothing waits
  // for them: a slow picture is a dark screen that comes on a little later.
  const t0 = performance.now(), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const on = [...wrap.querySelectorAll(".wel-art i")].map(async (i, k) => {
    await i.firstChild.decode().catch(() => {});
    i.style.setProperty("--d", Math.max(0, 260 + k * 80 - (performance.now() - t0)) + "ms");
    i.classList.add("on");
    await Promise.all(i.getAnimations({ subtree: true }).map((a) => a.finished)).catch(() => {});
  });
  await Promise.race([Promise.all([...on, new Promise((r) => setTimeout(r, calm ? 250 : 600))]), new Promise((r) => setTimeout(r, 2500))]);
}
