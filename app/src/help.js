// Help panel: slides in from the right. Knows the open template and dialect,
// offers the tour, lists shortcuts and answers the usual questions.
import { DIALECTS } from "./dialects.js";

const IDEAS = {
  video: ["Open or close a YouTube video", "A title card between chapters", "A punchy stat in an explainer"],
  stream: ["Starting soon / be right back / ending scenes in OBS", "A lower third with your name", "A browser source that holds live"],
  film: ["Screens on set or in a game cutscene", "A prop display behind an actor", "Sci-fi UI for a short film"],
  live: ["A wall display or second monitor that stays live", "A screensaver or wallpaper", "A desk dashboard for weather, launches or the sky"],
};

const FAQ = [
  ["What is HUD Studio?", "A studio for making animated sci-fi screens: interfaces like the glass monitors of 1960s space films or a green phosphor terminal. Pick a template, type your words, choose a look, and it plays."],
  ["Who is it for?", "Video makers, streamers, filmmakers and game makers who need a screen that looks like it belongs in a spaceship, and anyone who wants a good-looking live display on a spare monitor."],
  ["What can I make with it?", "Intros and title cards, stream scenes, prop screens for film and games, and live dashboards (weather, the space station, launches, earthquakes, the moon) that run as a wallpaper, a stream source or a screensaver."],
  ["How do I get it out?", "Export, top right: a video (plays once, or holds for 30 seconds), a PNG frame, a screensaver for Windows or Mac, or a link that plays the screen full screen with no interface. The link works as an OBS browser source or a wallpaper."],
  ["What are dialects?", "Whole visual languages, not themes. Mission is calm glass screens with thin type; Cathode is a heavy green terminal; Siren is a loud anime operations wall in orange and green. The same template reads differently in each."],
  ["What are layouts and switching?", "A layout is how many screens the console has and how they sit. When a screen has more than one display, Switching sets how often it takes turns; Never keeps it still."],
  ["Is the live data real?", "Yes. Weather, the station's position, launches and earthquakes come from public sources and refresh while the screen is open. The sun and moon are computed for your place. If a source can't be reached, sample data stands in."],
  ["Is anything uploaded?", "No. Your project is saved in this browser. A shared link carries the screen itself (template, dialect, text, layout); dropped images stay on your computer."],
  ["Simple or Advanced?", "Simple is three steps: template, words, look. Advanced opens the full studio: the gallery of elements, layers, drag and resize, the build timing and every setting."],
  ["Can I use what I make commercially?", "Yes, what you export is yours. The designs are original and the fonts are open-licensed."],
  ["Credits", "Head scan: contours measured from “Infinite, 3D Head Scan” by Lee Perry-Smith (ir-ltd.net), CC BY 3.0. Moon: NASA LRO / LROC color map, public domain. Asteroid data: NASA/JPL CNEOS. Sun images: NASA SDO. Fonts: Google Fonts, SIL Open Font License."],
];

const KEYS = [
  ["Space", "Play or pause"], ["Ctrl Z / Ctrl Y", "Undo / redo"], ["Arrows", "Nudge (Shift for 10)"],
  ["Delete", "Remove the selection"], ["Enter", "Edit text in place"], ["[ ]", "Send back / bring forward"],
  ["Ctrl '", "Grid"], ["Alt", "Measure distances"], ["?", "The tour"], ["Esc", "Deselect, close"],
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function initHelp({ button, template, dialect, tour }) {
  const root = document.createElement("div");
  root.className = "hp"; root.hidden = true;
  root.innerHTML = `<div class="hp-scrim"></div>
    <aside class="hp-panel" role="dialog" aria-modal="true" aria-labelledby="hpTitle" tabindex="-1">
      <header class="hp-head"><h2 id="hpTitle">Help</h2><button class="hp-x" aria-label="Close help"><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
      <div class="hp-body"></div>
    </aside>`;
  document.body.append(root);
  const panel = root.querySelector(".hp-panel"), body = root.querySelector(".hp-body");
  let back = null, timer = 0;

  function fill() {
    const T = template(), D = DIALECTS[dialect()] || {};
    const ideas = (T && IDEAS[T.group]) || [];
    body.innerHTML = `
      ${T ? `<section class="hp-now">
        <h3>${esc(T.name)}</h3>
        <p>${esc(T.use || T.blurb || "")}</p>
        ${ideas.length ? `<ul class="hp-ideas">${ideas.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
      </section>` : ""}
      <a class="hp-show" href="showcase.html"><div><b>Made with HUD Studio</b><span>Finished screens to see what it can do</span></div><svg viewBox="0 0 16 16"><path d="M5 11l6-6M6 5h5v5"/></svg></a>
      <section>
        <div class="hp-kicker">Get started</div>
        <ol class="hp-steps">
          <li><b>Pick a template</b><span>Each is a finished screen with its own motion.</span></li>
          <li><b>Make it yours</b><span>Type your words, drop a logo or photo.</span></li>
          <li><b>Choose the look</b><span>A dialect and a layout of screens.</span></li>
          <li><b>Export</b><span>Video, picture, screensaver or a live link.</span></li>
        </ol>
        <button class="hp-tour">Take the tour</button>
      </section>
      <section>
        <div class="hp-kicker">Questions</div>
        <div class="hp-faq">${FAQ.map(([q, a], i) => `<div class="hp-q"><button aria-expanded="false" aria-controls="hpA${i}" id="hpQ${i}"><span>${esc(q)}</span><svg viewBox="0 0 16 16"><path d="M4.5 6.5L8 10l3.5-3.5"/></svg></button><div class="hp-a" id="hpA${i}" role="region" aria-labelledby="hpQ${i}"><div><p>${esc(a)}</p></div></div></div>`).join("")}</div>
      </section>
      <section>
        <div class="hp-kicker">Shortcuts in Advanced</div>
        <dl class="hp-keys">${KEYS.map(([k, v]) => `<div><dt>${k.split(" / ").map((x) => x.split(" ").map((p) => `<kbd>${esc(p)}</kbd>`).join("")).join(" / ")}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      </section>`;
    body.querySelector(".hp-tour").onclick = () => { close(); setTimeout(() => tour(), 260); };
    body.querySelectorAll(".hp-q > button").forEach((b) => b.onclick = () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", open); b.parentElement.classList.toggle("open", open);
    });
  }

  function open() {
    if (!root.hidden && root.classList.contains("in")) return;
    clearTimeout(timer); fill(); back = document.activeElement;
    root.hidden = false; body.scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add("in"); panel.focus({ preventScroll: true }); }));
    button.setAttribute("aria-expanded", "true");
  }
  function close() {
    if (root.hidden) return;
    root.classList.remove("in"); button.setAttribute("aria-expanded", "false");
    timer = setTimeout(() => { root.hidden = true; }, 320);
    if (back && back.focus) back.focus({ preventScroll: true });
  }
  const isOpen = () => !root.hidden && root.classList.contains("in");

  button.addEventListener("click", () => (isOpen() ? close() : open()));
  root.querySelector(".hp-scrim").addEventListener("pointerdown", close);
  root.querySelector(".hp-x").addEventListener("click", close);
  addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (e.key === "Tab") { // keep focus inside the panel
      const f = [...panel.querySelectorAll("button, a[href]")]; if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    e.stopImmediatePropagation(); // studio shortcuts sleep while help is open
  }, true);
  return { open, close, isOpen };
}
