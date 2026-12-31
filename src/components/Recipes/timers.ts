interface TimerBase {
  id: number;
  label: string;
  /** The recipe that it belongs to. A free timer has none. */
  dish: string | null;
  /** The name of that recipe. */
  dishName: string | null;
  /** How long it takes from the start. */
  seconds: number;
}

/** A running or finished timer has an end, a paused one the time that is left. */
export type TimerData = TimerBase &
  ({ endsAt: number; leftMs: null } | { endsAt: null; leftMs: number });

export type NewTimer = Pick<TimerData, "label" | "seconds" | "dish">;

/**
 * - `connecting`: the timers can be out of date, and new ones are on their way.
 * - `live`: the timers are right.
 * - `reconnecting`: the last request failed.
 * - `paused`: nobody touched the page for a while.
 */
export type ConnectionStatus =
  "connecting" | "live" | "reconnecting" | "paused";

export interface TimersSnapshot {
  timers: TimerData[];
  status: ConnectionStatus;
}

/**
 * Where the timers are kept, for example in a database that phones share.
 *
 * The functions that change something say whether it worked.
 */
export interface TimerStore {
  /** The time in ms on the clock that `endsAt` refers to. */
  now(): number;
  /** Calls the listener at once, and again after every change. */
  subscribe(listener: (snapshot: TimersSnapshot) => void): () => void;
  start(timer: NewTimer): Promise<boolean>;
  pause(id: number): Promise<boolean>;
  resume(id: number): Promise<boolean>;
  restart(id: number): Promise<boolean>;
  extend(id: number): Promise<boolean>;
  stop(timer: TimerData): Promise<boolean>;
}

/** The event that opens the timer bar at a timer. */
export const SHOW_TIMER = "timers:show";

declare global {
  interface DocumentEventMap {
    [SHOW_TIMER]: CustomEvent<number>;
  }
}

let provide: (store: TimerStore) => void;

/** A promise, because every page can have its own store. */
export const timerStore = new Promise<TimerStore>((resolve) => {
  provide = resolve;
});

export function provideTimerStore(store: TimerStore) {
  provide(store);
}

/**
 * Render the timers after every change and while they count down, until the
 * router leaves the page.
 *
 * @param store where the timers are
 * @param render shows the timers
 */
export function watchTimers(
  store: TimerStore,
  render: (snapshot: TimersSnapshot) => void,
) {
  let latest: TimersSnapshot;
  const unsubscribe = store.subscribe((snapshot) => {
    latest = snapshot;
    render(snapshot);
  });
  // More often than every second, or a second would sometimes last two.
  const ticker = setInterval(() => {
    render(latest);
  }, 250);

  document.addEventListener(
    "astro:before-swap",
    () => {
      unsubscribe();
      clearInterval(ticker);
    },
    { once: true },
  );
}

/**
 * Calculate the time that is left.
 *
 * @param timer the timer
 * @param now the time on the clock of the store
 * @returns the time in ms, below zero when the timer finished
 */
export const timeLeft = (timer: TimerData, now: number) =>
  timer.endsAt === null ? timer.leftMs : timer.endsAt - now;

export const isFinished = (timer: TimerData, now: number) =>
  timeLeft(timer, now) <= 0;

/**
 * Write a duration as `m:ss`, or `h:mm:ss` from an hour.
 *
 * @param seconds whole seconds
 * @returns the text
 */
export function formatClock(seconds: number) {
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = pad(seconds % 60);

  if (hours) {
    return `${hours}:${pad(minutes)}:${rest}`;
  }

  return `${minutes}:${rest}`;
}

/**
 * Write the time that is left as a clock, which shows 0:00 only at the end.
 *
 * @param timer the timer
 * @param now the time on the clock of the store
 * @returns the text
 */
export const formatTimeLeft = (timer: TimerData, now: number) =>
  formatClock(Math.ceil(Math.max(0, timeLeft(timer, now)) / 1000));
