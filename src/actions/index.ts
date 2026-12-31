import { defineAction } from "astro:actions";
import { z } from "astro/zod";
import { shareActions } from "../pages/events/2026-nye/_server/share-actions";
import { stateActions } from "../pages/events/2026-nye/_server/state-actions";

export const server = {
  getGreeting: defineAction({
    input: z.object({
      name: z.string(),
    }),
    handler: (input) => `Hello, ${input.name}!`,
  }),
  dinner: { ...shareActions, ...stateActions },
};
