import { defineAction } from "astro:actions";
import { shareDetails } from "../../../../server/share-details";
import { endShare, startShare } from "../../../../server/shares";
import { requireOwner } from "../../../../server/visitors";

export const shareActions = {
  readShare: defineAction({
    handler: (_input, context) => {
      requireOwner(context);
      return shareDetails(context);
    },
  }),
  startShare: defineAction({
    handler: async (_input, context) => {
      requireOwner(context);
      await startShare();
      return shareDetails(context);
    },
  }),
  endShare: defineAction({
    handler: async (_input, context) => {
      requireOwner(context);
      await endShare();
    },
  }),
};
