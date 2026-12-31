import { momentOf } from "./evening";
import { COURSES, type Course, type Dish, type Start } from "./menu";
import type { Minutes } from "./schedule";

const LEAD_MINUTES = 5;

/**
 * Collect the work in the kitchen, from the course that the host marked.
 *
 * A course begins at its time or when the host marks it, whichever is first. It
 * stays until the host marks the next one, because a dinner runs late.
 *
 * @param current the id of the course that the host marked last
 * @param shifts how many minutes later each course is than planned
 * @returns the courses with their work, and the work long before a course. The
 *   list shows something between `from` and `until`, which are in ms. A 0 is
 *   always in the past.
 */
export function kitchenFrom(current: string | null, shifts: Minutes) {
  const here = Math.max(
    0,
    COURSES.findIndex(({ id }) => id === current),
  );
  const coming = COURSES.slice(here);

  const showFrom = ({ course, time }: Start) =>
    momentOf(time, shifts[course] - LEAD_MINUTES).getTime();
  const beginOf = (course: Course) =>
    course.prepare && COURSES.indexOf(course) > here
      ? showFrom(course.prepare)
      : 0;
  // The mash of the main course is already needed two courses before it.
  const firstCourseWith = (dish: Dish) =>
    COURSES.find(
      ({ dishes, startEarly }) =>
        dishes.includes(dish) ||
        startEarly?.some((one) => one.dish === dish.id),
    )!;

  return {
    courses: coming.map((course) => {
      const from = beginOf(course);
      const recipes = course.dishes.filter(
        ({ hasRecipe, ingredients }) => hasRecipe || ingredients,
      );

      return {
        ...course,
        from,
        serve: momentOf(course.serve, shifts[course.id]),
        dishes: recipes.length > 0 ? recipes : course.dishes,
        plan: (course.plan ?? []).map((task) => ({
          task,
          from: Math.max(from, task.start ? showFrom(task.start) : 0),
        })),
      };
    }),
    ahead: coming.flatMap(({ dishes }) =>
      dishes.flatMap((dish) =>
        (dish.tonight ?? [])
          .filter(({ ahead }) => ahead)
          .map((task) => ({
            dish,
            task,
            until: beginOf(firstCourseWith(dish)),
          })),
      ),
    ),
  };
}
