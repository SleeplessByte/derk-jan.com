// Apart from the menu, because this goes to the browser and the menu must not.
const MINUTE = 60_000;

/**
 * Turn a planned time into a moment.
 *
 * @param time the time in Amsterdam, for example "18:30"
 * @param shift how many minutes later it is than planned
 * @returns the moment, which can be after midnight
 */
export const momentOf = (time: string, shift = 0) =>
  new Date(Date.parse(`2026-12-31T${time}:00+01:00`) + shift * MINUTE);

const inAmsterdam = new Intl.DateTimeFormat("nl", {
  timeZone: "Europe/Amsterdam",
  hour: "2-digit",
  minute: "2-digit",
});

export const clockTime = (moment: Date | number) => inAmsterdam.format(moment);

export const MIDNIGHT = momentOf("00:00", 24 * 60);
/** Nobody cooks or eats between these two, so that everybody can celebrate. */
export const BREAK_START = momentOf("23:50");
export const BREAK_END = momentOf("23:50", 25);

/** What everybody may know about a course, also when its dishes are secret. */
export interface Slot {
  id: string;
  name: string;
  /** The moment at which it is on the table, in ms. */
  serve: number;
}
