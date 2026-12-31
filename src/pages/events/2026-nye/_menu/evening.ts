// Apart from the menu, because this goes to the browser and the menu must not.
export const MIDNIGHT = new Date("2027-01-01T00:00:00+01:00");

/**
 * Turn a time of the evening into a moment.
 *
 * @param time the time in Amsterdam, for example "18:30"
 * @returns the moment
 */
export const momentOf = (time: string) =>
  new Date(`2026-12-31T${time}:00+01:00`);

/** What everybody may know about a course, also when its dishes are secret. */
export interface Slot {
  id: string;
  name: string;
  /** The time in Amsterdam at which it is on the table. */
  serve: string;
}
