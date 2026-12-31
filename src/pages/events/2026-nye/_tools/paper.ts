import {
  CONTENT_NAMES,
  GROUPS,
  judge,
  type Content,
  type Diner,
  type DietWord,
  type Exception,
} from "../_menu/diets.ts";
import { COURSES, DISHES, type Course, type Dish } from "../_menu/menu.ts";

const DIET_NAMES: Record<keyof typeof GROUPS, string> = {
  vegan: "veganistisch",
  vegetarian: "vegetarisch",
};

const STYLE = `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { max-width: 182mm; margin: 0 auto; padding: 8px; background: #fff; color: #000; font: 10.5pt/1.35 system-ui, sans-serif; }
  h1 { margin: 0 0 2mm; font-size: 18pt; }
  h2 { margin: 6mm 0 1mm; font-size: 13pt; break-after: avoid; }
  p { margin: 0 0 2mm; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 1.5mm 2mm; border: 1px solid #777; text-align: left; vertical-align: top; }
  thead th { background: #e8e8e8; }
  tr { break-inside: avoid; }
  .dish { width: 32%; }
  .contains { display: block; font-weight: 400; font-size: 9pt; }
  ul { margin: 0; padding: 0; list-style: none; }
  .no { font-weight: 700; }
  @media print { body { padding: 0; } }
`;

const list = new Intl.ListFormat("nl");

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

const join = (words: string[]) => escape(list.format(words));

const nameOfDish = (id: string | undefined) =>
  escape(DISHES.find((dish) => dish.id === id)?.name ?? "");

const nameOf = (word: DietWord) =>
  word in DIET_NAMES
    ? DIET_NAMES[word as keyof typeof GROUPS]
    : CONTENT_NAMES[word as Content];

function dishRow(dish: Dish, diners: Diner[], exceptions: Exception[]) {
  const { only, replaced, cannot, own, asked } = judge(
    dish,
    diners,
    exceptions,
  );
  const lines = [
    ...(only
      ? [
          `<li><strong>Alleen voor ${join(only)}</strong>, in plaats van: ${nameOfDish(dish.replaces)}</li>`,
        ]
      : []),
    ...replaced.map(
      ({ diners, dish, note }) =>
        `<li><strong>Iets anders voor ${join(diners)}:</strong> ${nameOfDish(dish)}. ${escape(note)}</li>`,
    ),
    ...cannot.map(({ diner, because }) => {
      const reasons = join(because.map((content) => CONTENT_NAMES[content]));
      return `<li class="no">NIET voor ${escape(diner)}: ${reasons}</li>`;
    }),
    ...asked.map(
      ({ diners, note }) =>
        `<li><strong>NAVRAGEN bij ${join(diners)}:</strong> ${escape(note)}</li>`,
    ),
    ...own.map(
      ({ diners, note }) =>
        `<li><strong>Eigen versie voor ${join(diners)}:</strong> ${escape(note)}</li>`,
    ),
  ];
  const contains = dish.contains.map((content) => CONTENT_NAMES[content]);
  return `<tr>
    <th scope="row" class="dish">${escape(dish.name)}
      <span class="contains">${contains.length ? `Bevat ${join(contains)}` : "Bevat niets waar iemand op moet letten"}</span></th>
    <td>${lines.length ? `<ul>${lines.join("")}</ul>` : "Voor iedereen"}</td>
  </tr>`;
}

function courseSection(
  { name, serve, dishes }: Course,
  diners: Diner[],
  exceptions: Exception[],
) {
  const rows = dishes.map((dish) => dishRow(dish, diners, exceptions));
  return `<h2>${escape(name)}, ${serve}</h2>
  <table>
    <thead><tr><th scope="col">Gerecht</th><th scope="col">Wie dit niet eet of iets anders krijgt</th></tr></thead>
    <tbody>${rows.join("")}</tbody>
  </table>`;
}

/**
 * Make the page to print, so that the allergies do not depend on the site.
 *
 * @param diners everybody with a diet
 * @param exceptions the exceptions of all dishes
 * @returns the HTML
 */
export function paperBackup(diners: Diner[], exceptions: Exception[]) {
  const made = new Date().toLocaleString("nl-NL", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Amsterdam",
  });
  const people = diners
    .filter(({ diet }) => diet.length > 0)
    .map(
      ({ name, diet }) =>
        `<tr><th scope="row" class="dish">${escape(name)}</th><td>${join(diet.map(nameOf))}</td></tr>`,
    );
  const courses = COURSES.map((course) =>
    courseSection(course, diners, exceptions),
  );
  return `<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Allergieën en diëten</title>
  <style>${STYLE}</style>
</head>
<body>
  <h1>Allergieën en diëten, oudejaarsdiner</h1>
  <p>Gemaakt op ${made}. Wie hier niet staat, eet alles. Staat er “navragen”? Vraag het dan eerst.</p>
  <h2>Wie eet wat niet</h2>
  <table>
    <thead><tr><th scope="col">Naam</th><th scope="col">Dieet, of wat die persoon niet eet</th></tr></thead>
    <tbody>${people.join("")}</tbody>
  </table>
  ${courses.join("\n  ")}
</body>
</html>
`;
}
