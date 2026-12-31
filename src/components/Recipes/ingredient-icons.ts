import type { IngredientId } from "./i18n";
import icons from "./icons/icons.json";

interface Source {
  file: string;
  /** The colour of the accent lines in light mode. */
  light: string;
  /** The colour of the accent lines in dark mode. */
  dark: string;
}

interface Part {
  layer: "line" | "accent";
  d: string;
  evenOdd: boolean;
}

const LINE = "#020202";
const ACCENT = "#0c6fff";

const sources: Partial<Record<IngredientId, Source>> = icons;

// A missing icon must never stop the build, so there is a default.
const fallback: Source = {
  file: "Seasoning-Food-Bowl--Streamline-Freehand.svg",
  light: "oklch(50% 0.05 250)",
  dark: "oklch(80% 0.05 250)",
};

const files = import.meta.glob<string>("./icons/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

function toParts(file: string): Part[] {
  const svg = files[`./icons/${file}`];

  if (!svg) {
    throw new Error(`icons.json names ${file}, which is not in that folder.`);
  }

  return Array.from(svg.matchAll(/<path\b([^>]*)>/g), ([, attributes]) => {
    const read = (attribute: string) =>
      attributes.match(new RegExp(`\\b${attribute}="([^"]*)"`))?.[1];
    const d = read("d");
    const fill = read("fill");

    if (d === undefined || (fill !== LINE && fill !== ACCENT)) {
      throw new Error(
        `${file} has a path that is not ${LINE} or ${ACCENT}. Use an icon from Streamline Freehand Duotone.`,
      );
    }

    return {
      layer: fill === LINE ? "line" : "accent",
      d,
      evenOdd: read("fill-rule") === "evenodd",
    };
  });
}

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
