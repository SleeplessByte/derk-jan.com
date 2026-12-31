import { sql, transaction } from "./database";
import { EVENT_SLUG } from "./event";
import { createShareToken, createToken, hashToken } from "./tokens";

const SHARE_HOURS = 24;
const GUESTS_PER_SHARE = 250;

interface Share {
  token: string;
  expiresAt: number;
}

export async function activeShare(): Promise<Share | undefined> {
  const [share] = await sql<Share>`
    SELECT token,
      (extract(epoch FROM expires_at) * 1000)::float8 AS "expiresAt"
    FROM shares WHERE event_slug = ${EVENT_SLUG} AND expires_at > now()
    ORDER BY id DESC LIMIT 1`;
  return share;
}

export async function endShare() {
  await sql`
    UPDATE shares SET expires_at = now()
    WHERE event_slug = ${EVENT_SLUG} AND expires_at > now()`;
}

/**
 * Make a share link, unless there is one.
 *
 * Two hosts can do this at the same moment. A second link must not end the
 * first, because that logs out everybody who used it.
 */
export async function startShare() {
  await sql`
    INSERT INTO shares (event_slug, token, expires_at)
    SELECT ${EVENT_SLUG}::text, ${createShareToken()}::text,
      now() + make_interval(hours => ${SHARE_HOURS}::integer)
    WHERE NOT EXISTS (
      SELECT id FROM shares
      WHERE event_slug = ${EVENT_SLUG} AND expires_at > now()
    )`;
}

export async function isShareActive(token: string) {
  const [share] = await sql`
    SELECT id FROM shares
    WHERE event_slug = ${EVENT_SLUG} AND token = ${token}
      AND expires_at > now()`;
  return share !== undefined;
}

/**
 * Let a guest in through a share link.
 *
 * @param token the token from the link
 * @param guestId who it is on the guest list
 * @returns the session, or nothing when the link ended or is full
 */
export function joinShare(token: string, guestId: string) {
  return transaction(async (client) => {
    const { rows } = await client.query<{ id: number; expires_at: Date }>(
      `SELECT id, expires_at FROM shares
       WHERE event_slug = $1 AND token = $2 AND expires_at > now() FOR UPDATE`,
      [EVENT_SLUG, token],
    );
    if (!rows.length) {
      return undefined;
    }
    const [share] = rows;
    const session = createToken();
    const { rowCount } = await client.query(
      `INSERT INTO guest_sessions (share_id, guest_id, token_hash)
       SELECT $1, $2, $3
       WHERE (SELECT count(*) FROM guest_sessions WHERE share_id = $1) < $4`,
      [share.id, guestId, hashToken(session), GUESTS_PER_SHARE],
    );
    if (!rowCount) {
      return undefined;
    }
    return { token: session, expires: share.expires_at };
  });
}
