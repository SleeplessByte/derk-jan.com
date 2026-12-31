// Sends who eats what to the local database, or with --production to Netlify.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { applyMigrations, NetlifyDB } from "@netlify/database-dev";
import pg from "pg";
import { EVENT_HOME, EVENT_SLUG } from "../../../../server/event.ts";
import { createToken, hashToken } from "../../../../server/tokens.ts";
import {
  avoidedBy,
  CONTENT_NAMES,
  GROUPS,
  judge,
  plainName,
  type Content,
  type Diner,
  type DietWord,
  type Exception,
} from "../_menu/diets.ts";
import type { EventDetails } from "../_menu/content.ts";
import { COURSES, DISHES } from "../_menu/menu.ts";
import { paperBackup } from "./paper.ts";

const DATABASE = ".netlify/db";
const DEV_SERVER_STATE = ".netlify/state.json";
const MIGRATIONS = "netlify/database/migrations";
const MESSAGES = "src/components/Recipes/i18n";
const RECIPES = "src/pages/events/2026-nye/_recipes/nl";
const PAPER = "allergieen.html";
const LINK_MINUTES = 15;

/** An exception as it is in the file, for several diners at once. */
type SharedException = Omit<
  Exception,
  "diner" | "replacement" | "name" | "description"
> & {
  diners: string[];
  replacement?: string;
  name?: string;
  description?: string;
};

interface EventData {
  /** Everybody on the guest list, also who eats everything. */
  diners: (Diner & { host?: boolean })[];
  exceptions: SharedException[];
}

const readJson = (path: string): unknown =>
  JSON.parse(readFileSync(path, "utf8"));

const readIngredients = (lang: string) =>
  (
    readJson(join(MESSAGES, `${lang}.json`)) as {
      ingredients: Record<string, { name: string }>;
    }
  ).ingredients;

/**
 * Find the names in the `<Ingredient>` elements of a recipe.
 *
 * @param path the file of the recipe
 * @returns the Dutch names
 */
function namesInRecipe(path: string) {
  const elements = readFileSync(path, "utf8").matchAll(
    /<Ingredient\b[^>]*>([^<]*)<\/Ingredient>/g,
  );
  return new Set(
    [...elements].map(([, name]) => name.replace(/\s+/g, " ").trim()),
  );
}

const isContent = (word: string): word is Content =>
  Object.hasOwn(CONTENT_NAMES, word);
const isDietWord = (word: string): word is DietWord =>
  isContent(word) || Object.hasOwn(GROUPS, word);

/**
 * Find every mistake that could make a dish look safe while it is not.
 *
 * @param data what is in the private file
 * @param data.diners everybody with a diet
 * @param data.exceptions what they get instead
 * @returns the mistakes, in words
 */
