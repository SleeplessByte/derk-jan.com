import type { APIContext } from "astro";
import { ActionError, getActionContext } from "astro:actions";
import { defineMiddleware, sequence } from "astro:middleware";
import { randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { EVENT_FOLDER, EVENT_HOME, EVENT_LANG } from "./server/event";
import { findVisitor, hasSession } from "./server/visitors";

/** What people may open without a session. */
const PUBLIC_ROUTES = ["login", "login/open", "logout", "share/[token]"].map(
  (page) => `${EVENT_FOLDER}/[lang]/${page}`,
);

/**
 * Check whether an action belongs to the event.
 *
 * Astro decodes the parts of a name, so "d%69nner.startShare" works as well.
 *
 * @param name the name from the address
 * @returns whether it needs the login of the event
 */
function isEventAction(name: string) {
  try {
    return decodeURIComponent(name).startsWith("dinner.");
  } catch {
    // Astro cannot decode it either, and returns a 404.
    return false;
  }
}

/**
 * Check whether a request may open the event, and set the visitor.
 *
 * @param context the context of the request
 * @param isAction whether it calls an action of the event
 * @returns the response for a request without access, or nothing when it has
 * access
 */
async function checkAccess(context: APIContext, isAction: boolean) {
  const { cookies, locals, params, request, routePattern, url } = context;
  const isRead = request.method === "GET" || request.method === "HEAD";

  // Browsers also send SameSite cookies from other derk-jan.com subdomains.
  if (!isRead && request.headers.get("Origin") !== url.origin) {
    return new Response("Wrong origin", { status: 403 });
  }

  if (params.lang !== undefined && params.lang !== EVENT_LANG) {
    return new Response("Deze pagina bestaat niet.", { status: 404 });
  }

  locals.visitor = await findVisitor(cookies);
  if (locals.visitor) {
    return undefined;
  }

  if (isAction) {
    return Response.json(new ActionError({ code: "UNAUTHORIZED" }), {
      status: 401,
    });
  }

  if (PUBLIC_ROUTES.includes(routePattern)) {
    return undefined;
  }

  const query = hasSession(cookies) ? "?ended" : "";
  return context.redirect(`${EVENT_HOME}login${query}`);
}

/**
 * Keep the private event behind its login.
 *
 * It looks at the route that Astro found, not at the address. So an address
 * with another spelling cannot avoid this check.
 */
const guardEvent = defineMiddleware(async (context, next) => {
  const { isPrerendered, routePattern } = context;
  const isPage =
    routePattern === EVENT_FOLDER ||
    routePattern.startsWith(`${EVENT_FOLDER}/`);
  if (isPrerendered) {
    if (isPage) {
      throw new Error(
        `${routePattern} would be public: add "export const prerender = false"`,
      );
    }
    return next();
  }

  const { action } = getActionContext(context);
  const isAction = action !== undefined && isEventAction(action.name);
  if (!isPage && !isAction) {
    return next();
  }

  const response = (await checkAccess(context, isAction)) ?? (await next());
  const { headers } = response;
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("X-Content-Type-Options", "nosniff");
  // With "no-referrer", browsers send forms without a usable Origin header.
  headers.set("Referrer-Policy", "same-origin");
  headers.set("X-Frame-Options", "DENY");
  return response;
});

interface SavedResult {
  actionName: string;
  actionResult: ReturnType<
    ReturnType<typeof getActionContext>["serializeActionResult"]
  >;
}

const handleFormActions = defineMiddleware(async (context, next) => {
  // Skip requests for prerendered pages
  if (context.isPrerendered) {
    return next();
  }

  const actionContext = getActionContext(context);
  const { action } = actionContext;
  // Create a Blob store to persist action results with Netlify Blob
  const actionStore = getStore("action-session");

  // If an action result was forwarded as a cookie, set the result
  // to be accessible from `Astro.getActionResult()`
  const sessionId = context.cookies.get("action-session-id")?.value;
  const session = sessionId
    ? ((await actionStore.get(sessionId, {
        type: "json",
      })) as SavedResult | null)
    : undefined;

  if (session && sessionId) {
    actionContext.setActionResult(session.actionName, session.actionResult);

    // Optional: delete the session after the page is rendered.
    // Feel free to implement your own persistence strategy
    await actionStore.delete(sessionId);
    context.cookies.delete("action-session-id");
    return next();
  }

  // If an action was called from an HTML form action,
  // call the action handler and redirect to the destination page
  if (action?.calledFrom === "form") {
    const actionResult = await action.handler();

    // Persist the action result using session storage
    const sessionId = randomUUID();
    await actionStore.setJSON(sessionId, {
      actionName: action.name,
      actionResult: actionContext.serializeActionResult(actionResult),
    });

    // Pass the session ID as a cookie
    // to be retrieved after redirecting to the page
    context.cookies.set("action-session-id", sessionId);

    // Redirect back to the previous page on error
    if (actionResult.error) {
      const referer = context.request.headers.get("Referer");
      if (!referer) {
        throw new Error(
          "Internal: Referer unexpectedly missing from Action POST request.",
        );
      }
      return context.redirect(referer);
    }
    // Redirect to the destination page on success
    return context.redirect(context.originPathname);
  }

  return next();
});

export const onRequest = sequence(guardEvent, handleFormActions);
