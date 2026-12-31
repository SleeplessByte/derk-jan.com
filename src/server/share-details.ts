import { renderSVG } from "uqr";
import { EVENT_HOME } from "./event";
import { publicOrigin } from "./origin";
import { activeShare } from "./shares";

/**
 * Describe the active share link for the owner.
 *
 * @param context the context of the action
 * @returns the link, its QR code and its end, or null without an active link
 */
export async function shareDetails(
  context: Parameters<typeof publicOrigin>[0],
) {
  const share = await activeShare();
  if (!share) {
    return null;
  }
  const link = `${publicOrigin(context)}${EVENT_HOME}share/${share.token}`;
  const svg = renderSVG(link, {
    // On a dark page, a scanner only finds the code with this wide light edge.
    border: 4,
    whiteColor: "#ffffff",
    blackColor: "#000000",
  });
  return {
    link,
    expiresAt: share.expiresAt,
    code: `data:image/svg+xml,${encodeURIComponent(svg)}`,
  };
}