function findMistakes({ diners, exceptions }: EventData) {
  const mistakes: string[] = [];
  const names = diners.map(({ name }) => plainName(name));
  const english = readIngredients("en");
  const dutch = readIngredients("nl");

  for (const [index, { name, diet }] of diners.entries()) {
    if (!plainName(name)) {
      mistakes.push(`Person ${index + 1} has no name`);
    }
    if (names.indexOf(plainName(name)) !== index) {
      mistakes.push(`${name} is in the list twice`);
    }
    for (const word of diet.filter((word) => !isDietWord(word))) {
      mistakes.push(`${name}: unknown diet "${String(word)}"`);
    }
  }

  if (!diners.some(({ host }) => host)) {
    mistakes.push("Nobody is the host");
  }

  for (const exception of exceptions) {
    const { dish: id, kind, solves, ingredients } = exception;
    const where = `${id}, ${exception.diners.join(" and ")}`;
    const dish = DISHES.find((other) => other.id === id);
    if (!dish) {
      mistakes.push(`${where}: unknown dish`);
    }
    if (kind !== "own" && kind !== "asked") {
      mistakes.push(`${where}: unknown kind "${String(kind)}"`);
    }
    if (!exception.diners.length) {
      mistakes.push(`${where}: no diners`);
    }

    // Another dish of the same course, or the one that is made for this.
    const others = COURSES.find(({ dishes }) =>
      dishes.some((other) => other.id === id),
    )?.dishes.filter(({ replaces }) => !replaces || replaces === id);
    if (
      exception.replacement &&
      !others?.some((other) => other.id === exception.replacement)
    ) {
      mistakes.push(`${where}: "${exception.replacement}" cannot replace it`);
    }

    for (const name of exception.diners) {
      const diner = diners.find((other) => other.name === name);
      if (!diner) {
        mistakes.push(`${where}: unknown diner ${name}`);
        continue;
      }
      const avoided = avoidedBy(diner);
      for (const word of solves.filter((word) => !avoided.has(word))) {
        mistakes.push(`${where}: ${name} does not avoid "${word}"`);
      }
    }

    for (const word of solves) {
      if (!isContent(word)) {
        mistakes.push(`${where}: unknown word "${String(word)}" in solves`);
      } else if (dish && !dish.contains.includes(word)) {
        mistakes.push(`${where}: the dish does not contain "${word}"`);
      }
    }

    const recipe = join(RECIPES, `${id}.mdx`);
    const inRecipe = existsSync(recipe) ? namesInRecipe(recipe) : undefined;
    for (const ingredient of ingredients) {
      if (!Object.hasOwn(english, ingredient)) {
        mistakes.push(`${where}: unknown ingredient "${ingredient}"`);
      } else if (inRecipe && !inRecipe.has(dutch[ingredient].name)) {
        mistakes.push(
          `${where}: "${dutch[ingredient].name}" (${ingredient}) is not an <Ingredient> of the recipe`,
        );
      }
    }
  }

  for (const { id, replaces } of DISHES) {
    if (replaces && !exceptions.some(({ replacement }) => replacement === id)) {
      mistakes.push(`${id}: nobody gets it instead of ${replaces}`);
    }
  }
  return mistakes;
}

/**
 * Read the private files, and stop at a mistake.
 *
 * @param folder the private folder
 * @returns the guest list, one exception for each diner, and the event
 */
function readData(folder: string) {
  const data = readJson(join(folder, "diners.json")) as EventData;
  const mistakes = findMistakes(data);
  if (mistakes.length) {
    throw new Error(`Nothing was sent:\n- ${mistakes.join("\n- ")}`);
  }
  const exceptions = data.exceptions.flatMap(
    ({
      diners,
      replacement = null,
      name = null,
      description = null,
      ...exception
    }) =>
      diners.map((diner): Exception => ({
        ...exception,
        replacement,
        name,
        description,
        diner,
      })),
  );
  const details = readJson(join(folder, "event.json")) as EventDetails;
  if (!details.footer || !details.wrongNames) {
    throw new Error("event.json needs a footer and wrongNames");
  }
  return { diners: data.diners, exceptions, details };
}

type Data = ReturnType<typeof readData>;

function printTable({ diners: everybody, exceptions }: Data) {
  const diners = everybody.filter(({ diet }) => diet.length > 0);
  const table = DISHES.map((dish) => {
    const { only, replaced, cannot, own, asked } = judge(
      dish,
      diners,
      exceptions,
    );
    const cells = diners.map(({ name }): [string, string] => {
      if (only && !only.includes(name)) {
        return [name, ""];
      }
      const instead = replaced.find((other) => other.diners.includes(name));
      if (instead) {
        return [name, `> ${instead.dish}`];
      }
      const no = cannot.find(({ diner }) => diner === name);
      if (no) {
        const because = no.because.map((content) => CONTENT_NAMES[content]);
        return [name, `NEE ${because.join(", ")}`];
      }
      const words = [
        own.some((other) => other.diners.includes(name)) ? "eigen" : "",
        asked.some((other) => other.diners.includes(name)) ? "vraag" : "",
      ];
      return [name, words.filter(Boolean).join(" + ") || "ja"];
    });
    return [dish.id, Object.fromEntries(cells)] as const;
  });
  console.table(Object.fromEntries(table));

  const withoutRecipe = DISHES.filter(
    ({ id, hasRecipe }) => hasRecipe && !existsSync(join(RECIPES, `${id}.mdx`)),
  );
  if (withoutRecipe.length) {
    console.warn(
      `No recipe yet, so their ingredients are not checked: ${withoutRecipe.map(({ id }) => id).join(", ")}`,
    );
  }
}

