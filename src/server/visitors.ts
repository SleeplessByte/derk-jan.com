import type { AstroCookies } from "astro";
import { ActionError, type ActionAPIContext } from "astro:actions";
import { sql } from "./database";
import { EVENT_SLUG } from "./event";
import { hashToken } from "./tokens";

/** Somebody on the guest list. The owner is one of the hosts. */
export interface Visitor {
  role: "owner" | "guest";
  name: string;
}

const COOKIE = "__Host-event";
const COOKIE_OPTIONS = {
  httpOnly: true,
  path: "/",
  sameSite: "lax",
  secure: true,
} as const;

export const hasSession = (cookies: AstroCookies) => cookies.has(COOKIE);

export function startSession(
  cookies: AstroCookies,
  token: string,
  expires: Date,
) {
  cookies.set(COOKIE, token, { ...COOKIE_OPTIONS, expires });
}

/**
 * End the session of the visitor, also in the database when it is the owner.
 *
 * @param cookies the cookies of the request
 */
export async function endSession(cookies: AstroCookies) {
  const token = cookies.get(COOKIE)?.value;
  if (token) {
    await sql`DELETE FROM owner_tokens WHERE hash = ${hashToken(token)}`;
  }
  cookies.delete(COOKIE, COOKIE_OPTIONS);
}

/**
 * Find out who sent the request.
 *
 * @param cookies the cookies of the request
 * @returns a host, a guest whose share link is still active, or nothing
 */
export async function findVisitor(
  cookies: AstroCookies,
): Promise<Visitor | undefined> {
  const token = cookies.get(COOKIE)?.value;
  if (!token) {
    return undefined;
  }
  const hash = hashToken(token);
  // Joins the guest list, so that somebody who leaves it also loses access.
  const [visitor] = await sql<Visitor>`
    SELECT 'owner' AS role, guests.name FROM owner_tokens
    JOIN guests ON guests.id = owner_tokens.guest_id
    JOIN guest_events ON guest_events.guest_id = guests.id
    WHERE owner_tokens.hash = ${hash} AND owner_tokens.purpose = 'session'
      AND owner_tokens.expires_at > now()
      AND guest_events.event_slug = ${EVENT_SLUG} AND guest_events.is_host
    UNION ALL
    SELECT 'guest' AS role, guests.name FROM guest_sessions
    JOIN shares ON shares.id = guest_sessions.share_id
    JOIN guests ON guests.id = guest_sessions.guest_id
    JOIN guest_events ON guest_events.guest_id = guests.id
      AND guest_events.event_slug = shares.event_slug
    WHERE guest_sessions.token_hash = ${hash} AND shares.expires_at > now()
      AND shares.event_slug = ${EVENT_SLUG}`;
  return visitor;
}

export function requireVisitor({ locals }: ActionAPIContext): Visitor {
  if (!locals.visitor) {
    throw new ActionError({ code: "UNAUTHORIZED" });
  }
  return locals.visitor;
}

export function requireOwner(context: ActionAPIContext) {
  const visitor = requireVisitor(context);
  if (visitor.role !== "owner") {
    throw new ActionError({ code: "FORBIDDEN" });
  }
  return visitor;
}
