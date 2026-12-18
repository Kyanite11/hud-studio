// The page's entry. A first visit gets the welcome screen straight away: it
// needs nothing from the studio, so it's up before the studio is even read.
// The studio then starts behind it once the entrance has played, because
// starting WebGL is one long call that would make the animation stutter.
// Everyone else goes straight to the studio. The theme and view are already
// set by the small script in index.html's head.
import { openWelcome } from "./welcome.js";

let app = null;
const load = () => (app ||= import("./app.js"));

// index.html's head decided this, so the page could open already dimmed
if (document.documentElement.classList.contains("greeting")) {
  let begun = false;
  const begin = (tour) => { begun = true; load().then((a) => a.begin(tour)); };
  openWelcome({ start: () => begin(false), tour: () => begin(true) })
    .then(load).then((a) => { if (!begun) a.hold(); });
} else load();
