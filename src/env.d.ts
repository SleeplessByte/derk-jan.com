type NetlifyLocals = import("@astrojs/netlify").NetlifyLocals;

declare namespace App {
  interface Locals extends NetlifyLocals {
    /** Only set on the pages and actions of a private event. */
    visitor?: import("./server/visitors").Visitor;
    /** Short texts to show at an ingredient, set by the page around a recipe. */
    ingredientNotes?: import("./components/Recipes/notes").IngredientNotes;
  }
}
