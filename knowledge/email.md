# Email

Lessons from an HTML invitation with an address, walking routes and parking. Its code is not in this repository.

## Private data stays out of the repository

- Keep the address, the guest list and the mail password in a folder outside the repository, and give the scripts that folder as an argument. For tests, use an invented event.
- Walking times, parking details, alt text, the text on a map and coordinates also give an address away. Treat them as private data too.
- Draw maps and calculate routes locally from OpenStreetMap data, so that no map or route service receives the address. Request the data for a whole district, not for a square around the house.
- Send images as attachments (`cid:`), because a hosted map would be public.

## HTML that works in mail clients

- Tables and inline styles carry the layout. Everything in `<style>` is an extra. The CSS rules of [AGENTS.md](../AGENTS.md) do not apply here, because Gmail and Outlook do not support nesting and custom properties.
- Gmail drops a whole `<style>` block when it contains something it does not support. Use several blocks, from safe to fancy.
- Keep the HTML well below 102 kB, because Gmail cuts off the rest. Embed only a subset of a font (`pyftsubset`).
- Images need the dark-mode text colour too, or their alt text is unreadable when images are blocked.
- Do not hide the preview text with a 1 px font or the colour of the background: spam filters count that as invisible text.
- An email cannot have a pause button, so motion stops within 5 seconds (WCAG 2.2.2).
- A map is about 350 px wide on a phone, so text on a 1200 px wide map needs about 40 px.
- Credit OpenStreetMap near each map.

## Testing and sending

- Test locally with Mailpit and SpamAssassin, and then send a test to your own addresses in real mail clients.
- Do not run Mailpit's link check on the real email: it opens the route links, which contain the address.
- Also test without the `<style>` blocks, and with the images blocked in dark mode. Mailpit's HTML check does not find those faults.
- Send one message per guest, and write down each guest you reached, so that a second run after a failure is safe.
- Send through the mail provider of the sender's domain. With a strict DMARC policy, mail from another server is likely to land in spam.
