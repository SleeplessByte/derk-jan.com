import { fill } from "../i18n/fill";
import {
  formatTimeLeft,
  isFinished,
  timerStore,
  watchTimers,
  type TimerData,
  type TimerStore,
} from "../timers";

export interface TimerMessages {
  start: string;
  running: string;
  paused: string;
  left: string;
}

/** Give the times in the steps a button, on a page with a timer bar. */
export async function setupTimers() {
  const elements = document.querySelectorAll<HTMLElement>(
    '[data-component="timer"]',
  );

  if (
    !elements.length ||
    !document.querySelector('[data-component="timer-bar"]')
  ) {
    return;
  }

  const store = await timerStore;
  const renders = [...elements].map((element) => setupTimer(element, store));

  watchTimers(store, ({ timers }) => {
    const now = store.now();
    for (const render of renders) {
      render(timers, now);
    }
  });
}

function setupTimer(element: HTMLElement, store: TimerStore) {
  const button = element.querySelector("button")!;
  const time = button.querySelector(".time")!;
  const name = button.querySelector(".name")!;
  const text = element.querySelector<HTMLElement>(".text")!;
  const messages = JSON.parse(element.dataset.messages!) as TimerMessages;
  const label = element.dataset.label!;
  const { seconds, until } = element.dataset;
  const dish =
    element.closest<HTMLElement>("[data-dish]")?.dataset.dish || null;
  let current: TimerData | undefined;

  button.addEventListener("click", () => {
    if (current?.endsAt === null) {
      void store.resume(current.id);
    } else if (current && until) {
      // After a pause it would end too late.
      void store.stop(current);
    } else if (current) {
      void store.pause(current.id);
    } else {
      // The store makes sure that two taps start one timer.
      void store.start({
        label,
        dish,
        seconds: until
          ? Math.ceil((Number(until) - store.now()) / 1000)
          : Number(seconds),
      });
    }
  });

  return (timers: TimerData[], now: number) => {
    // A finished one can start again from here.
    current = timers.find(
      (timer) =>
        timer.label === label && timer.dish === dish && !isFinished(timer, now),
    );
    const isPaused = current?.endsAt === null;
    const hasPassed = until !== undefined && Number(until) <= now;
    const usual = text.textContent.trim();
    let shown = usual;
    let action = messages.start;

    if (current) {
      const left = formatTimeLeft(current, now);
      // "Begin om 0:45:00" would read as a time of the clock.
      shown = until ? fill(messages.left, { until: usual, time: left }) : left;
      action = isPaused ? messages.paused : messages.running;
    }

    button.hidden = !current && hasPassed;
    text.hidden = !button.hidden;
    button.classList.toggle("--running", current !== undefined && !isPaused);
    button.classList.toggle("--paused", isPaused);
    // A time that changes every second is not a good name for a button.
    time.ariaHidden = current ? "true" : null;

    if (time.textContent !== shown) {
      time.textContent = shown;
    }

    if (name.textContent !== action) {
      name.textContent = action;
    }
  };
}
