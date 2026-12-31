const KEY = "dinner-still";

/**
 * Let the visitor stop the animations that have no end.
 *
 * WCAG 2.2.2 requires this. The choice is stored, because the menu loads again
 * at every course.
 */
export function setupMotionToggle() {
  const button = document.querySelector<HTMLButtonElement>(
    '[data-component="dinner-motion-toggle"]',
  );

  if (!button) {
    return;
  }

  function render(isStill: boolean) {
    document.documentElement.classList.toggle("--still", isStill);
    button!.textContent = isStill
      ? "Zet de animaties aan"
      : "Zet de animaties stil";
  }

  render(localStorage.getItem(KEY) === "yes");
  button.addEventListener("click", () => {
    const isStill = !document.documentElement.classList.contains("--still");
    localStorage.setItem(KEY, isStill ? "yes" : "no");
    render(isStill);
  });
}
