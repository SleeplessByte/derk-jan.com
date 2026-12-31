import { actions, isActionError } from "astro:actions";
import type { ActionError } from "astro:actions";
import { isCooking } from "../../../../../components/Recipes/CookingMode/cooking-mode";
import {
  isFinished,
  provideTimerStore,
  type TimersSnapshot,
  type TimerStore,
} from "../../../../../components/Recipes/timers";
import type { DinnerState } from "../../_server/state";

const POLL_BUSY = 5_000;
const POLL_CALM = 15_000;
const IDLE = 10 * 60_000;
/** After a phone wakes up, an old request can stay open for minutes. */
const TIMEOUT = 10_000;

interface DinnerSnapshot extends TimersSnapshot {
  /** The id of the course. Undefined until the first answer. */
  course: string | null | undefined;
  shifts: DinnerState["shifts"];
  prepared: DinnerState["prepared"];
  /**
   * When the phone sent the request, by its own clock. Undefined until the first
   * answer.
   */
  requestedAt: number | undefined;
}

type Answer = { data?: DinnerState; error?: ActionError };

const listeners = new Set<(snapshot: DinnerSnapshot) => void>();
let snapshot: DinnerSnapshot = {
  course: undefined,
  shifts: {},
  prepared: [],
  requestedAt: undefined,
  timers: [],
  status: "connecting",
};

let isConnected = false;
let queue: Promise<unknown> = Promise.resolve();
let timer = 0;
let lastTouch = Date.now();
let serverOffset: number | undefined;

const now = () => Date.now() + (serverOffset ?? 0);

function publish(change: Partial<DinnerSnapshot>) {
  snapshot = { ...snapshot, ...change };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

/**
 * Calculate how far the clock of the server is ahead, from an answer.
 *
 * The server read its clock between the request and the answer. So every answer
 * gives a range, and the offset moves only when it is outside that range. This
 * keeps the countdown steady on a slow connection.
 *
 * @param server the time on the clock of the server
 * @param sent when the phone sent the request
 * @param received when the phone got the answer
 */
function readClock(server: number, sent: number, received: number) {
  const least = server - received;
  const most = server - sent;
  const offset = serverOffset ?? (least + most) / 2;
  serverOffset = Math.min(Math.max(offset, least), most);
}

const timeout = () =>
  new Promise<Answer>((resolve) => {
    setTimeout(resolve, TIMEOUT, {});
  });

/**
 * Send a request after all earlier ones, so that an old answer never replaces a
 * newer one.
 *
 * @param action the action to call
 * @returns whether it worked
 */
function send(action: () => Promise<Answer>) {
  const request = queue.then(async () => {
    const sent = Date.now();
    // An action rejects when the network fails.
    const { data, error } = await Promise.race([
      action().catch((): Answer => ({})),
      timeout(),
    ]);

    if (isActionError(error) && error.code === "UNAUTHORIZED") {
      isConnected = false;
      // The server then sends the login page, which says what happened.
      location.reload();
      return false;
    }

    if (data) {
      readClock(data.now, sent, Date.now());
      const { course, shifts, prepared, timers } = data;
      publish({
        course,
        shifts,
        prepared,
        timers,
        requestedAt: sent,
        status: "live",
      });
    } else if (!error || error.code === "INTERNAL_SERVER_ERROR") {
      publish({ status: "reconnecting" });
    }

    schedule();
    return data !== undefined;
  });
  // One failed request must not stop the later ones.
  queue = request.catch(() => false);
  return request;
}

const read = () => send(() => actions.dinner.readState());

/**
 * Check whether somebody needs the page, also when nobody touches it.
 *
 * @returns whether a cook reads along or a timer runs
 */
const isBusy = () =>
  isCooking() ||
  snapshot.timers.some(
    // Also just after the end, so that a stop on another phone arrives here.
    (one) => one.endsAt !== null && !isFinished(one, now() - 5 * 60_000),
  );

function schedule() {
  clearTimeout(timer);

  if (isConnected && !document.hidden) {
    timer = window.setTimeout(next, isBusy() ? POLL_BUSY : POLL_CALM);
  }
}

function next() {
  // The database costs money while it gets requests, also from a page that
  // nobody uses.
  if (!isBusy() && Date.now() - lastTouch > IDLE) {
    publish({ status: "paused" });
  } else {
    void read();
  }
}

function refresh() {
  lastTouch = Date.now();
  publish({ status: "connecting" });
  void read();
}

function touch() {
  lastTouch = Date.now();

  if (isConnected && snapshot.status === "paused") {
    refresh();
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearTimeout(timer);
  } else if (isConnected) {
    refresh();
  }
});

addEventListener("online", () => {
  if (isConnected && !document.hidden) {
    void read();
  }
});

for (const type of ["pointerdown", "pointermove", "keydown", "scroll"]) {
  addEventListener(type, touch, { capture: true, passive: true });
}

/** The state of the evening, which all phones share. */
export const dinner = {
  now,
  subscribe(listener: (snapshot: DinnerSnapshot) => void) {
    listeners.add(listener);
    listener(snapshot);
    return () => {
      listeners.delete(listener);
    };
  },
  start: (timer) => send(() => actions.dinner.startTimer(timer)),
  pause: (id) => send(() => actions.dinner.pauseTimer({ id })),
  resume: (id) => send(() => actions.dinner.resumeTimer({ id })),
  restart: (id) => send(() => actions.dinner.restartTimer({ id })),
  extend: (id) => send(() => actions.dinner.extendTimer({ id })),
  stop: (timer) => {
    const onlyFinished = isFinished(timer, now());
    return send(() => actions.dinner.stopTimer({ id: timer.id, onlyFinished }));
  },
  /** Only the owner may do this. */
  setCourse: (course: string) =>
    send(() => actions.dinner.setCourse({ course })),
  /** Only the owner may do this. */
  setDelay: (course: string, minutes: number) =>
    send(() => actions.dinner.setDelay({ course, minutes })),
  /** Only the owner may do this. */
  setPrepared: (dish: string, isDone: boolean) =>
    send(() => actions.dinner.setPrepared({ dish, isDone })),
} satisfies TimerStore & Record<string, unknown>;

/** Keep one connection on the pages with a `<Live />`, and none on others. */
export function setupLive() {
  const hasLive = document.querySelector('[data-component="live"]') !== null;

  if (hasLive && !isConnected) {
    isConnected = true;
    provideTimerStore(dinner);
    refresh();
  }

  if (!hasLive) {
    isConnected = false;
    clearTimeout(timer);
  }
}
