import {
  BREAK_START,
  clockTime,
  MIDNIGHT,
  momentOf,
  type Slot,
} from "../../_menu/evening";

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const START = momentOf("17:00").getTime();
const LENGTH = MIDNIGHT.getTime() - START;

const twoDigits = (value: number) => String(value).padStart(2, "0");

/**
 * Calculate where a moment is on the arc.
 *
 * @param moment the moment, in milliseconds
 * @returns the place, from 0 (the first course) to 1 (midnight)
 */
export const shareOf = (moment: number) =>
  Math.min(1, Math.max(0, (moment - START) / LENGTH));

/**
 * Describe the time until midnight.
 *
 * The last hour counts in minutes and seconds, and the last minute in seconds,
 * so the text always names the unit.
 *
 * @param now the moment, in milliseconds
 * @returns the large text and the line under it
 */
export function countdown(now: number) {
  const left = Math.ceil((MIDNIGHT.getTime() - now) / 1000);

  if (left <= 0) {
    return { value: "2027", text: "Gelukkig nieuwjaar!" };
  }

  if (left < MINUTE) {
    return {
      value: String(left),
      text: "seconden tot middernacht, pak je glas!",
    };
  }

  if (left < HOUR) {
    return {
      value: `${Math.floor(left / MINUTE)}:${twoDigits(left % MINUTE)}`,
      text: "minuten tot middernacht",
    };
  }

  return {
    value: `${Math.floor(left / HOUR)}:${twoDigits(Math.floor((left % HOUR) / MINUTE))}`,
    text: "uur tot middernacht",
  };
}

/**
 * Describe what comes next.
 *
 * The course that the host marked counts more than the time, because a dinner
 * runs late. Before the first mark, only the time is known.
 *
 * @param now the moment, in milliseconds
 * @param current the id of the course where the evening is
 * @param slots all courses
 * @returns the text, which is empty after the last course
 */
export function upNext(now: number, current: string | null, slots: Slot[]) {
  const pause = BREAK_START.getTime();

  if (now >= pause && now < MIDNIGHT.getTime()) {
    return "pauze";
  }

  const next =
    current === null
      ? slots.find(({ serve }) => serve > now)
      : slots[slots.findIndex(({ id }) => id === current) + 1];

  if (now < pause && (!next || next.serve > pause)) {
    return `straks: pauze, ${clockTime(pause)}`;
  }

  if (!next) {
    return "";
  }

  const name = next.name.toLowerCase();
  // A time that has passed only says that the evening runs late.
  return next.serve > now
    ? `straks: ${name}, ${clockTime(next.serve)}`
    : `straks: ${name}`;
}
