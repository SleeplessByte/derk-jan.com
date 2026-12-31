import { createHash, randomBytes } from "node:crypto";

/** How long a login link works. */
export const LOGIN_MINUTES = 15;

export const createToken = () => randomBytes(24).toString("base64url");

export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
