import { navigate } from "astro:transitions/client";
import { dinner } from "../Live/live";

/** The card loads again when the course changes, and then announces it. */
let hasMoved = false;

/** Follow the course that the host marks, and let the host mark it. */
export function setupMenuCard() {
  const card = document.querySelector<HTMLElement>(
    '[data-component="menu-card"]',
  );

  if (!card) {
    return;
  }

  const shown = card.dataset.course ?? null;
  const loaded = Date.now();

  if (hasMoved) {
    hasMoved = false;
    const here = card.querySelector("[aria-current]");
    here?.scrollIntoView({ behavior: "instant", block: "start" });
    card.querySelector(".announcement")!.textContent = here
      ? `We zijn nu bij: ${here.querySelector("h2")!.textContent}`
      : "";
  }

  for (const button of card.querySelectorAll<HTMLButtonElement>(
    "[data-move]",
  )) {
    button.addEventListener("click", () => {
      button.disabled = true;
      void dinner.setCourse(button.dataset.move!).then((isDone) => {
        button.disabled = isDone;
      });
    });
  }

  const delays = card.querySelector<HTMLElement>("[data-delays]");
  const toggle = card.querySelector<HTMLElement>("#delay");

  for (const button of delays?.querySelectorAll("button") ?? []) {
    button.addEventListener("click", () => {
      const minutes = Number(button.dataset.minutes);
      // The page loads again with the new times, and then finds this by its id.
      toggle!.focus();
      void dinner.setDelay(delays!.dataset.delays!, minutes).then((isDone) => {
        if (isDone) {
          delays!.hidden = true;
          toggle!.setAttribute("aria-expanded", "false");
        }
      });
    });
  }

  for (const button of card.querySelectorAll<HTMLButtonElement>(
    "[aria-controls]",
  )) {
    const panel = document.getElementById(
      button.getAttribute("aria-controls")!,
    )!;
    button.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      button.setAttribute("aria-expanded", String(!panel.hidden));
    });
  }

  const unsubscribe = dinner.subscribe(({ course, requestedAt }) => {
    // The answer to an earlier request can be older than this page.
    if (
      hasMoved ||
      requestedAt === undefined ||
      requestedAt < loaded ||
      course === shown
    ) {
      return;
    }

    // The next answer comes soon, and loading now would remove the text.
    if (document.activeElement?.matches("input:not([type=checkbox])")) {
      return;
    }

    hasMoved = true;
    // The dishes of a secret course are not on this page, so it loads again.
    void navigate(location.pathname, { history: "replace" });
  });

  document.addEventListener("astro:before-swap", unsubscribe, { once: true });
}
