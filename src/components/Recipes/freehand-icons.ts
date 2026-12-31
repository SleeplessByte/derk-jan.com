interface Part {
  layer: "line" | "accent";
  d: string;
  evenOdd: boolean;
}

const LINE = "#020202";
const ACCENT = "#0c6fff";

const files = import.meta.glob<string>("./icons/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

/**
 * Read an icon of Streamline Freehand Duotone, so that a page can set its two
 * colours.
 *
 * @param file the name of the file in `icons/`
 * @returns its paths, each in the layer of the line or of the accent
 */
export function toParts(file: string): Part[] {
  const svg = files[`./icons/${file}`];

  if (!svg) {
    throw new Error(`${file} is not in src/components/Recipes/icons/.`);
  }

  // Some icons also have a path without a fill, which is not visible.
  const paths = svg.matchAll(/<path\b(?![^>]*fill="none")([^>]*)>/g);

  return Array.from(paths, ([, attributes]) => {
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
