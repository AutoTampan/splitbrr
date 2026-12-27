/** A small bounce in answer to a tap. Run from the tap itself, so it never plays when a screen opens. */
export function bounce(element: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{ scale: 0.8 }, { scale: 1.16, offset: 0.45 }, { scale: 0.96, offset: 0.75 }, { scale: 1 }], {
    duration: 320,
    easing: "ease-out",
  });
}
