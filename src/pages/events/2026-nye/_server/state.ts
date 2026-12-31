import type {
  NewTimer,
  TimerData,
} from "../../../../components/Recipes/timers";
import { sql } from "../../../../server/database";
import type { Visitor } from "../../../../server/visitors";
import { DISHES } from "../_menu/menu";
import { momentOf } from "../_menu/evening";
import { shiftsFor, STARTS, type Minutes } from "../_menu/schedule";
import { canSee } from "../_menu/secrets";

const MOST_TIMERS = 40;

export interface DinnerState {
  /** The clock of the database in ms, which every `endsAt` refers to. */
  now: number;
  /** The id of the course that the evening is at. */
  course: string | null;
  /** What the hosts chose for a course, which also moves the courses after it. */
  delays: Minutes;
  /** How many minutes later each course is than planned. */
  shifts: Minutes;
  /**
   * The dishes whose work before the course is finished. Empty for a guest,
   * because it has dishes of secret courses.
   */
  prepared: string[];
  timers: TimerData[];
}

/**
 * Read what every phone shows.
 *
 * @param visitor who asks: the dish of a timer is left out for a guest who may
 *   not see that dish yet
 * @returns the clock, the course, the delays and the timers
 */
export async function readState(visitor: Visitor): Promise<DinnerState> {
  const [{ now, course, delays, prepared, timers }] = await sql<
    Pick<DinnerState, "now" | "course" | "delays" | "prepared"> & {
      timers: Omit<TimerData, "dishName">[];
    }
  >`
    SELECT (extract(epoch FROM now()) * 1000)::float8 AS now,
      (SELECT course FROM progress) AS course,
      (
        SELECT coalesce(json_object_agg(course, minutes), '{}') FROM delays
      ) AS delays,
      (SELECT coalesce(json_agg(dish), '[]') FROM prepared) AS prepared,
      (
        SELECT coalesce(json_agg(json_build_object(
          'id', id,
          'label', label,
          'dish', dish,
          'endsAt', (extract(epoch FROM ends_at) * 1000)::float8,
          'leftMs', left_ms
        ) ORDER BY id), '[]')
        FROM timers
        WHERE ends_at IS NULL OR ends_at > now() - interval '1 hour'
      ) AS timers`;

  return {
    now,
    course,
    delays,
    shifts: shiftsFor(delays),
    prepared: visitor.role === "owner" ? prepared : [],
    timers: timers.map((timer) => {
      const dish = DISHES.find(({ id }) => id === timer.dish);

      if (dish && !canSee(dish.id, course, visitor.role === "owner")) {
        // The label often names the dish or what is in it.
        return {
          ...timer,
          label: "Verrassing",
          dish: null,
          dishName: null,
        } as TimerData;
      }

      return { ...timer, dishName: dish?.name ?? null } as TimerData;
    }),
  };
}

/**
 * Start a timer, unless the same one runs or is paused already.
 *
 * Every change here is one statement, because two cooks may tap at the same
 * moment.
 *
 * @param timer what to time
 */
export async function startTimer({ label, seconds, dish }: NewTimer) {
  await sql`
    INSERT INTO timers (label, dish, seconds, ends_at)
    SELECT ${label}::text, ${dish}::text, ${seconds}::integer,
      now() + make_interval(secs => ${seconds}::integer)
    WHERE (
      SELECT count(*) FROM timers
      WHERE ends_at IS NULL OR ends_at > now() - interval '1 hour'
    ) < ${MOST_TIMERS}::integer
    ON CONFLICT (label, dish) DO UPDATE
    SET seconds = excluded.seconds, ends_at = excluded.ends_at,
      created_at = excluded.created_at
    WHERE timers.ends_at <= now()`;
}

export async function pauseTimer(id: number) {
  await sql`
    UPDATE timers
    SET left_ms = ceil(extract(epoch FROM ends_at - now()) * 1000)::integer,
      ends_at = NULL
    WHERE id = ${id}::integer AND ends_at > now()`;
}

export async function resumeTimer(id: number) {
  await sql`
    UPDATE timers
    SET ends_at = now() + left_ms * interval '1 millisecond', left_ms = NULL
    WHERE id = ${id}::integer AND ends_at IS NULL`;
}

export async function restartTimer(id: number) {
  await sql`
    UPDATE timers
    SET ends_at = now() + make_interval(secs => seconds), left_ms = NULL
    WHERE id = ${id}::integer`;
}

/**
 * Add a minute. A finished timer then ends one minute from now.
 *
 * @param id the id of the timer
 */
export async function extendTimer(id: number) {
  await sql`
    UPDATE timers
    SET ends_at = CASE WHEN left_ms IS NULL
        THEN greatest(ends_at, now()) + interval '1 minute' END,
      left_ms = left_ms + 60000
    WHERE id = ${id}::integer
      AND (ends_at < now() + interval '1 day' OR left_ms < 86400000)`;
}

/**
 * Remove a timer.
 *
 * @param id the id of the timer
 * @param onlyFinished keep it when it runs again: another cook can have added a
 *   minute while this phone still rang
 */
export async function stopTimer(id: number, onlyFinished: boolean) {
  await sql`
    DELETE FROM timers
    WHERE id = ${id}::integer
      AND (${onlyFinished ? 1 : 0}::integer = 0 OR ends_at <= now())`;
}

export async function setCourse(course: string) {
  await sql`
    INSERT INTO progress (course) VALUES (${course})
    ON CONFLICT (only_row) DO UPDATE
    SET course = excluded.course, changed_at = excluded.changed_at`;
}

/**
 * Save whether the work before the course is finished for a dish.
 *
 * @param dish the id of the dish
 * @param isDone whether it is finished
 */
export async function setPrepared(dish: string, isDone: boolean) {
  if (isDone) {
    await sql`INSERT INTO prepared (dish) VALUES (${dish}) ON CONFLICT DO NOTHING`;
  } else {
    await sql`DELETE FROM prepared WHERE dish = ${dish}`;
  }
}

/**
 * Begin a course later or earlier than planned, and with it every course after
 * it.
 *
 * A timer that runs until one of those times has to end at the new time.
 *
 * @param course the id of the course
 * @param minutes how much later, or earlier when it is below zero
 */
export async function setDelay(course: string, minutes: number) {
  await sql`
    INSERT INTO delays (course, minutes)
    VALUES (${course}, ${minutes}::integer)
    ON CONFLICT (course) DO UPDATE SET minutes = excluded.minutes`;

  const delays = await sql<{ course: string; minutes: number }>`
    SELECT course, minutes FROM delays`;
  const shifts = shiftsFor(
    Object.fromEntries(delays.map((delay) => [delay.course, delay.minutes])),
  );

  await Promise.all(
    STARTS.map(({ course, time, label, dish = null }) => {
      const moment = momentOf(time, shifts[course]).toISOString();
      return sql`
        UPDATE timers SET ends_at = greatest(${moment}::timestamptz, now())
        WHERE label = ${label} AND dish IS NOT DISTINCT FROM ${dish}::text
          AND ends_at > now()`;
    }),
  );
}
