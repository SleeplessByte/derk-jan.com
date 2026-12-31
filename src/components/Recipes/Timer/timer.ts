import {
  formatClock,
  formatTimeLeft,
  isFinished,
  SHOW_TIMER,
  timerStore,
  watchTimers,
  type TimerData,
  type TimerStore,
} from "../timers";

export interface TimerMessages {
  start: string;
  running: string;
  paused: string;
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
  const clock = button.querySelector(".clock")!;
  const name = button.querySelector(".name")!;
  const messages = JSON.parse(element.dataset.messages!) as TimerMessages;
  const label = element.dataset.label!;
  const { seconds, until } = element.dataset;
  const dish =
    element.closest<HTMLElement>("[data-dish]")?.dataset.dish || null;
  let current: TimerData | undefined;

  button.hidden = false;
  button.addEventListener("click", () => {
    if (current) {
      document.dispatchEvent(
        new CustomEvent(SHOW_TIMER, { detail: current.id }),
      );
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
    let time = seconds ? formatClock(Number(seconds)) : "";
    let text = messages.start;

    if (current) {
      time = formatTimeLeft(current, now);
      text = isPaused ? messages.paused : messages.running;
    }

    button.hidden = !current && until !== undefined && Number(until) <= now;
    button.classList.toggle("--running", current !== undefined && !isPaused);
    button.classList.toggle("--paused", isPaused);

    if (clock.textContent !== time) {
      clock.textContent = time;
    }

    if (name.textContent !== text) {
      name.textContent = text;
    }
  };
}