/**
 * Connect, without repeating the address when that fails.
 *
 * @param connectionString the address, with the password in it
 * @returns the client
 */
async function connect(connectionString: string) {
  const client = new pg.Client({ connectionString });
  try {
    await client.connect();
  } catch (error) {
    const { code, message } = error as NodeJS.ErrnoException;
    throw new Error(`No connection to the database: ${code ?? message}`, {
      cause: error,
    });
  }
  return client;
}

function productionAddress() {
  const { DATABASE_URL } = process.env;
  if (!DATABASE_URL || !URL.canParse(DATABASE_URL)) {
    throw new Error(
      "Set DATABASE_URL in .env to the read-write address of the database",
    );
  }
  const address = new URL(DATABASE_URL);
  // Netlify writes "require", which pg 9 will check less strictly.
  address.searchParams.set("sslmode", "verify-full");
  return address.href;
}

/**
 * Connect to the database of the dev server.
 *
 * Only one process can open its files, so a running dev server has to share
 * its connection.
 *
 * @returns the client, or nothing when the dev server does not run
 */
async function connectToDevServer() {
  try {
    const { dbConnectionString } = readJson(DEV_SERVER_STATE) as {
      dbConnectionString: string;
    };
    return await connect(dbConnectionString);
  } catch {
    return undefined;
  }
}

