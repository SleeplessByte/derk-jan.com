# Recipes

Recipes are `src/recipes/<lang>/<id>.mdx`, in English (`en`) and Dutch (`nl`), at `/recipes/<lang>/<id>`. They are shared by link only: `noindex`, not in the sitemap, and on the home page only in development.

## Writing a recipe

- Write every recipe in every language, with the same file name. The amounts and the details (`difficulty`, `minutes`, `servings`, `diet`, `published`) must be the same in each. The build stops at a difference.
- `description` is also the text of the link preview. `servings` is the number of people that the amounts are for. `published: false` makes a draft, which is only built in development.
- Write the steps as one numbered list.
- `<Ingredient>` marks the first use of an ingredient and puts it in the ingredients list. For a later mention, use `<IngredientReference>` with the same name, or its plural. For another word, name the ingredient: `<IngredientReference to="winterwortel">wortel</IngredientReference>`. A recipe needs no imports.
- Write an ingredient that must _not_ go in as plain text ("nog geen sjalot", "zonder sjalot"). A reference would highlight that step as one that uses it, and could show a note there.
- Link to another recipe with `./` and its file name. [`RecipeLink.astro`](../src/components/Recipes/RecipeLink.astro) makes this work on the live site, where every address ends with a slash, and on the pages of an event.
- The text of an `<Ingredient>` is its name in the recipe's language, exactly as in [`i18n/<lang>.json`](../src/components/Recipes/i18n/en.json).
- The amount is one of these, as a number or arithmetic with `+ - * /`:
  - `count={0.5}`
  - `weight={200} unit="g"`
  - `volume={4 * 15} unit="ml"`
- `simple:amount={4} simple:unit="tablespoon"` adds a kitchen measure. The steps then show only the measure, and the list shows both: `4 tablespoons (60 ml) olive oil`. The unit is a key of `units` in the messages, the same in every language.
- An amount in plain text does not change with the number of people. Write a part ("de helft van"), or say for how many people it is ("40 g bij 14 personen").
- `<Timer minutes={20} label="Bloemkool in de oven">20 minuten</Timer>` offers a timer in a step. The timers of all recipes can stand in one list, so the `label` must be clear without the recipe.
- `sources` in the frontmatter is a list of `name` and `url`, for a recipe that is based on others. It must be the same in every language.

## Adding an ingredient

1. Add it to `ingredients` in every language, with the English name as the key. An ingredient with a `count` needs a `plural`.
2. Optional: add an icon to [`icons/`](../src/components/Recipes/icons/), and its file and colours to [`icons.json`](../src/components/Recipes/icons/icons.json). Look in the owner's Streamline archive first: an icon that is there does not have to be downloaded again.

An ingredient without an icon gets a neutral one, so a missing icon never stops the build.

The icons, also those of the timers, come from Streamline's Freehand Duotone set, which is licensed. Use only this set, and leave the files as downloaded: the build replaces its two colours and stops at any other colour. The accents are thin lines, so give their dark-mode colours a contrast of about 7:1.

## Recipes of an event

The New Year's dinner shows the Dutch recipes on its own pages, with notes for its guests. The name of the file is the `id` of the dish in [`menu.ts`](../src/pages/events/2026-nye/_menu/menu.ts), so do not rename one without the other.

- The files are public, so they name no guests and no allergies of a person. They say "een aparte portie zonder knoflook".
- Take out a separate portion in a step _before_ the step that adds the ingredient.
- Times and tasks of one evening do not belong in a recipe. They are in `tonight` of the dish in `menu.ts`, and name steps by number. Check them when the steps of the recipe change.
- The recipe of the sweet potato does not name the scallops, because the guests can open it before that course is revealed.
- The page can set `Astro.locals.ingredientNotes` before it renders the recipe. The first mention of an ingredient in each step then shows its notes, for example "(niet voor Noor)". They are outside the button, because the script for the number of people replaces the text in the button.

## Decisions

- Dutch keeps the singular with a fraction (`1½ rode ui`); English uses the plural above 1 (`1½ red onions`).
- Each mention of an ingredient is one toggle button with the visible text as its name. A button with only the icon would put an extra name in the middle of every step for a screen reader.
- The number of people is in the URL (`?people=4`), so a shared link keeps it. The language link does not.
- Links from before the languages have one redirect per recipe in `netlify.toml`, because a generic `/recipes/:id` would also match `/recipes/en`. New recipes need no redirect.
- The JSON-LD is for recipe apps that import a page. Google does not show it while the page is `noindex`.
- The message files follow the pattern of the [Gay Café](gay-cafe-2026.md). A third copy should share the code.
- After a change to [`remark-ingredients.ts`](../src/components/Recipes/remark-ingredients.ts) or a file it imports, reload the config (see [Local development](local-development.md)).
- The preview card uses static font instances (see [Link previews](link-previews.md#fonts-in-satori)).
