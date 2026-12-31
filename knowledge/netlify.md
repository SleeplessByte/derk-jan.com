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

## Database

- Netlify applies the files in `netlify/database/migrations/` at every deploy. Never change a file that is applied; add a new one.
- Deploy previews and branch deploys get a copy of the live database, so they have to stay off while it holds private data.
- The database is in Frankfurt. The functions should be there too, which is a setting of the Netlify project.
- `events`, `guests` and `guest_events` are for every event. `events.details` has what this repository may not have, such as an address. A person has one row in `guests`, with the diet, so that it is known at the next event. Deleting a person or an event deletes the rows in `guest_events` too.
- `guest_events` can get more columns for an event that sends invitations: `invited_at`, `attended` and `thanked_at`.
- The other tables are only for the [New Year's dinner](new-years-dinner-2026.md).
- The site reads `NETLIFY_DB_URL`, which Netlify sets. `DATABASE_URL` in `.env` is only for scripts that write to the live database.
