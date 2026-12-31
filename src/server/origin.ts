interface Context {
  site: URL | undefined;
  url: URL;
}

/**
 * Give the address to use in links that leave the site.
 *
 * In production this is the configured one, because the address of a request
 * comes from its sender.
 *
 * @param context the context of the page or the action
 * @returns the origin
 */
export function publicOrigin({ site, url }: Context) {
  return import.meta.env.PROD && site ? site.origin : url.origin;
}