async function inTransaction<T>(client: pg.Client, run: () => Promise<T>) {
  await client.query("BEGIN");
  try {
    const result = await run();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function migrate(client: pg.Client) {
  const executor = {
    exec: (sql: string) => client.query(sql),
    query: async <T>(sql: string, params?: unknown[]) => {
      const { rows } = await client.query(sql, params);
      return { rows: rows as T[] };
    },
  };
  await applyMigrations(
    {
      ...executor,
      transaction: (run) => inTransaction(client, () => run(executor)),
    },
    MIGRATIONS,
  );
}

/**
 * Save the guest list, and give the people their id.
 *
 * Somebody who is already on it keeps the same row, because their phone is
 * logged in as that person.
 *
 * @param client the connection
 * @param diners the guest list from the file
 * @returns the ids by name
 */
async function pushGuests(client: pg.Client, diners: Data["diners"]) {
  const { rows: known } = await client.query<{ id: string; name: string }>(
    `SELECT id, name FROM guests
     JOIN guest_events ON guest_events.guest_id = guests.id
     WHERE event_slug = $1`,
    [EVENT_SLUG],
  );
  const ids = new Map<string, string>();

  for (const { name, diet, host = false } of diners) {
    const same = known.find(
      (other) => plainName(other.name) === plainName(name),
    );
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO guests (id, name, diet)
       VALUES (coalesce($1::uuid, gen_random_uuid()), $2, $3)
       ON CONFLICT (id) DO UPDATE
       SET name = excluded.name, diet = excluded.diet
       RETURNING id`,
      [same?.id, name, diet],
    );
    const [{ id }] = rows;
    ids.set(name, id);
    await client.query(
      `INSERT INTO guest_events (guest_id, event_slug, is_host)
       VALUES ($1, $2, $3)
       ON CONFLICT (guest_id, event_slug) DO UPDATE
       SET is_host = excluded.is_host`,
      [id, EVENT_SLUG, host],
    );
  }

  const left = known.filter(({ id }) => ![...ids.values()].includes(id));
  await client.query(
    "DELETE FROM guest_events WHERE event_slug = $1 AND guest_id = ANY($2)",
    [EVENT_SLUG, left.map(({ id }) => id)],
  );
  return ids;
}

async function push(client: pg.Client, { diners, exceptions, details }: Data) {
  await client.query(
    `INSERT INTO events (slug, details) VALUES ($1, $2)
     ON CONFLICT (slug) DO UPDATE
     SET details = excluded.details, updated_at = now()`,
    [EVENT_SLUG, details],
  );
  const ids = await pushGuests(client, diners);
  await client.query("DELETE FROM exceptions");
  for (const exception of exceptions) {
    const { dish, diner, kind, solves, ingredients, note } = exception;
    const { replacement, name, description } = exception;
    await client.query(
      `INSERT INTO exceptions
         (dish, guest_id, kind, solves, ingredients, note, replacement, name,
          description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        dish,
        ids.get(diner),
        kind,
        solves,
        ingredients,
        note,
        replacement,
        name,
        description,
      ],
    );
  }
  console.log(
    `${diners.length} people on the guest list, ${exceptions.length} exceptions`,
  );
}

/**
 * Delete what only the evening needs. The event and its guest list stay.
 *
 * @param client the connection
 */
async function clear(client: pg.Client) {
  for (const table of ["timers", "progress", "exceptions", "shares"]) {
    await client.query(`DELETE FROM ${table}`);
  }
  console.log("Deleted all exceptions, share links, guest sessions and timers");
}

async function addLoginLink(client: pg.Client, origin: string) {
  const token = createToken();
  await client.query(
    `INSERT INTO owner_tokens (hash, purpose, expires_at)
     VALUES ($1, 'login', now() + make_interval(mins => $2))`,
    [hashToken(token), LINK_MINUTES],
  );
  console.log(
    `Works once, for ${LINK_MINUTES} minutes:\n${origin}${EVENT_HOME}login/open?token=${token}`,
  );
}

/**
 * Run something on the chosen database, all of it or nothing.
 *
 * @param isProduction whether to use the live database
 * @param run what to do
 */
async function withDatabase(
  isProduction: boolean,
  run: (client: pg.Client) => Promise<void>,
) {
  let local: NetlifyDB | undefined;
  let client: pg.Client | undefined;
  try {
    if (isProduction) {
      client = await connect(productionAddress());
    } else {
      client = await connectToDevServer();
      if (!client) {
        local = new NetlifyDB({ directory: DATABASE });
        client = await connect(await local.start());
      }
      await migrate(client);
    }
    const target = client;
    await inTransaction(target, () => run(target));
    console.log(
      `Done in the ${isProduction ? "production" : "local"} database.`,
    );
  } finally {
    await client?.end();
    await local?.stop();
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      production: { type: "boolean", default: false },
      check: { type: "boolean", default: false },
      clear: { type: "boolean", default: false },
      "login-link": { type: "boolean", default: false },
    },
  });
  const { production, check } = values;
  if ([check, values.clear, values["login-link"]].filter(Boolean).length > 1) {
    throw new Error("Use one of --check, --clear and --login-link");
  }

  if (values.clear) {
    await withDatabase(production, clear);
    return;
  }
  if (values["login-link"]) {
    const origin = production
      ? "https://www.derk-jan.com"
      : "http://localhost:4321";
    await withDatabase(production, (client) => addLoginLink(client, origin));
    return;
  }

  const folder = process.env.EVENT_DATA;
  if (!folder) {
    throw new Error("Set EVENT_DATA in .env to the private folder");
  }
  const data = readData(folder);
  printTable(data);
  const paper = join(folder, PAPER);
  writeFileSync(paper, paperBackup(data.diners, data.exceptions));
  console.log(`Wrote ${paper}`);
  if (!check) {
    await withDatabase(production, (client) => push(client, data));
  }
}

try {
  await main();
} catch (error) {
  // Not the whole error: it can hold the address of the database.
  const { message, code } = error as NodeJS.ErrnoException;
  console.error(message || code);
  process.exitCode = 1;
}
