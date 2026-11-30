// Home slider, two views (body[data-view]):
//   "full": the active era's image fills the screen. Clicking it opens the era page.
//   "row":  every era as a row of cards. Drag, wheel or arrow keys glide it; clicking a card grows it to full screen.
// Starting to move switches to the row. The switch between views is a View Transition, so the image morphs.
// In the row, `target` is where it should be and `x` eases toward it every frame; the card nearest the middle is active.

const body = document.body;
const slider = document.querySelector(".slider");
const track = document.querySelector(".slider-track");
const slides = [...track.children];
const images = slides.map((s) => s.querySelector("img"));
const full = document.querySelector(".slider-full");
const fullImg = full.querySelector("img");
const caption = document.querySelector(".slider-caption");
const counter = document.querySelector(".header-counter");
const ruler = document.querySelector(".ruler");
const rulerYear = document.querySelector(".ruler-year");
const FIRST_YEAR = 1290;
const LAST_YEAR = 2010;
const EASE = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0.08; // share of the gap closed per frame

let x = 0;
let target = 0;
let active = -1;
let mids = []; // centre of each card inside the track, in px

const pad = (n) => String(n).padStart(2, "0");
const view = () => body.dataset.view;

// Track position that puts card n in the middle of the screen
const centre = (n) => innerWidth / 2 - mids[n];
const clampX = (px) => Math.max(centre(slides.length - 1), Math.min(centre(0), px));

// Card whose centred position is closest to px
const nearest = (px) =>
  slides.reduce((best, _, k) => (Math.abs(centre(k) - px) < Math.abs(centre(best) - px) ? k : best), 0);

const go = (n) => (target = centre(Math.max(0, Math.min(slides.length - 1, n))));

function measure() {
  mids = slides.map((s) => s.offsetLeft + s.offsetWidth / 2);
}

// One element at a time carries the hero's view-transition-name: the full image, or the active card in the row.
// The era page hero has the same name, so opening or leaving an era morphs too.
function nameHero() {
  const name = "hero-" + slides[active].dataset.slug;
  slides.forEach((s, k) => (s.firstElementChild.style.viewTransitionName = view() === "row" && k === active ? name : "none"));
  full.style.viewTransitionName = view() === "full" ? name : "none";
}

function setView(next, alsoDo = () => {}) {
  if (next === view()) return;
  const update = () => {
    body.dataset.view = next;
    alsoDo();
    nameHero();
  };
  document.documentElement.dataset.vt = next; // lets CSS time each direction
  if (document.startViewTransition) document.startViewTransition(update);
  else update();
}

function setActive(n) {
  if (n === active) return;
  const first = active === -1;
  active = n;
  const slide = slides[n];
  slides.forEach((s) => s.toggleAttribute("data-active", s === slide));

  full.href = slide.getAttribute("href");
  fullImg.src = images[n].getAttribute("src");
  full.setAttribute("aria-label", "Open " + slide.querySelector(".slide-title").textContent);
  nameHero();

  body.dataset.era = slide.dataset.slug;
  counter.textContent = `${pad(n + 1)} / ${pad(slides.length)}`;
  rulerYear.textContent = slide.dataset.year;
  ruler.style.setProperty("--p", (slide.dataset.year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR));
  history.replaceState(null, "", "#" + slide.dataset.slug);

  caption.replaceChildren(...slide.querySelector(".slide-text").cloneNode(true).children);
  if (first) return; // the intro fades the first caption in
  caption.animate([{ opacity: 0, transform: "translateY(1rem)" }, { opacity: 1, transform: "none" }], {
    duration: 600,
    easing: "cubic-bezier(0.16, 1, 0.3, 1)",
  });
}

// Grow card n to full screen; the row re-centres on it behind the photo
function expand(n) {
  setActive(n);
  setView("full", () => {
    x = target = centre(n);
    track.style.transform = `translate3d(${x}px, 0, 0)`;
  });
}

// Every frame: ease toward the target, move the row, slide each image a little (parallax)
function frame() {
  x += (target - x) * EASE;
  track.style.transform = `translate3d(${x}px, 0, 0)`;
  mids.forEach((mid, k) => {
    const offset = (mid + x - innerWidth / 2) / innerWidth; // 0 in the middle, about ±1 at the edges
    images[k].style.transform = `translateX(${offset * -10}%)`;
  });
  if (view() === "row") setActive(nearest(x));
  requestAnimationFrame(frame);
}

