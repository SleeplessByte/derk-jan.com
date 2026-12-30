# Link previews

[`LinkPreview.astro`](../src/components/LinkPreview.astro) writes the Open Graph and Twitter Card tags.

- The wide `og:image` (1200×630) is for apps with a large preview, such as WhatsApp, iMessage, LinkedIn and Facebook. The optional square `thumbnail` is for apps that show it small, next to the text, such as X and Discord.
- Slack crops the image of an ordinary page to a square from the middle, even with `summary_large_image`. Only the Gay Café's preview is made to fit.
- Slack caches previews. To see a change, share the link with a new query string, such as `?v=2`.
- The images are routes next to their pages. A route reads its files with paths from the project root, because Astro bundles the route into another folder.

## Fonts in satori

Satori ignores the weight axis of a variable font and draws its default instance, which is Light for Alan Sans. For heavier text, `src/assets/fonts/` has static instances. To make another one, use Python with `fonttools`, for example in a container:

```sh
fonttools varLib.instancer AlanSans-VariableFont_wght.ttf wght=600 --static --update-name-table -o AlanSans-SemiBold.ttf
```
