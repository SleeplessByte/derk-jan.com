# New Year's dinner 2026

A private page for the people who cook together: `src/pages/events/2026-nye/`, at `/events/2026-nye/nl/`. The login, the QR code and the database code come from the wine cellar project, whose `knowledge/` explains them.

## Private data

- The names and diets are only in the database and in a private folder (`EVENT_DATA` in `.env`). Nothing in this repository says who may not eat what, also not in tests and commit messages.
- `pnpm event:push` checks the private file and sends it to the local database. `--check` only checks, `--production` sends it to the live one, `--login-link` prints a login link for the host when the mail does not arrive, and `--clear` deletes the share links, guest sessions, exceptions, timers and the marked course after the party. The guest list stays for the next event.
- `event.json` in that folder goes to `events.details`: the footer of the menu card, which says where the party is, and the names that nobody may use.
- Every push also writes a page to print, so that the allergies do not depend on the site.

## Access

- Every page and endpoint in the folder needs `export const prerender = false`. The site prerenders by default, and a prerendered page would be public. The build stops when one is missing.
- The gate looks at the route that Astro found, not at the address, so another spelling cannot avoid it. Every action must still call `requireVisitor` or `requireOwner`.
- Do not use server islands (`server:defer`) here: their address is outside the gate.
- `OWNER_EMAIL`, `SMTP_URL` and `MAIL_FROM` are optional, because a missing one would otherwise stop the deploy of the whole site.

- The share link lets in only people on the guest list, also who eats everything. A guest sees a personal menu, so a name decides which allergies the page shows. Somebody who leaves the list also loses access.
- The share link is `/S/<token>`, which [`netlify.toml`](../netlify.toml) redirects to the share page. The path and the token have only capitals and digits, because a QR code stores those in fewer squares: 33 per side with the highest error correction, where the full address needs 49. Locally, the link works after a restart of the dev server.
- There is one owner address, but there can be more hosts (`is_host`). Whoever opens the login link chooses which host they are. The page shows those names only when the link still works.

## Allergies

- "Cannot eat it" is calculated from what a dish contains. An exception takes away only the contents that it names, so a missing one shows as "cannot eat it" and never as safe.

- A dish that some guests get instead of another one has its own entry in the menu with `replaces`, and its own recipe. The exception of the guest names it in `replacement`. The page of such a dish looks only at the diets of the guests who get it.

- The menu card says what somebody gets, not what they miss. The exception has the `name` and `description` of the own version, and the card shows the difference after a tap on the icon. A `text` in `_menu/menu.ts` that names something the guest does not get needs one in the exception too.

## Delays

- `_menu/menu.ts` has the plan. A host can start the next course later or earlier on the menu, and every course after it moves along. The table `delays` has only what the hosts chose, and [`schedule.ts`](../src/pages/events/2026-nye/_menu/schedule.ts) calculates the times, so a delay can be taken back.
- Nobody cooks or eats from 23:50 to 00:15. A course that would not be on the table for 15 minutes before the break begins after it, and the later ones move along.
- A time that a timer runs until is a `Start` with a `course`. That is the course that it moves along with, which can be another one than where it is shown: the oven for the main course goes on during the course before it.
- Do not put a time in the `label` of a `Start`, or in a text. The label finds the running timer after a delay.
- A page has the delays of the times that it shows in `data-shifts`, and loads again when those change.

## Kitchen list

- The button with the chef's hat opens a list for the hosts only, because it names the dishes of secret courses. It is a panel in the page, not a dialog: a dialog would cover the timer bar, and then nobody could stop an alarm.
- The list follows the plan, the delays and the marked course. Only the timers show what really started.
- `ahead` of a task in `_menu/menu.ts` puts it in the list hours before the course: `"yesterday"` under what began already, and `"today"` under what can be done now. It has a checkbox, which both hosts share through the table `prepared`, and it stays in the list until its course begins. The table has one row per dish, so a dish can have only one such task.
- `readState` leaves `prepared` empty for guests, because it has the ids of dishes of secret courses.

## Secret courses

- Guests see the dishes of a course after the host marks it. The server leaves them out, so do not import `_menu/menu.ts` in code for the browser: it would put the whole menu in a public file. `_menu/evening.ts` has what may go to the browser.
- When the host marks the next course, the menu loads again instead of changing in place, because the page does not have the next dishes.
- The id of a course is in the page before the course is revealed, so it does not name a dish. A recipe that opens early (`startEarly`) may not name a later dish either.
- The gold dust moves without an end, so the page has a button to stop it (WCAG 2.2.2). An animation without an end must use `--dinner-motion` as its play state.
- The menu is in the public repository, and the recipes are public pages (`/recipes/nl/`), so this is a game, not a secret.
