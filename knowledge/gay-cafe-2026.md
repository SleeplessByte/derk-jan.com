# Gay Café 2026

The invitation is in `src/pages/events/2026-gay-cafe/`. The code of its email is not in this repository (see [Email](email.md)). Netlify redirects `/events/2026-gay-cafe/` and the short link `/cafe` to the browser's language (see [Netlify](netlify.md)).

## Translations

- `_i18n/en.json` is the source. A key that is missing in `nl.json` fails the build.
- Messages may contain `<em>`, `<strong>`, `<span lang>` and `<a href="#…">`. Put colours on the parent, so that translators never see classes.
- A sentence that changes after the event has a whole `future` and `past` version, because word order differs between languages.
- The song and its lyrics stay English and are marked `lang="en"`.
- Form field names and values are the same in every language.
- Every character of `opener.hint` must exist in the handwriting font, or the build fails.

## Opener

- **Painting**: one pencil, and then one brush that reveals the real image through masks.
- **Reveal**: capable devices see the card burst into gold dust, weak devices see the screen split, and reduced motion gets a fade. `?reveal=dust`, `split` or `fade` forces one, to try it on a phone.
  - Rejected: a full-screen brush, and a card that opens like a greeting card.
  - The dust is prepared in small steps while the label fades, and the card is measured at the tap. Doing this in the first frame of the reveal made it stutter.
  - If the dust must become faster, draw it in a worker (`OffscreenCanvas`): one `drawImage` per grain is most of the cost.
- **Slow devices**: the painting, the snow and the dust each add up slow frames, and step down or stop. Frames do not count while the page is hidden, or just after it shows again, because the browser is then slow on every device.
- **Scrolling**: `html` has `scrollbar-gutter: stable`, so the page does not shift when the opener goes. The gutter shows the background of the root, so the sky is set on `html`.
- **Position**: the page scrolls to the top at the tap, not on load, because the browser restores the old position while the page loads.

## Page

- **Sign-up deadline**: only the browser checks it. Netlify still accepts a form that was opened before the deadline and sent after it.
- **Song**: `transition:persist` keeps it playing from the invitation to the success page, so both pages must list the same sources. For the source order and the `srclang`, see [Songs](songs.md#when-a-song-does-not-play).
- **Success video**: it has sound, so it has captions in the page's language. An iPhone with the track bug in [Songs](songs.md#when-a-song-does-not-play) may not play the English one.
- **Link preview**: it uses the dusk sky, because the night sky of dark mode disappears in dark chat apps.
