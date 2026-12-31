import type { Messages } from "../i18n";
import { fill } from "../i18n/fill";

interface Progress {
  isOn: boolean;
  /** The index of the step, or the number of steps when all are done. */
  current: number;
  done: number[];
}

let isOn = false;

/**
 * Check whether a cook reads along, also without touching the screen.
 *
 * @returns whether the cooking mode is on
 */
export const isCooking = () => isOn;

export function setupCookingMode() {
  const root = document.querySelector<HTMLElement>(
    '[data-component="cooking-mode"]',
  );

  // The router fires page-load on every page, and only recipes have steps.
  if (!root) {
    return;
  }

  const find = <Found extends Element>(selector: string) =>
    root.querySelector<Found>(selector)!;
  const messages = JSON.parse(root.dataset.messages!) as Messages["cooking"];
  const toggle = find<HTMLInputElement>(".switch input");
  const controls = find<HTMLElement>(".controls");
  const position = find(".position");
  const asleep = find<HTMLElement>(".asleep");
  const previous = find<HTMLButtonElement>(".previous");
  const next = find<HTMLButtonElement>(".next");
  const steps = [
    ...find(".steps ol").querySelectorAll<HTMLElement>(":scope > li"),
  ];
  const mark = find<HTMLTemplateElement>("template").content;
  const key = `cooking-mode:${root.dataset.dish}`;
  const saved = sessionStorage.getItem(key);
  const progress: Progress = saved
    ? (JSON.parse(saved) as Progress)
    : { isOn: false, current: 0, done: [] };
  // A new version of the recipe can have fewer steps.
  progress.current = Math.min(progress.current, steps.length);

  const screen = keepScreenOn((isAwake) => {
    asleep.hidden = isAwake;
  });

  function render() {
    isOn = progress.isOn;
    root!.classList.toggle("--on", isOn);
    toggle.checked = isOn;
    controls.hidden = !isOn;

    for (const [index, step] of steps.entries()) {
      const isDone = isOn && progress.done.includes(index);
      const shown = step.querySelector(":scope > .cooking-mode-mark");

      if (isDone && !shown) {
        step.prepend(document.importNode(mark, true));
      } else if (!isDone) {
        shown?.remove();
      }

      if (isOn && index === progress.current) {
        step.setAttribute("aria-current", "step");
      } else {
        step.removeAttribute("aria-current");
      }
    }

    const isFinished = progress.current === steps.length;
    position.textContent = isFinished
      ? messages.finished
      : fill(messages.progress, {
          step: progress.current + 1,
          count: steps.length,
        });
    previous.disabled = progress.current === 0;
    next.disabled = isFinished;
    next.textContent =
      progress.current >= steps.length - 1 ? messages.last : messages.next;
    screen.set(isOn);
  }

  function save() {
    sessionStorage.setItem(key, JSON.stringify(progress));
    render();
  }

  function goTo(index: number, done = progress.done) {
    progress.current = index;
    progress.done = done.filter((step) => step !== index);
    save();
    steps[index]?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  toggle.addEventListener("change", () => {
    progress.isOn = toggle.checked;
    save();
  });
  previous.addEventListener("click", () => {
    goTo(progress.current - 1);

    if (previous.disabled) {
      next.focus({ preventScroll: true });
    }
  });
  next.addEventListener("click", () => {
    goTo(progress.current + 1, [...progress.done, progress.current]);

    if (next.disabled) {
      previous.focus({ preventScroll: true });
    }
  });

  // An extra next to the two buttons, which also work with a keyboard.
  for (const [index, step] of steps.entries()) {
    step.addEventListener("click", (event) => {
      const isControl = (event.target as Element).closest("button, a");

      if (progress.isOn && index !== progress.current && !isControl) {
        goTo(index);
      }
    });
  }

  find<HTMLElement>(".switch").hidden = false;
  render();
  document.addEventListener(
    "astro:before-swap",
    () => {
      isOn = false;
      screen.stop();
    },
    { once: true },
  );
}

/**
 * Keep the screen on, where the browser can do that.
 *
 * The Screen Wake Lock API is not widely available yet, and the request can fail
 * when the battery is low.
 *
 * @param onChange called with whether the screen stays on
 * @returns functions to request the lock, and to release it for good
 */
function keepScreenOn(onChange: (isAwake: boolean) => void) {
  let shouldStayOn = false;
  let isRequesting = false;
  let lock: WakeLockSentinel | undefined;

  async function update() {
    if (!("wakeLock" in navigator) || isRequesting) {
      return;
    }

    if (!shouldStayOn) {
      await lock?.release();
      return;
    }

    if (lock || document.hidden) {
      return;
    }

    isRequesting = true;
    const received = await navigator.wakeLock
      .request("screen")
      .catch(() => undefined);
    isRequesting = false;

    if (!received) {
      return;
    }

    lock = received;
    onChange(true);
    // The browser also releases the lock when the page is hidden.
    lock.addEventListener("release", () => {
      lock = undefined;
      onChange(false);
    });

    if (!shouldStayOn) {
      await lock.release();
    }
  }

  const onVisible = () => void update();
  document.addEventListener("visibilitychange", onVisible);

  return {
    set(value: boolean) {
      shouldStayOn = value;
      void update();
    },
    stop() {
      shouldStayOn = false;
      document.removeEventListener("visibilitychange", onVisible);
      void update();
    },
  };
}
