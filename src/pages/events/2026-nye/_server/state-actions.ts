import { ActionError, defineAction } from "astro:actions";
import { z } from "astro/zod";
import { requireOwner, requireVisitor } from "../../../../server/visitors";
import { COURSES, DISHES } from "../_menu/menu";
import {
  extendTimer,
  pauseTimer,
  readState,
  restartTimer,
  resumeTimer,
  setCourse,
  setDelay,
  setPrepared,
  startTimer,
  stopTimer,
} from "./state";

const isIdOf = (items: { id: string }[]) => (id: string) =>
  items.some((item) => item.id === id);

const byId = z.object({ id: z.int32().positive() });

/**
 * Make the action for a change that needs only the id of a timer.
 *
 * @param change what to do with the timer
 * @returns the action
 */
const changeTimer = (change: (id: number) => Promise<void>) =>
  defineAction({
    input: byId,
    handler: async ({ id }, context) => {
      const visitor = requireVisitor(context);
      await change(id);
      return readState(visitor);
    },
  });

export const stateActions = {
  readState: defineAction({
    handler: (_input, context) => readState(requireVisitor(context)),
  }),
  startTimer: defineAction({
    input: z.object({
      label: z.string().trim().min(1).max(80),
      seconds: z.number().int().min(1).max(86_400),
      dish: z.string().refine(isIdOf(DISHES)).nullable().default(null),
    }),
    handler: async (timer, context) => {
      const visitor = requireVisitor(context);
      await startTimer(timer);
      const state = await readState(visitor);

      if (!state.timers.some(({ label }) => label === timer.label)) {
        throw new ActionError({
          code: "CONFLICT",
          message: "There are too many timers",
        });
      }

      return state;
    },
  }),
  pauseTimer: changeTimer(pauseTimer),
  resumeTimer: changeTimer(resumeTimer),
  restartTimer: changeTimer(restartTimer),
  extendTimer: changeTimer(extendTimer),
  stopTimer: defineAction({
    input: byId.extend({ onlyFinished: z.boolean().default(false) }),
    handler: async ({ id, onlyFinished }, context) => {
      const visitor = requireVisitor(context);
      await stopTimer(id, onlyFinished);
      return readState(visitor);
    },
  }),
  setCourse: defineAction({
    input: z.object({ course: z.string().refine(isIdOf(COURSES)) }),
    handler: async ({ course }, context) => {
      const visitor = requireOwner(context);
      await setCourse(course);
      return readState(visitor);
    },
  }),
  setDelay: defineAction({
    input: z.object({
      course: z.string().refine(isIdOf(COURSES)),
      minutes: z.number().int().min(-30).max(240),
    }),
    handler: async ({ course, minutes }, context) => {
      const visitor = requireOwner(context);
      await setDelay(course, minutes);
      return readState(visitor);
    },
  }),
  setPrepared: defineAction({
    input: z.object({
      dish: z.string().refine(isIdOf(DISHES)),
      isDone: z.boolean(),
    }),
    handler: async ({ dish, isDone }, context) => {
      const visitor = requireOwner(context);
      await setPrepared(dish, isDone);
      return readState(visitor);
    },
  }),
};
