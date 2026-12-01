// Home slider: a row of cards you drag, wheel or key through.
// `target` is where the row should be; every frame `x` eases toward it, which gives the smooth feel.
// The card closest to the middle is the active one.

const slider = document.querySelector(".slider");
const track = document.querySelector(".slider-track");
const slides = [...track.children];
const images = slides.map((s) => s.querySelector("img"));
const caption = document.querySelector(".slider-caption");
const counter = document.querySelector(".header-counter");
const ruler = document.querySelector(".ruler");
const rulerYear = document.querySelector(".ruler-year");
const cursor = document.querySelector(".cursor");
const FIRST_YEAR = 1290;
const LAST_YEAR = 2010;
const EASE = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0.1; // share of the gap closed per frame

let x = 0;
let target = 0;
let active = -1;
let mids = []; // centre of each card inside the track, in px
let pointer = null; // last mouse position, for the custom cursor

const pad = (n) => String(n).padStart(2, "0");
const clampIndex = (n) => Math.max(0, Math.min(slides.length - 1, n));

// Track position that puts card n in the middle of the screen
const centre = (n) => innerWidth / 2 - mids[n];

// Card whose centred position is closest to px
const nearest = (px) =>
  slides.reduce((best, _, k) => (Math.abs(centre(k) - px) < Math.abs(centre(best) - px) ? k : best), 0);

const go = (n) => (target = centre(clampIndex(n)));

function measure() {
  mids = slides.map((s) => s.offsetLeft + s.offsetWidth / 2);
}

function setActive(n) {
  if (n === active) return;
  const first = active === -1;
  active = n;
  const slide = slides[n];
  // Only the active card is in the Tab order; the arrow keys move between cards
  slides.forEach((s, k) => {
    s.toggleAttribute("data-active", s === slide);
    s.tabIndex = s === slide ? 0 : -1;
    markers[k].toggleAttribute("aria-current", s === slide);
  });

  document.body.dataset.era = slide.dataset.slug;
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

// Every frame: ease toward the target, move the row, slide each image a little (parallax)
function frame() {
  x += (target - x) * EASE;
  track.style.transform = `translate3d(${x}px, 0, 0)`;
  mids.forEach((mid, k) => {
    const offset = (mid + x - innerWidth / 2) / innerWidth; // 0 in the middle, about ±1 at the edges
    images[k].style.transform = `translateX(${offset * -10}%)`;
  });
  setActive(nearest(x));
  updateCursor(); // the row may have moved under a still mouse
  requestAnimationFrame(frame);
}

// Hide the nav hint after the first drag, wheel or key press
const used = () => document.body.setAttribute("data-used", "");

// Year ruler ticks, one per decade; centuries are major
const ticks = document.querySelector(".ruler-ticks");
for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 10) {
  ticks.insertAdjacentHTML("beforeend", year % 100 ? '<i aria-hidden="true"></i>' : '<i class="major" aria-hidden="true"></i>');
}

// One marker per era on the ruler, at its year; clicking it brings that card to the middle
const markers = slides.map((slide, k) => {
  const marker = document.createElement("button");
  marker.className = "ruler-era";
  marker.style.left = `${((slide.dataset.year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR)) * 100}%`;
  marker.setAttribute("aria-label", `${slide.querySelector(".slide-title").textContent}, ${slide.dataset.year}`);
  marker.addEventListener("click", () => {
    go(k);
    used();
  });
  document.querySelector(".ruler-eras").append(marker);
  return marker;
});

// Drag: the row follows the pointer, then is thrown by the release speed and snaps to a card
let startX = null;
let startTarget, lastX, lastT, speed, dragged;

track.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0) return; // first finger / left button only
  startX = lastX = e.clientX;
  lastT = e.timeStamp;
  startTarget = target;
  speed = 0;
  dragged = false;
});

