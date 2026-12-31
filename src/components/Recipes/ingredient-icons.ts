import type { IngredientId } from "./i18n";
import { toParts } from "./freehand-icons";
import icons from "./icons/icons.json";

interface Source {
  file: string;
  /** The colour of the accent lines in light mode. */
  light: string;
  /** The colour of the accent lines in dark mode. */
  dark: string;
}

const sources: Partial<Record<IngredientId, Source>> = icons;

// A missing icon must never stop the build, so there is a default.
const fallback: Source = {
  file: "Seasoning-Food-Bowl--Streamline-Freehand.svg",
  light: "oklch(50% 0.05 250)",
  dark: "oklch(80% 0.05 250)",
};

/**
 * Get the icon of an ingredient.
 *
 * @param id the ingredient
 * @returns the paths, and the colour of the accents for both colour schemes
 */
export function iconOf(id: IngredientId) {
  const { file, light, dark } = sources[id] ?? fallback;
  return { parts: toParts(file), accent: `light-dark(${light}, ${dark})` };
}
