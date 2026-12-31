import type { IngredientId } from "./i18n";

/** A short text to show at an ingredient, for example "not for the kids". */
export interface IngredientNote {
  text: string;
  /** `without` for who does not get it, `ask` for who has to be asked first. */
  kind: "without" | "ask";
}

export type IngredientNotes = Partial<Record<IngredientId, IngredientNote[]>>;
