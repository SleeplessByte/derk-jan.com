import type { APIRoute } from "astro";
import { EVENT_HOME } from "../../../../server/event";
import { endSession } from "../../../../server/visitors";

export const prerender = false;

export const POST: APIRoute = async ({ cookies, redirect }) => {
  await endSession(cookies);
  return redirect(`${EVENT_HOME}login`, 303);
};
