import { sql } from "../../../../server/database";
import { EVENT_SLUG } from "../../../../server/event";
import { readDetails } from "../_menu/content";
import { plainName } from "../_menu/diets";

interface Person {
  id: string;
  name: string;
  isHost: boolean;
}

const readPeople = () => sql<Person>`
  SELECT guests.id, guests.name, guest_events.is_host AS "isHost" FROM guests
  JOIN guest_events ON guest_events.guest_id = guests.id
  WHERE guest_events.event_slug = ${EVENT_SLUG} ORDER BY guests.name`;

const isSame = (one: string, other: string) =>
  plainName(one) === plainName(other);

/**
 * Find a visitor on the guest list.
 *
 * @param typed what the visitor typed, which may include a surname
 * @returns who it is, or nothing for somebody who is not on the list
 */
export async function findOnGuestList(typed: string) {
  const people = await readPeople();
  const find = (typedName: string) =>
    people.find(({ name }) => isSame(name, typedName));

  return find(typed) ?? find(typed.trim().split(/\s/)[0]);
}

/**
 * Check whether we do not use this name for a guest.
 *
 * @param typed what the visitor typed
 * @returns whether it is one of the wrong names
 */
export async function isWrongName(typed: string) {
  const { wrongNames } = await readDetails();
  return wrongNames.some((name) => isSame(name, typed));
}

export async function readHosts() {
  const people = await readPeople();
  return people.filter(({ isHost }) => isHost);
}
