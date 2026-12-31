import type {
  IngredientNote,
  IngredientNotes,
} from "../../../../components/Recipes/notes";
import { sql } from "../../../../server/database";
import { EVENT_SLUG } from "../../../../server/event";
import type { Diner, Exception } from "./diets";

/** What the public repository may not have, from `event.json`. */
export interface EventDetails {
  footer: {
    title: string;
    text: string;
    times: { name: string; time: string; note: string }[];
    notes: string[];
  };
  /** Names that somebody also has, but that we do not use. */
  wrongNames: string[];
}

export async function readDetails(): Promise<EventDetails> {
  const [{ details }] = await sql<{ details: EventDetails }>`
    SELECT details FROM events WHERE slug = ${EVENT_SLUG}`;
  return details;
}

/**
 * Read who eats what.
 *
 * The names and the diets are only in the database, because the repository is
 * public.
 *
 * @returns the guest list, and the exceptions of all dishes
 */
export async function readDiners() {
  const [diners, exceptions] = await Promise.all([
    sql<Diner>`
      SELECT name, diet FROM guests
      JOIN guest_events ON guest_events.guest_id = guests.id
      WHERE event_slug = ${EVENT_SLUG} ORDER BY name`,
    sql<Exception>`
      SELECT dish, guests.name AS diner, kind, solves, ingredients, note,
        replacement, exceptions.name, description
      FROM exceptions JOIN guests ON guests.id = exceptions.guest_id
      ORDER BY exceptions.id`,
  ]);
  return { diners, exceptions };
}

const list = new Intl.ListFormat("nl");

/**
 * Collect the notes to show at each ingredient of a dish.
 *
 * @param dish the id of the dish
 * @param exceptions the exceptions of all dishes
 * @returns the notes by ingredient, for example "niet voor Noor en Sam"
 */
export function notesFor(dish: string, exceptions: Exception[]) {
  const ofDish = exceptions.filter((exception) => exception.dish === dish);
  const dinersWithout = (ingredient: string, kind: Exception["kind"]) =>
    ofDish
      .filter(
        (exception) =>
          exception.kind === kind && exception.ingredients.includes(ingredient),
      )
      .map(({ diner }) => diner);

  const notes: Record<string, IngredientNote[]> = {};

  for (const ingredient of ofDish.flatMap(({ ingredients }) => ingredients)) {
    const without = dinersWithout(ingredient, "own");
    const ask = dinersWithout(ingredient, "asked");
    notes[ingredient] = [];

    if (without.length > 0) {
      notes[ingredient].push({
        kind: "without",
        text: `niet voor ${list.format(without)}`,
      });
    }

    if (ask.length > 0) {
      notes[ingredient].push({
        kind: "ask",
        text: `navragen bij ${list.format(ask)}`,
      });
    }
  }

  return notes as IngredientNotes;
}