// Hide the nav hint after the first drag, wheel or key press
const used = () => body.setAttribute("data-used", "");

// Year ruler ticks, one per decade; centuries are major
const ticks = document.querySelector(".ruler-ticks");
for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 10) {
  ticks.insertAdjacentHTML("beforeend", year % 100 ? "<i></i>" : '<i class="major"></i>');
}

// Drag (in either view): the row follows the pointer, then glides on by the release speed
let startX = null;
let startTarget, lastX, lastT, speed, dragged;

slider.addEventListener("pointerdown", (e) => {
  startX = lastX = e.clientX;
  lastT = e.timeStamp;
  startTarget = target;
  speed = 0;
  dragged = false;
});

slider.addEventListener("pointermove", (e) => {
  if (startX === null) return;
  const dx = e.clientX - startX;
  if (!dragged && Math.abs(dx) > 5) {
    dragged = true;
    slider.setPointerCapture(e.pointerId); // only now, so plain clicks still reach the links
    body.setAttribute("data-dragging", "");
    used();
    setView("row");
  }
  if (!dragged) return;
  speed = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastT); // px per ms
  lastX = e.clientX;
  lastT = e.timeStamp;
  target = startTarget + dx;
});

function release() {
  if (startX === null) return;
  startX = null;
  body.removeAttribute("data-dragging");
  if (dragged) target = clampX(target + Math.max(-3, Math.min(3, speed)) * 400);
}
slider.addEventListener("pointerup", release);
slider.addEventListener("pointercancel", release);
slider.addEventListener("dragstart", (e) => e.preventDefault());

// A drag is not a click. Clicking a card grows it to full screen; clicking the full image follows its link.
slider.addEventListener("click", (e) => {
  if (dragged && e.detail > 0) return e.preventDefault(); // detail is 0 for Enter key "clicks"
  const slide = e.target.closest(".slide");
  if (!slide) return;
  e.preventDefault();
  expand(slides.indexOf(slide));
});

// Wheel / trackpad glides the row
addEventListener(
  "wheel",
  (e) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    setView("row");
    target = clampX(target - delta);
    used();
  },
  { passive: true },
);

// Keyboard: arrows step through the row, Enter on a card grows it (via the click handler)
addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  setView("row");
  go(nearest(target) + step);
  used();
});
// Tab to a card brings it to the middle. Keyboard focus only: a mouse click also focuses the link.
track.addEventListener("focusin", (e) => {
  slider.scrollLeft = 0; // focusing must not scroll the container itself
  if (!e.target.matches(":focus-visible")) return;
  setView("row");
  go(slides.indexOf(e.target.closest(".slide")));
});
addEventListener("resize", () => {
  measure();
  x = target = centre(active);
});

// Start. Coming back from an era page (index.html#keraton) opens straight on its full image;
// a fresh visit plays the intro: cards gather into the row, then the first one grows to full screen.
const start = Math.max(0, slides.findIndex((s) => "#" + s.dataset.slug === location.hash));
const fresh = !location.hash;
body.style.transition = "none"; // switch to the era theme without its fade, then turn the fade back on
requestAnimationFrame(() => requestAnimationFrame(() => (body.style.transition = "")));
body.setAttribute("data-js", "");
body.dataset.view = fresh ? "row" : "full";
slider.style.overflow = "hidden";
measure();
x = target = centre(start);
setActive(start);
frame();

if (fresh) {
  body.dataset.intro = "wait";
  slides.forEach((s, k) => s.style.setProperty("--i", k));
  const ready = Promise.all(images.slice(0, 4).map((img) => img.decode().catch(() => {})));
  const timeout = new Promise((done) => setTimeout(done, 2000));
  Promise.race([ready, timeout]).then(() => {
    body.dataset.intro = "play";
    setTimeout(() => body.hasAttribute("data-used") || expand(active), 1800);
  });
}

// Custom cursor (mouse and pen only): "Open" on the full image, "Drag" over the row
const cursor = document.querySelector(".cursor");
if (matchMedia("(pointer: fine)").matches) {
  addEventListener("pointermove", (e) => {
    body.setAttribute("data-cursor", "");
    cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    cursor.dataset.state = e.target.closest(".slider-full") ? "open" : e.target.closest(".slider-track") ? "drag" : "";
  });
}
