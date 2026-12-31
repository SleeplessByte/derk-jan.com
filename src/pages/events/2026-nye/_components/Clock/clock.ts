import { MIDNIGHT, type Slot } from "../../_menu/evening";
import { dinner } from "../Live/live";
import { countdown, shareOf, upNext } from "./reading";

/** Let the clock run, and follow the course that the host marks. */
export function setupClock() {
  const root = document.querySelector<HTMLElement>(
    '[data-component="dinner-clock"]',
  );

  if (!root) {
    return;
  }

  const value = root.querySelector<HTMLElement>(".value")!;
  const text = root.querySelector<HTMLElement>(".text")!;
  const next = root.querySelector<HTMLElement>(".next")!;
  const slots = JSON.parse(root.dataset.slots!) as Slot[];
  let course = root.dataset.course || null;

  function render() {
    const now = dinner.now();
    const { value: large, text: small } = countdown(now);
    value.textContent = large;
    text.textContent = small;
    next.textContent = upNext(now, course, slots);
    root!.style.setProperty("--share", String(shareOf(now)));
    root!.classList.toggle("--midnight", now >= MIDNIGHT.getTime());
  }

  const unsubscribe = dinner.subscribe((snapshot) => {
    if (snapshot.course !== undefined) {
      course = snapshot.course;
    }
  });

  render();
  const timer = setInterval(render, 1000);

  document.addEventListener(
    "astro:before-swap",
    () => {
      clearInterval(timer);
      unsubscribe();
    },
    { once: true },
  );
}
