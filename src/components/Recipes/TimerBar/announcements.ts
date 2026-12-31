import type { Messages } from "../i18n";
import { fill } from "../i18n/fill";
import { timeLeft, type TimerData } from "../timers";

/**
 * Describe what changed between two versions of the timers.
 *
 * @param before the timers that were announced before
 * @param timers the timers now
 * @param now the time on the clock of the store
 * @param messages the texts
 * @returns the description, empty when nothing changed
 */
export function describeChanges(
  before: TimerData[],
  timers: TimerData[],
  now: number,
  messages: Messages["timer"]["announce"],
) {
  const texts: string[] = [];

  for (const timer of timers) {
    const old = before.find(({ id }) => id === timer.id);

    if (old?.endsAt === timer.endsAt && old.leftMs === timer.leftMs) {
      continue;
    }

    let text = messages.changed;

    if (!old) {
      text = messages.started;
    } else if (timer.endsAt === null) {
      text = messages.paused;
    }

    const duration = speakDuration(timeLeft(timer, now));
    texts.push(fill(text, { label: timer.label, duration }));
  }

  for (const { id, label } of before) {
    if (!timers.some((timer) => timer.id === id)) {
      texts.push(fill(messages.stopped, { label }));
    }
  }

  return texts.join(". ");
}

/**
 * Write a duration in words, in whole minutes from one minute.
 *
 * @param ms the duration
 * @returns the words, in the language of the page
 */
function speakDuration(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const isShort = seconds < 60;

  return new Intl.NumberFormat(document.documentElement.lang, {
    style: "unit",
    unit: isShort ? "second" : "minute",
    unitDisplay: "long",
  }).format(isShort ? seconds : Math.round(seconds / 60));
}
