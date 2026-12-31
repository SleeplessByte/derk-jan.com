import { COURSES, DISHES, type Course } from "./menu";

const positionOf = (course: string | null) =>
  COURSES.findIndex(({ id }) => id === course);

/**
 * Check whether a course is still a surprise.
 *
 * Guests see a course from the moment that the host marks it.
 *
 * @param course the course
 * @param current the id of the course that the host marked last
 * @returns whether guests may not see its dishes yet
 */
export const isSecret = (course: Course, current: string | null) =>
  COURSES.indexOf(course) > positionOf(current);

/**
 * Check whether a visitor may see a dish.
 *
 * Some dishes are started during an earlier course, and the guests who help
 * with that need the recipe.
 *
 * @param id the id of the dish
 * @param current the id of the course that the host marked last
 * @param isHost whether the visitor is the host, who sees everything
 * @returns whether the dish may be shown
 */
export function canSee(id: string, current: string | null, isHost: boolean) {
  const course = COURSES.find(({ dishes }) =>
    dishes.some((dish) => dish.id === id),
  );
  const normal = DISHES.find((dish) => dish.id === id)?.replaces ?? id;
  const starter = COURSES.find(({ startEarly }) =>
    startEarly?.some(({ dish }) => dish === normal),
  );

  return (
    isHost ||
    (course !== undefined && !isSecret(course, current)) ||
    (starter !== undefined && !isSecret(starter, current))
  );
}
