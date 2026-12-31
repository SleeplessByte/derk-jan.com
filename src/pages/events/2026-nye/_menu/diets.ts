/** What a dish can contain, with the word that the page shows. */
export const CONTENT_NAMES = {
  gluten: "gluten",
  lactose: "lactose",
  garlic: "knoflook",
  onion: "ui",
  ginger: "gember",
  beans: "bonen",
  lentils: "linzen",
  walnut: "walnoot",
  pecan: "pecannoot",
  kiwi: "kiwi",
  meat: "vlees",
  fish: "vis",
  animal: "zuivel/ei/honing",
} as const;

export type Content = keyof typeof CONTENT_NAMES;

/** Diets that stand for more than one content. */
export const GROUPS = {
  vegan: ["meat", "fish", "animal"],
  vegetarian: ["meat", "fish"],
} as const satisfies Record<string, Content[]>;

export type DietWord = Content | keyof typeof GROUPS;

export interface Diner {
  name: string;
  diet: DietWord[];
}

export interface Exception {
  dish: string;
  diner: string;
  /** `own` for an own version, `asked` while we wait for an answer. */
  kind: "own" | "asked";
  /** The contents that this takes away for the diner. */
  solves: Content[];
  /** The ingredients that do not go to the diner. */
  ingredients: string[];
  note: string;
  /** The id of the dish that the diner gets instead. */
  replacement: string | null;
  /** What the menu of the diner says, when that differs from the dish. */
  name: string | null;
  description: string | null;
}

/** What a dish can be for somebody, besides just fine. */
export type VerdictKind = "cannot" | "own" | "asked";

export interface Verdict {
  /** The only diners who get this dish, when it replaces another one. */
  only?: string[];
  /** Who gets another dish instead, with the id of that dish. */
  replaced: { diners: string[]; dish: string; note: string }[];
  cannot: { diner: string; because: Content[] }[];
  own: { diners: string[]; note: string }[];
  asked: { diners: string[]; note: string }[];
}

/**
 * Make a name easy to compare, because people type "jan willem" for "Jan-Willem".
 *
 * @param name the name
 * @returns only its letters, in lower case and without accents
 */
export const plainName = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[^\p{L}]/gu, "")
    .toLowerCase();

const isGroup = (word: DietWord): word is keyof typeof GROUPS => word in GROUPS;

export function avoidedBy({ diet }: Diner) {
  return new Set<Content>(
    diet.flatMap((word) => (isGroup(word) ? GROUPS[word] : [word])),
  );
}

/**
 * Find out who can eat a dish.
 *
 * An exception solves only the contents that it names. Anything else stays
 * "cannot eat it", so that a missing exception is never shown as safe.
 *
 * @param dish the dish, with everything that is in it
 * @param dish.id the id that the exceptions use
 * @param dish.contains what is in the normal version
 * @param dish.replaces the id of the dish that this one replaces
 * @param diners everybody with a diet
 * @param exceptions the exceptions for all dishes
 * @returns who cannot eat it, who gets something else, and who was asked
 */
export function judge(
  {
    id,
    contains,
    replaces,
  }: { id: string; contains: readonly Content[]; replaces?: string },
  diners: Diner[],
  exceptions: Exception[],
): Verdict {
  const verdict: Verdict = { replaced: [], cannot: [], own: [], asked: [] };
  let eaters = diners;

  if (replaces) {
    eaters = diners.filter(({ name }) =>
      exceptions.some(
        ({ diner, replacement }) => diner === name && replacement === id,
      ),
    );
    verdict.only = eaters.map(({ name }) => name);
  }

  for (const diner of eaters) {
    const avoided = avoidedBy(diner);
    const ownExceptions = exceptions.filter(
      (exception) => exception.dish === id && exception.diner === diner.name,
    );
    const instead = ownExceptions.find(({ replacement }) => replacement);

    if (instead?.replacement) {
      const { replacement, note } = instead;
      const same = verdict.replaced.find(
        (other) => other.dish === replacement && other.note === note,
      );

      if (same) {
        same.diners.push(diner.name);
      } else {
        verdict.replaced.push({
          diners: [diner.name],
          dish: replacement,
          note,
        });
      }
      continue;
    }

    const solved = new Set(ownExceptions.flatMap(({ solves }) => solves));
    const because = contains.filter(
      (content) => avoided.has(content) && !solved.has(content),
    );

    if (because.length > 0) {
      verdict.cannot.push({ diner: diner.name, because });
      continue;
    }

    for (const { kind, note } of ownExceptions) {
      const same = verdict[kind].find((other) => other.note === note);

      if (same) {
        same.diners.push(diner.name);
      } else {
        verdict[kind].push({ diners: [diner.name], note });
      }
    }
  }

  return verdict;
}
