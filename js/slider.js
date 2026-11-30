// Home slider. One slide is active at a time; go(n) moves everything to slide n.

const slider = document.querySelector(".slider");
const track = document.querySelector(".slider-track");
const slides = [...track.children];
const counter = document.querySelector(".header-counter");
const ruler = document.querySelector(".ruler");
const rulerYear = document.querySelector(".ruler-year");
const FIRST_YEAR = 1290;
const LAST_YEAR = 2010;

let active = 0;
let x = 0; // current track position in px

const pad = (n) => String(n).padStart(2, "0");

// Track position that puts slide n in the middle of the screen
const centre = (n) => innerWidth / 2 - slides[n].offsetLeft - slides[n].offsetWidth / 2;

function move(px) {
  x = px;
  track.style.transform = `translate3d(${x}px, 0, 0)`;
}

function go(n) {
  active = Math.max(0, Math.min(slides.length - 1, n));
  const slide = slides[active];

  move(centre(active));
  slider.scrollLeft = 0; // focusing a slide must not scroll the container
  slides.forEach((s) => s.toggleAttribute("data-active", s === slide));

  document.body.dataset.era = slide.dataset.slug;
  counter.textContent = `${pad(active + 1)} / ${pad(slides.length)}`;
  rulerYear.textContent = slide.dataset.year;
  ruler.style.setProperty("--p", (slide.dataset.year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR));
  history.replaceState(null, "", "#" + slide.dataset.slug);
}

// Hide the nav hint after the first drag, wheel or key press
const used = () => document.body.setAttribute("data-used", "");

// Year ruler ticks, one per decade; centuries are major
const ticks = document.querySelector(".ruler-ticks");
for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 10) {
  ticks.insertAdjacentHTML("beforeend", year % 100 ? "<i></i>" : '<i class="major"></i>');
}

// Slide whose centred position is closest to px
const nearest = (px) =>
  slides.reduce((best, _, k) => (Math.abs(centre(k) - px) < Math.abs(centre(best) - px) ? k : best), 0);

// Drag: follow the pointer 1:1, then throw by the release speed and snap
let startX = null;
let startPos, lastX, lastT, speed, dragged;

track.addEventListener("pointerdown", (e) => {
  startX = lastX = e.clientX;
  lastT = e.timeStamp;
  startPos = x;
  speed = 0;
  dragged = false;
});

track.addEventListener("pointermove", (e) => {
  if (startX === null) return;
  const dx = e.clientX - startX;
  if (!dragged && Math.abs(dx) > 5) {
    dragged = true;
    track.setPointerCapture(e.pointerId); // only now, so plain clicks still reach the link
    track.setAttribute("data-dragging", "");
    used();
  }
  if (!dragged) return;
  speed = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastT); // px per ms
  lastX = e.clientX;
  lastT = e.timeStamp;
  move(startPos + dx);
});

function release() {
  if (startX === null) return;
  startX = null;
  track.removeAttribute("data-dragging");
  if (dragged) go(nearest(x + speed * 200));
}
track.addEventListener("pointerup", release);
track.addEventListener("pointercancel", release);
track.addEventListener("dragstart", (e) => e.preventDefault());

// A drag is not a click; clicking a side slide brings it to the middle instead of opening it
track.addEventListener("click", (e) => {
  const slide = e.target.closest(".slide");
  const afterDrag = dragged && e.detail > 0; // detail is 0 for Enter key "clicks"
  if (afterDrag || slide !== slides[active]) {
    e.preventDefault();
    if (slide && !afterDrag) go(slides.indexOf(slide));
  }
});

// Wheel / trackpad: one slide per gesture
// Note: fixed 600ms lock; a long trackpad fling may still skip two slides
let wheelLock = 0;
addEventListener(
  "wheel",
  (e) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 10 || e.timeStamp < wheelLock) return;
    wheelLock = e.timeStamp + 600;
    go(active + Math.sign(delta));
    used();
  },
  { passive: true },
);

// Keyboard
addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") go(active + 1), used();
  if (e.key === "ArrowLeft") go(active - 1), used();
});
// Tab to a slide brings it to the middle. Keyboard focus only: a mouse click also focuses
// the link, and must not make a side slide active before the click handler sees it.
track.addEventListener("focusin", (e) => {
  if (e.target.matches(":focus-visible")) go(slides.indexOf(e.target.closest(".slide")));
});
addEventListener("resize", () => go(active));

// Start on the slide named in the URL (index.html#keraton), without animating
slider.style.overflow = "hidden";
track.setAttribute("data-dragging", "");
go(slides.findIndex((s) => "#" + s.dataset.slug === location.hash));
track.offsetWidth; // apply the start position before turning transitions back on
track.removeAttribute("data-dragging");

// Custom cursor (mouse and pen only)
const cursor = document.querySelector(".cursor");
if (matchMedia("(pointer: fine)").matches) {
  addEventListener("pointermove", (e) => {
    document.body.setAttribute("data-cursor", "");
    cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    const slide = e.target.closest(".slide");
    cursor.dataset.state = slide?.hasAttribute("data-active") ? "open" : e.target.closest(".slider-track") ? "drag" : "";
  });
}