track.addEventListener("pointermove", (e) => {
  if (startX === null || !e.isPrimary) return;
  const dx = e.clientX - startX;
  if (!dragged && Math.abs(dx) > 5) {
    dragged = true;
    track.setPointerCapture(e.pointerId); // only now, so plain clicks still reach the link
    document.body.setAttribute("data-dragging", "");
    used();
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
  document.body.removeAttribute("data-dragging");
  if (dragged) go(nearest(target + speed * 300));
}
// Listen on the window: the button can be released anywhere, even before a drag has started
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
track.addEventListener("dragstart", (e) => e.preventDefault());

// A drag is not a click; clicking a side card brings it to the middle instead of opening it
track.addEventListener("click", (e) => {
  const slide = e.target.closest(".slide");
  const afterDrag = dragged && e.detail > 0; // detail is 0 for Enter key "clicks"
  if (afterDrag || slide !== slides[active]) {
    e.preventDefault();
    if (slide && !afterDrag) go(slides.indexOf(slide));
  }
});

// Wheel / trackpad scrolls freely, then snaps to a card once it stops
let snapTimer;
addEventListener(
  "wheel",
  (e) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    target = Math.max(centre(slides.length - 1), Math.min(centre(0), target - delta));
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => go(nearest(target)), 150);
    used();
  },
  { passive: true },
);

// Keyboard: arrows step one card, Home / End jump to the ends. Focus follows the row.
addEventListener("keydown", (e) => {
  const from = nearest(target);
  const n = { ArrowRight: from + 1, ArrowLeft: from - 1, Home: 0, End: slides.length - 1 }[e.key];
  if (n === undefined) return;
  e.preventDefault();
  go(n);
  used();
  if (track.contains(document.activeElement)) slides[clampIndex(n)].focus({ preventScroll: true });
});
// Tab to a card brings it to the middle. Keyboard focus only: a mouse click also focuses
// the link, and must not make a side card active before the click handler sees it.
track.addEventListener("focusin", (e) => {
  if (e.target.matches(":focus-visible")) go(slides.indexOf(e.target.closest(".slide")));
});
// Keep the same card in the middle when the window changes size
addEventListener("resize", () => {
  measure();
  x = target = centre(active);
});

// Fresh visit (no #era in the URL): play the intro once the first images are ready
if (!location.hash) {
  document.body.dataset.intro = "wait";
  slides.forEach((s, k) => s.style.setProperty("--i", k));
  const ready = Promise.all(images.slice(0, 4).map((img) => img.decode().catch(() => {})));
  const timeout = new Promise((done) => setTimeout(done, 2000));
  Promise.race([ready, timeout]).then(() => (document.body.dataset.intro = "play"));
}

// Start on the card named in the URL (index.html#keraton), already in place.
// The theme is switched without its fade, which is turned back on after the first frames.
document.body.style.transition = "none";
requestAnimationFrame(() => requestAnimationFrame(() => (document.body.style.transition = "")));
document.body.setAttribute("data-js", "");
// Clip only the sides, and not as a scroll box: the intro cards fly in from above and below,
// focus rings stay whole, and focusing a card can never scroll the row behind the script's back
slider.style.overflow = "clip visible";
measure();
x = target = centre(Math.max(0, slides.findIndex((s) => "#" + s.dataset.slug === location.hash)));
frame();

// Custom cursor (mouse and pen only): a dot, "Drag" over the row, "Open" over the active card
function updateCursor() {
  if (!pointer) return;
  cursor.style.transform = `translate(${pointer.x}px, ${pointer.y}px)`;
  const el = document.elementFromPoint(pointer.x, pointer.y);
  const slide = el?.closest(".slide");
  cursor.dataset.state = slide?.hasAttribute("data-active") ? "open" : el?.closest(".slider-track") ? "drag" : "";
}
if (matchMedia("(pointer: fine)").matches) {
  addEventListener("pointermove", (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    document.body.setAttribute("data-cursor", "");
    updateCursor();
  });
  // Hide it when the mouse leaves the window
  document.documentElement.addEventListener("pointerleave", () => {
    pointer = null;
    document.body.removeAttribute("data-cursor");
  });
}
