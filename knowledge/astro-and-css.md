# Astro and CSS

## Astro

- `Astro.preferredLocale` and the `Accept-Language` header only work on pages that render per request, not on prerendered pages.
- With the ClientRouter:
  - `astro:before-swap` has `sourceElement` (for example the clicked link) and `newDocument`, so a listener can change the next page before it paints.
  - Inline scripts with `data-astro-rerun` run _after_ the `astro:after-swap` listeners. An element that such a listener removed is already gone.
- Whitespace:
  - Astro can drop the whitespace between elements. Write `{" "}` where a space must stay.
  - Prettier can wrap an inline element onto its own line, which adds a space, for example before a full stop. Put `<!-- prettier-ignore -->` before the element, without any other text in the comment.
- Shiki's `codeToHtml` puts `tabindex="0"` on its `<pre>`. When another element scrolls the code, pass `tabindex: false`, or every code block becomes a Tab stop without a name.

## CSS

- Astro's scoped styles are not in a cascade layer, so they win over Tailwind's utilities.
- Tailwind only emits the theme variables that a utility on the site uses, so `var(--shadow-sm)` in a component's style can be empty. Write `@reference "../../styles/global.css";` and then `--theme(--shadow-sm inline)`, as in [`Share.astro`](../src/components/Recipes/Share.astro).
- The global styles colour and underline every link. The class `unstyled-link` opts out.
- A nested modifier that sets `display` is more specific than a media query that hides the root. Include the modifier in the hiding rule.
- An `IntersectionObserver` with `threshold: 1` may never fire at some zoom levels, because the visible ratio stops at 0.999. Use a negative `rootMargin` with the default threshold instead.
