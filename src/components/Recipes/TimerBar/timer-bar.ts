import type { Messages } from "../i18n";
import { fill } from "../i18n/fill";
import {
  formatClock,
  formatTimeLeft,
  isFinished,
  SHOW_TIMER,
  timeLeft,
  timerStore,
  watchTimers,
  type TimerData,
  type TimersSnapshot,
  type TimerStore,
} from "../timers";
import { isSoundAllowed, silence, turnOff, updateAlarm } from "./alarm";
import { describeChanges } from "./announcements";

const CONFIRM_FOR = 4_000;

// These stay when the router opens the next page.
let isExpanded = false;
let announced: TimerData[] | undefined;

export async function setupTimerBar() {
  const root = document.querySelector<HTMLElement>(
    '[data-component="timer-bar"]',
  );

  // The router fires page-load on every page, also on one without timers.
  if (!root) {
    turnOff();
    announced = undefined;
    return;
  }

  start(root, await timerStore);
}

function start(root: HTMLElement, store: TimerStore) {
  const find = <Found extends HTMLElement>(selector: string) =>
    root.querySelector<Found>(selector)!;
  const messages = JSON.parse(root.dataset.messages!) as Messages["timer"];
  const template = root.querySelector("template")!;
  const panel = find(".panel");
  const sound = find(".sound");
  const connection = find(".connection");
  const list = find(".timers");
  const form = find<HTMLFormElement>("form");
  const labelField = find<HTMLInputElement>("#timer-bar-label");
  const minutesField = find<HTMLInputElement>("#timer-bar-minutes");
  const problem = find(".problem");
  const next = find(".next");
  const nextPause = find(".next > .pause");
  const toggle = find(".expand");
  const changes = find(".changes");
  const finished = find(".finished");

  const title = document.title;
  const rows = new Map<number, ReturnType<typeof createRow>>();
  let latest: TimersSnapshot;
  /** The timer in the collapsed bar. */
  let first: TimerData | undefined;
  let pausedInSummary: number | undefined;

  function render(snapshot: TimersSnapshot) {
    latest = snapshot;
    const now = store.now();
    const { ringing, started } = updateAlarm(snapshot, now);
    // The first to end is on top, and the paused ones are below.
    const timers = snapshot.timers.toSorted(
      (a, b) => (a.endsAt ?? Infinity) - (b.endsAt ?? Infinity) || a.id - b.id,
    );

    renderRows(timers, ringing, now);
    renderSummary(timers, now);
    setHidden(form, !isExpanded);
    setHidden(sound, isSoundAllowed() || !timers.some(({ endsAt }) => endsAt));
    setText(
      connection,
      snapshot.status === "reconnecting" || snapshot.status === "paused"
        ? messages.connection[snapshot.status]
        : "",
    );
    announce(snapshot, started, now);

    const loudest = timers.find(({ id }) => ringing.has(id));
    const newTitle = loudest
      ? `${messages.finishedState}: ${loudest.label} · ${title}`
      : title;

    if (document.title !== newTitle) {
      document.title = newTitle;
    }
  }

  function renderRows(timers: TimerData[], ringing: Set<number>, now: number) {
    const focused = document.activeElement;
    const ids = new Set(timers.map(({ id }) => id));

    for (const [id, row] of rows) {
      if (!ids.has(id)) {
        row.element.remove();
        rows.delete(id);
      }
    }

    for (const [index, timer] of timers.entries()) {
      let row = rows.get(timer.id);

      if (!row) {
        row = createRow(timer);
        rows.set(timer.id, row);
      }

      row.render(timer, ringing.has(timer.id), now);
      // An alarm must be easy to stop, also when the bar is collapsed.
      setHidden(row.element, !isExpanded && !isFinished(timer, now));

      if (list.children[index] !== row.element) {
        list.insertBefore(row.element, list.children[index] ?? null);
      }
    }

    // An element loses the focus when it moves or goes away.
    if (
      focused instanceof HTMLElement &&
      document.activeElement !== focused &&
      focused !== document.body
    ) {
      const target = focused.isConnected ? focused : toggle;
      target.focus({ preventScroll: true });
    }
  }

  function renderSummary(timers: TimerData[], now: number) {
    // The finished ones always have a row of their own.
    const active = timers.filter((timer) => !isFinished(timer, now));
    // A second tap on the same place must not pause another timer.
    first =
      active.find(
        ({ id, endsAt }) => id === pausedInSummary && endsAt === null,
      ) ?? active[0];
    setHidden(next, isExpanded || !first);

    if (first) {
      renderTimer(next, next.querySelector(".clock")!, first, now);
    }

    let text = messages.form.legend;

    if (isExpanded) {
      text = messages.collapse;
    } else if (timers.length) {
      text = fill(messages.expand, { count: timers.length });
    }

    setText(toggle, text);
    toggle.setAttribute("aria-expanded", String(isExpanded));
  }

  function renderTimer(
    element: HTMLElement,
    clock: Element,
    timer: TimerData,
    now: number,
  ) {
    const isDone = isFinished(timer, now);
    const isPaused = timer.endsAt === null;
    const pause = element.querySelector<HTMLElement>(".pause")!;
    let state = "";

    if (isDone) {
      const since = Math.floor(-timeLeft(timer, now) / 1000);
      state = fill(messages.since, { time: formatClock(since) });
    } else if (isPaused) {
      state = messages.pausedState;
    }

    setText(
      clock,
      isDone ? messages.finishedState : formatTimeLeft(timer, now),
    );
    setText(element.querySelector(".name")!, timer.label);
    setText(element.querySelector(".state")!, state);
    setHidden(pause, isDone);
    setText(
      pause.querySelector(".pausing > title")!,
      fill(messages.pause, { label: timer.label }),
    );
    setText(
      pause.querySelector(".playing > title")!,
      fill(messages.resume, { label: timer.label }),
    );
    element.classList.toggle("--paused", isPaused);
  }

  function createRow({ id, label, dish, dishName }: TimerData) {
    const element = document.importNode(template.content, true)
      .firstElementChild as HTMLElement;
    const part = (name: string) =>
      element.querySelector<HTMLElement>(`.${name}`)!;
    const clock = part("time");
    const pause = part("pause");
    const more = part("more");
    const actions = part("actions");
    const stop = part("stop");
    const extend = part("extend");
    const restart = part("restart");
    const stopText = stop.querySelector(".text")!;
    let timer: TimerData;
    let isOpen = false;
    let confirming = 0;

    actions.id = `timer-bar-actions-${id}`;
    more.setAttribute("aria-controls", actions.id);

    for (const element of [more, stop, extend, restart]) {
      element.querySelector(".label")!.textContent = label;
    }

    if (dish !== null && dishName !== null) {
      const link = document.createElement("a");
      link.className = "dish unstyled-link";
      link.href = `${root.dataset.recipes}${dish}`;
      link.textContent = dishName;
      part("origin").prepend(link);
    }

    function setConfirming(isConfirming: boolean) {
      clearTimeout(confirming);
      confirming = 0;
      setText(stopText, isConfirming ? messages.confirm : messages.stop);

      if (isConfirming) {
        confirming = window.setTimeout(setConfirming, CONFIRM_FOR, false);
        changes.textContent = fill(messages.announce.confirm, { label });
      }
    }

    pause.addEventListener("click", () => {
      void togglePause(timer);
    });
    more.addEventListener("click", () => {
      isOpen = !isOpen;
      render(latest);
    });
    restart.addEventListener("click", () => {
      void change(store.restart(id));
    });
    extend.addEventListener("click", () => {
      silence(timer, store.now());
      void change(store.extend(id));
    });
    stop.addEventListener("click", () => {
      if (!isFinished(timer, store.now()) && !confirming) {
        setConfirming(true);
        return;
      }

      setConfirming(false);
      silence(timer, store.now());
      void change(store.stop(timer));
    });

    return {
      element,
      focus() {
        element.scrollIntoView({ block: "nearest" });
        (pause.hidden ? stop : pause).focus();
      },
      render(current: TimerData, isRinging: boolean, now: number) {
        timer = current;
        const isDone = isFinished(timer, now);
        const hadFocus = [pause, more, restart].some(
          (button) => button === document.activeElement,
        );

        renderTimer(element, clock, timer, now);
        element.classList.toggle("--finished", isDone);
        element.classList.toggle("--ringing", isRinging);
        stop.classList.toggle("--main", isDone);
        setHidden(more, isDone);
        setHidden(restart, isDone);
        setHidden(actions, !isDone && !isOpen);
        more.setAttribute("aria-expanded", String(isOpen));

        if (isDone && hadFocus) {
          stop.focus({ preventScroll: true });
        }
      },
    };
  }

  const togglePause = ({ id, endsAt }: TimerData) =>
    change(endsAt === null ? store.resume(id) : store.pause(id));

  async function change(work: Promise<boolean>) {
    // The alarm stops now, not at the next tick.
    render(latest);
    problem.textContent = "";
    const isDone = await work;

    if (!isDone) {
      problem.textContent = messages.failed;
    }

    return isDone;
  }

  /**
   * Announce what happened, also when another phone did it.
   *
   * @param snapshot all timers, and whether they are up to date
   * @param started the timers whose alarm just started
   * @param now the time on the clock of the store
   */
  function announce(
    { timers, status }: TimersSnapshot,
    started: TimerData[],
    now: number,
  ) {
    if (started.length) {
      finished.textContent = started
        .map(({ label }) => fill(messages.announce.finished, { label }))
        .join(". ");
    }

    if (status === "connecting") {
      return;
    }

    if (announced) {
      const text = describeChanges(announced, timers, now, messages.announce);

      if (text) {
        changes.textContent = text;
      }
    }

    announced = timers;
  }

  function setExpanded(value: boolean) {
    isExpanded = value;
    problem.textContent = "";
    render(latest);
  }

  toggle.addEventListener("click", () => {
    setExpanded(!isExpanded);
  });
  // A large target next to the button, for a cook with wet hands.
  next.addEventListener("click", (event) => {
    if (!nextPause.contains(event.target as Node)) {
      setExpanded(true);
    }
  });
  nextPause.addEventListener("click", () => {
    pausedInSummary = first!.id;
    void togglePause(first!);
  });

  async function startFromForm() {
    const label = labelField.value.trim();
    const now = store.now();

    if (
      latest.timers.some(
        (timer) =>
          timer.label === label &&
          timer.dish === null &&
          !isFinished(timer, now),
      )
    ) {
      problem.textContent = fill(messages.form.exists, { label });
      return;
    }

    const seconds = minutesField.valueAsNumber * 60;

    if (await change(store.start({ label, seconds, dish: null }))) {
      form.reset();
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void startFromForm();
  });

  const showTimer = ({ detail: id }: CustomEvent<number>) => {
    setExpanded(true);
    rows.get(id)?.focus();
  };

  const size = new ResizeObserver(() => {
    document.documentElement.style.setProperty(
      "--timer-bar-size",
      `${panel.offsetHeight}px`,
    );
  });

  root.hidden = false;
  size.observe(panel);
  watchTimers(store, render);
  document.addEventListener(SHOW_TIMER, showTimer);
  document.addEventListener(
    "astro:before-swap",
    () => {
      document.removeEventListener(SHOW_TIMER, showTimer);
      size.disconnect();
    },
    { once: true },
  );
}

// The bar renders four times a second. These leave the page alone when nothing
// changed.
function setText(element: Element, text: string) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

function setHidden(element: HTMLElement, isHidden: boolean) {
  if (element.hidden !== isHidden) {
    element.hidden = isHidden;
  }
}
