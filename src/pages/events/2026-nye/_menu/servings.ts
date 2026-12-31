import { CONTENT_NAMES, judge, type Diner, type Exception } from "./diets";
import { DISHES, type Dish } from "./menu";

/** A dish on the menu card of one person, called what that person gets. */
export interface Serving {
  dish: Dish;
  name: string;
  description?: string;
  change?: Change;
}

/** What is different for this person. The card shows it after a tap. */
export interface Change {
  kind: "own" | "asked";
  text: string;
  link?: Dish;
}

const list = new Intl.ListFormat("nl");

const describe = ({ name, text }: Dish) =>
  [name, text].filter(Boolean).join(" ");

function serve(dish: Dish, diner: Diner, exceptions: Exception[]): Serving {
  const { replaced, asked } = judge(dish, [diner], exceptions);
  const replacement = DISHES.find(({ id }) => id === replaced[0]?.dish);

  if (replacement) {
    const { change } = serve(replacement, diner, exceptions);
    return {
      dish: replacement,
      name: replacement.name,
      description: replacement.text,
      change: change ?? { kind: "own", text: "In plaats van:", link: dish },
    };
  }

  const usual = { dish, name: dish.name, description: dish.text };

  if (asked.length > 0) {
    return { ...usual, change: { kind: "asked", text: asked[0].note } };
  }

  const own = exceptions.find(
    (other) => other.dish === dish.id && other.diner === diner.name,
  );

  if (!own) {
    return usual;
  }

  const text =
    own.name || own.description
      ? `In plaats van: ${describe(dish)}.`
      : own.note;
  return {
    dish,
    name: own.name ?? dish.name,
    // A new name needs its own description, or none.
    description: own.description ?? (own.name ? undefined : dish.text),
    change: { kind: "own", text },
  };
}

/**
 * Find out what one person gets in a course.
 *
 * @param dishes the dishes of the course
 * @param diner the person
 * @param exceptions the exceptions of all dishes
 * @returns what the person gets, and which dishes are not for them
 */
export function servingsFor(
  dishes: Dish[],
  diner: Diner,
  exceptions: Exception[],
) {
  const servings: Serving[] = [];
  const forbidden: { dish: Dish; because: string }[] = [];
  /** By dish: the dishes that this person gets it instead of. */
  const missed = new Map<string, Dish[]>();

  for (const dish of dishes.filter(({ replaces }) => !replaces)) {
    const { replaced } = judge(dish, [diner], exceptions);
    const other = dishes.find(({ id }) => id === replaced[0]?.dish);

    if (other && !other.replaces) {
      missed.set(other.id, [...(missed.get(other.id) ?? []), dish]);
      continue;
    }

    // The dish that somebody gets instead can conflict with the diet too.
    const eaten = other ?? dish;
    const { cannot } = judge(eaten, [diner], exceptions);

    if (cannot.length > 0) {
      const because = cannot[0].because.map(
        (content) => CONTENT_NAMES[content],
      );
      forbidden.push({ dish: eaten, because: list.format(because) });
    } else {
      servings.push(serve(dish, diner, exceptions));
    }
  }

  return {
    forbidden,
    servings: servings.map((serving): Serving => {
      const instead = missed.get(serving.dish.id);

      if (!instead || serving.change?.kind === "asked") {
        return serving;
      }

      const text = `In plaats van: ${list.format(instead.map(describe))}.`;
      return { ...serving, change: { kind: "own", text } };
    }),
  };
}
