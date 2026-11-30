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

// Keyboard
addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") go(active + 1), used();
  if (e.key === "ArrowLeft") go(active - 1), used();
});
track.addEventListener("focusin", (e) => go(slides.indexOf(e.target.closest(".slide"))));
addEventListener("resize", () => go(active));

// Start on the slide named in the URL (index.html#keraton), without animating
slider.style.overflow = "hidden";
track.setAttribute("data-dragging", "");
go(slides.findIndex((s) => "#" + s.dataset.slug === location.hash));
track.offsetWidth; // apply the start position before turning transitions back on
track.removeAttribute("data-dragging");
