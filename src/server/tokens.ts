import { createHash, randomBytes } from "node:crypto";

/** How long a login link works. */
export const LOGIN_MINUTES = 15;

// The length divides 256, so that every character is equally likely.
const SHARE_CHARACTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export const createToken = () => randomBytes(24).toString("base64url");

/**
 * Make the token of a share link.
 *
 * A QR code needs fewer squares for capitals and digits than for other text.
 *
 * @returns 20 characters, with 100 random bits
 */
export const createShareToken = () =>
  Array.from(randomBytes(20), (byte) => SHARE_CHARACTERS[byte % 32]).join("");

export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
