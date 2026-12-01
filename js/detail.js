// Motif magnifier: a round lens over the motif image, following the pointer or keyboard focus.
// The lens holds a copy of the image, scaled up and shifted so the spot under the lens is in its middle.

const ZOOM = 2;
const lens = document.createElement("div");
lens.className = "magnifier";
lens.setAttribute("aria-hidden", "true");

function show(card, x, y) {
  const img = card.querySelector(".motif-img");
  if (lens.parentNode !== card) {
    const copy = img.cloneNode(true);
    copy.style.width = img.offsetWidth + "px";
    lens.replaceChildren(copy);
    card.append(lens);
  }
  const r = lens.offsetWidth / 2;
  lens.style.transform = `translate(${x - r}px, ${y - r}px)`;
  lens.firstChild.style.transform = `translate(${r - x * ZOOM}px, ${r - y * ZOOM}px) scale(${ZOOM})`;
}

for (const card of document.querySelectorAll(".motif")) {
  const img = card.querySelector(".motif-img");
  img.addEventListener("pointermove", (e) => {
    const box = img.getBoundingClientRect();
    show(card, e.clientX - box.left, e.clientY - box.top);
  });
  img.addEventListener("pointerleave", () => lens.remove());
  // Keyboard focus only: a mouse click also focuses the card, and the lens would then stay put
  card.addEventListener("focus", () => {
    if (card.matches(":focus-visible")) show(card, img.offsetWidth / 2, img.offsetHeight / 2);
  });
  card.addEventListener("blur", () => lens.remove());
}

// Keys: ← / → go to the previous / next era, Esc goes back to all eras (same as the home page arrows)
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const selector = { ArrowLeft: 'a[rel="prev"]', ArrowRight: 'a[rel="next"]', Escape: ".header a" }[e.key];
  const link = selector && document.querySelector(selector);
  if (link) link.click();
});
