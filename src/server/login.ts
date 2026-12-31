import { MAIL_FROM, OWNER_EMAIL, SMTP_URL } from "astro:env/server";
import { createTransport } from "nodemailer";
import { sql, transaction } from "./database";
import { EVENT_HOME } from "./event";
import { createToken, hashToken } from "./tokens";

const LINK_MINUTES = 15;
const MAILS_PER_PERIOD = 3;
const SESSION_DAYS = 30;

/**
 * Save a login token, unless there are too many already.
 *
 * Locks the table first. Otherwise a burst of requests would all count the same
 * tokens, and each of them would send a mail.
 *
 * @param token the token
 * @returns whether it was saved
 */
function saveLoginToken(token: string) {
  return transaction(async (client) => {
    await client.query("LOCK TABLE owner_tokens IN SHARE ROW EXCLUSIVE MODE");
    await client.query("DELETE FROM owner_tokens WHERE expires_at < now()");
    const { rowCount } = await client.query(
      `INSERT INTO owner_tokens (hash, purpose, expires_at)
       SELECT $1, 'login', now() + make_interval(mins => $2)
       WHERE (
         SELECT count(*) FROM owner_tokens WHERE purpose = 'login'
       ) < $3`,
      [hashToken(token), LINK_MINUTES, MAILS_PER_PERIOD],
    );
    return rowCount === 1;
  });
}

/**
 * Mail a login link, but only to the owner.
 *
 * @param email the address that someone typed
 * @param origin the address of the site
 */
export async function sendLoginLink(email: string, origin: string) {
  if (
    !OWNER_EMAIL ||
    email.trim().toLowerCase() !== OWNER_EMAIL.toLowerCase()
  ) {
    return;
  }
  const token = createToken();
  if (!(await saveLoginToken(token))) {
    return;
  }
  const link = `${origin}${EVENT_HOME}login/open?token=${token}`;

  if (!SMTP_URL || !MAIL_FROM) {
    // The logs of the live site must never contain a link that works.
    if (import.meta.env.DEV) {
      console.log(`Login link: ${link}`);
    } else {
      console.error("No login mail: SMTP_URL or MAIL_FROM is missing");
    }
    return;
  }
  const isLocal = new URL(SMTP_URL).hostname === "localhost";
  const transport = createTransport({ url: SMTP_URL, requireTLS: !isLocal });
  await transport.sendMail({
    from: MAIL_FROM,
    to: OWNER_EMAIL,
    subject: "Inloggen voor het oudejaarsdiner",
    text: `Open deze link om in te loggen:\n\n${link}\n\nDe link werkt één keer en is ${LINK_MINUTES} minuten geldig. Heb je hier niet om gevraagd? Dan kun je deze mail negeren.`,
  });
}

/**
 * Tell whether a login link still works, without using it up.
 *
 * @param token the token from the link
 * @returns whether it works
 */
export async function isLoginLink(token: string) {
  const [found] = await sql`
    SELECT hash FROM owner_tokens
    WHERE hash = ${hashToken(token)} AND purpose = 'login'
      AND expires_at > now()`;
  return found !== undefined;
}

/**
 * Exchange a login link for a session.
 *
 * Deleting the token in the same query makes sure that a link works only once,
 * also when it is opened twice at the same moment.
 *
 * @param token the token from the link
 * @param guestId which host this is
 * @returns the session, or nothing when the link is old or used
 */
export async function openLoginLink(token: string, guestId: string) {
  const used = await sql`
    DELETE FROM owner_tokens
    WHERE hash = ${hashToken(token)} AND purpose = 'login'
      AND expires_at > now()
    RETURNING hash`;
  if (!used.length) {
    return undefined;
  }
  const session = createToken();
  await sql`
    INSERT INTO owner_tokens (hash, purpose, guest_id, expires_at)
    VALUES (${hashToken(session)}, 'session', ${guestId},
      now() + make_interval(days => ${SESSION_DAYS}))`;
  return {
    token: session,
    expires: new Date(Date.now() + SESSION_DAYS * 86_400_000),
  };
}
