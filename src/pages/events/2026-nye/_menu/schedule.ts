import { BREAK_END, BREAK_START, momentOf } from "./evening";
import { COURSES, type Start } from "./menu";

/** The minutes by course, for example how much later it is than planned. */
export type Minutes = Record<string, number>;

/** How long a course has to be on the table before the break. */
const AT_TABLE = 15;

/**
 * Calculate how much later each course is than planned.
 *
 * A course that is not finished before the break at midnight begins after it.
 *
 * @param delays what the hosts chose: how many minutes later the evening goes on
 *   from a course, or earlier when it is below zero
 * @returns the minutes for every course
 */
export function shiftsFor(delays: Minutes) {
  const shifts: Minutes = {};
  let shift = 0;

  for (const { id, prepare, serve } of COURSES) {
    shift += delays[id] ?? 0;
    const begin = momentOf(prepare?.time ?? serve, shift);

    if (momentOf(serve, shift + AT_TABLE) > BREAK_START && begin < BREAK_END) {
      shift += (BREAK_END.getTime() - begin.getTime()) / 60_000;
    }

    shifts[id] = shift;
  }

  return shifts;
}

/** Every time that a timer can run until. */
export const STARTS: Start[] = COURSES.flatMap(({ prepare, plan, dishes }) => [
  prepare,
  ...(plan ?? []).map(({ start }) => start),
  ...dishes.flatMap(({ tonight }) => tonight ?? []).map(({ start }) => start),
]).filter((start) => start !== undefined);
