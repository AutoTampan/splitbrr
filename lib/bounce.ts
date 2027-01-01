/** A small bounce in answer to a tap. Wide things need less of it: `by` is how much they grow. Run from the tap itself, so it never plays when a screen opens. */
export function bounce(element: HTMLElement, by = 0.16) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate(
    [{ scale: 1 - by * 1.25 }, { scale: 1 + by, offset: 0.45 }, { scale: 1 - by / 4, offset: 0.75 }, { scale: 1 }],
    {
      duration: 320,
      easing: "ease-out",
    },
  );
}
