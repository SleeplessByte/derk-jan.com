# Recipes

Recipes are `src/recipes/<lang>/<id>.mdx`, in English (`en`) and Dutch (`nl`), at `/recipes/<lang>/<id>`. They are shared by link only: `noindex`, not in the sitemap, and on the home page only in development.

## Writing a recipe

- Write every recipe in every language, with the same file name. The amounts and the details (`difficulty`, `minutes`, `servings`, `diet`, `published`) must be the same in each. The build stops at a difference.
- `description` is also the text of the link preview. `servings` is the number of people that the amounts are for. `published: false` makes a draft, which is only built in development.
- Write the steps as one numbered list.
- `<Ingredient>` marks the first use of an ingredient and puts it in the ingredients list. For a later mention, use `<IngredientReference>` with the same name. A recipe needs no imports.
- The text of an `<Ingredient>` is its name in the recipe's language, exactly as in [`i18n/<lang>.json`](../src/components/Recipes/i18n/en.json).
- The amount is one of these, as a number or arithmetic with `+ - * /`:
  - `count={0.5}`
  - `weight={200} unit="g"`
  - `volume={4 * 15} unit="ml"`
- `simple:amount={4} simple:unit="tablespoon"` adds a kitchen measure. The steps then show only the measure, and the list shows both: `4 tablespoons (60 ml) olive oil`. The unit is a key of `units` in the messages, the same in every language.

## Adding an ingredient

1. Add it to `ingredients` in every language, with the English name as the key. An ingredient with a `count` needs a `plural`.
2. Add an icon to [`icons/`](../src/components/Recipes/icons/) and [`ingredient-icons.ts`](../src/components/Recipes/ingredient-icons.ts).
3. Add a colour to [`IngredientIcon.astro`](../src/components/Recipes/IngredientIcon.astro).

The icons come from Streamline's Freehand Duotone set, which is licensed. Use only this set, and leave the files as downloaded: the build replaces its two colours and stops at any other colour. The accents are thin lines, so give their dark-mode colours a contrast of about 7:1.

## Decisions

- Dutch keeps the singular with a fraction (`1½ rode ui`); English uses the plural above 1 (`1½ red onions`).
- Each mention of an ingredient is one toggle button with the visible text as its name. A button with only the icon would put an extra name in the middle of every step for a screen reader.
- The number of people is in the URL (`?people=4`), so a shared link keeps it. The language link does not.
- Links from before the languages have one redirect per recipe in `netlify.toml`, because a generic `/recipes/:id` would also match `/recipes/en`. New recipes need no redirect.
- The JSON-LD is for recipe apps that import a page. Google does not show it while the page is `noindex`.
- The message files follow the pattern of the [Gay Café](gay-cafe-2026.md). A third copy should share the code.
- After a change to [`remark-ingredients.ts`](../src/components/Recipes/remark-ingredients.ts) or a file it imports, reload the config (see [Local development](local-development.md)).
- The preview card uses static font instances (see [Link previews](link-previews.md#fonts-in-satori)).
