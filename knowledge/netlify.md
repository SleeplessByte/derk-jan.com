# Netlify

## Redirects

- Netlify does not support 307, and its docs do not mention 303 or 308. For a page load, 302 and 307 behave the same, and so do 301 and 308.
- A rule is skipped when a file exists at its `from` path, unless the rule has `force = true`.
- For `conditions = {Language = ["nl"]}`:
  - Netlify matches only the **first** language in `Accept-Language` and ignores the weights: `nl-NL,en` matches `nl`, but `en-GB,nl` does not.
  - A base code matches its regional variants: `nl` matches `nl-BE`.
  - The cookie `nf_lang` overrides the header.
- To test rules without a deploy, use `RedirectsHandler` from `@netlify/redirects` (in `node_modules/.pnpm/`), with `configPath` set to `netlify.toml`. Its `match(request)` returns the status and the target.

## Forms

- Netlify only detects forms in static HTML, when it deploys. Keep pages with a form prerendered.
- Two pages can post to the same form `name`, and Netlify keeps one list of submissions. Keep the field names and values the same on both pages, in every language.
