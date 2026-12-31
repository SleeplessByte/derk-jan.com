import type {
  NewTimer,
  TimerData,
} from "../../../../components/Recipes/timers";
import { sql } from "../../../../server/database";
import type { Visitor } from "../../../../server/visitors";
import { DISHES } from "../_menu/menu";
import { canSee } from "../_menu/secrets";

const MOST_TIMERS = 40;

export interface DinnerState {
  /** The clock of the database in ms, which every `endsAt` refers to. */
  now: number;
  /** The id of the course that the evening is at. */
  course: string | null;
  timers: TimerData[];
}

/**
 * Read what every phone shows.
 *
 * @param visitor who asks: the dish of a timer is left out for a guest who may
 *   not see that dish yet
 * @returns the clock, the course and the timers
 */
export async function readState(visitor: Visitor): Promise<DinnerState> {
  const [{ now, course, timers }] = await sql<
    Omit<DinnerState, "timers"> & { timers: Omit<TimerData, "dishName">[] }
  >`
    SELECT (extract(epoch FROM now()) * 1000)::float8 AS now,
      (SELECT course FROM progress) AS course,
      (
        SELECT coalesce(json_agg(json_build_object(
          'id', id,
          'label', label,
          'dish', dish,
          'seconds', seconds,
          'endsAt', (extract(epoch FROM ends_at) * 1000)::float8,
          'leftMs', left_ms
        ) ORDER BY id), '[]')
        FROM timers
        WHERE ends_at IS NULL OR ends_at > now() - interval '1 hour'
      ) AS timers`;

  return {
    now,
    course,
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

export async function setCourse(course: string | null) {
  if (course === null) {
    await sql`DELETE FROM progress`;
    return;
  }

  await sql`
    INSERT INTO progress (course) VALUES (${course})
    ON CONFLICT (only_row) DO UPDATE
    SET course = excluded.course, changed_at = excluded.changed_at`;
}
