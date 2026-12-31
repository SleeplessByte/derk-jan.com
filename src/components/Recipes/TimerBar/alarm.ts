import { isFinished, type TimersSnapshot, type TimerData } from "../timers";
// Part of the script, so that a phone without a network can still ring.
import sound from "./alarm.m4a?inline";

const RING = 60_000;
const TOO_LATE = 5 * 60_000;
const VIBRATION = [500, 200, 500];
const VIBRATION_EVERY = 2_000;

// Not Web Audio: the silent switch of an iPhone mutes that, but not an element.
const audio = new Audio();
const source = document.createElement("source");
source.type = 'audio/mp4; codecs="mp4a.40.2"';
source.src = sound;
audio.append(source);
audio.loop = true;

/** Until when each end of a timer rings, in ms of the store's clock. */
const ringsUntil = new Map<string, number>();
let isAllowed = false;
let isOn = false;
let vibration = 0;

const GESTURES = ["click", "touchend", "keydown"];

export const isSoundAllowed = () => isAllowed;

// A restarted timer gets a new end, so it rings again.
const endOf = (timer: TimerData) => `${timer.id}@${timer.endsAt}`;

/**
 * Get the permission of the browser to play the sound later.
 *
 * In Safari, it is only for the element on which a tap calls `play()`. A scroll
 * also ends with `touchend`, but then `play()` fails. So this waits for the next
 * tap.
 */
function unlock() {
  const playing = audio.play();

  if (!isOn) {
    audio.pause();
  }

  playing.then(allow, (error: unknown) => {
    // The pause() above interrupts an allowed play().
    if (error instanceof DOMException && error.name === "AbortError") {
      allow();
    }
  });
}

function allow() {
  isAllowed = true;
  for (const gesture of GESTURES) {
    document.removeEventListener(gesture, unlock, true);
  }
}

function waitForTap() {
  isAllowed = false;
  for (const gesture of GESTURES) {
    document.addEventListener(gesture, unlock, true);
  }
}

waitForTap();

function vibrate(pattern: number | number[]) {
  // Safari has no vibration.
  if ("vibrate" in navigator && isAllowed) {
    navigator.vibrate(pattern);
  }
}

function turnOn() {
  isOn = true;
  audio.currentTime = 0;
  vibrate(VIBRATION);
  vibration = window.setInterval(vibrate, VIBRATION_EVERY, VIBRATION);
}

/**
 * Make this phone quiet at once, without waiting for the server.
 *
 * A timer that still runs must ring later, because the request can fail.
 *
 * @param timer the timer
 * @param now the time on the clock of the store
 */
export function silence(timer: TimerData, now: number) {
  if (isFinished(timer, now)) {
    ringsUntil.set(endOf(timer), 0);
  }
}

export function turnOff() {
  if (isOn) {
    isOn = false;
    audio.pause();
    clearInterval(vibration);
    vibrate(0);
  }
}

/**
 * Ring for the timers that finished.
 *
 * A hidden page does not ring. It gets no changes, so the timer can already be
 * stopped on another phone. It rings when it is shown again and has the newest
 * timers.
 *
 * @param snapshot the timers
 * @param now the time on the clock of the store
 * @returns the ids of the timers that ring, and the timers that just started to
 */
export function updateAlarm({ timers, status }: TimersSnapshot, now: number) {
  const ringing = new Set<number>();
  const started: TimerData[] = [];

  if (document.hidden) {
    for (const [end, until] of ringsUntil) {
      if (until > now) {
        ringsUntil.delete(end);
      }
    }
  } else if (status === "live" || status === "reconnecting") {
    for (const timer of timers) {
      if (timer.endsAt === null || !isFinished(timer, now)) {
        continue;
      }

      const end = endOf(timer);

      if (!ringsUntil.has(end) && now - timer.endsAt < TOO_LATE) {
        ringsUntil.set(end, now + RING);
        started.push(timer);
      }

      if ((ringsUntil.get(end) ?? 0) > now) {
        ringing.add(timer.id);
      }
    }
  }

  if (!ringing.size) {
    turnOff();
  } else if (!isOn) {
    turnOn();
  }

  if (isOn && isAllowed && audio.paused) {
    // The permission can end, for example after a phone call.
    audio.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        waitForTap();
      }
    });
  }

  return { ringing, started };
}
