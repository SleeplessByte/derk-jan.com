import { getDatabase } from "@netlify/database";
import type pg from "pg";

let database: ReturnType<typeof getDatabase> | undefined;

function connection() {
  if (!database) {
    database = getDatabase();
    // The database closes idle connections when it suspends. The pool
    // replaces them, but without a listener the error would stop the process.
    (database.pool as pg.Pool).on("error", (error) => {
      console.warn("A database connection closed:", error.message);
    });
  }
  return database;
}

/**
 * Run one query.
 *
 * @param strings the fixed parts of the query
 * @param values the values, which are sent apart from the query
 * @returns the rows
 */
export function sql<Row>(
  strings: TemplateStringsArray,
  ...values: (string | number | null)[]
): Promise<Row[]> {
  return connection()
    .sql<Row>(strings, ...values)
    .execute();
}

/**
 * Run several queries that succeed or fail together.
 *
 * @param run receives the connection that every query has to use
 * @returns what `run` returns
 */
export async function transaction<Result>(
  run: (client: pg.PoolClient) => Promise<Result>,
) {
  const client = await (connection().pool as pg.Pool).connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
