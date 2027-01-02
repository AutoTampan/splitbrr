import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const migrations = join(import.meta.dirname, "../../supabase/migrations");

/**
 * What the live database starts with: the API roles and their default rights, pgcrypto and pg_cron.
 * Plain Postgres has no pg_cron, so scheduled jobs are only written down.
 */
const supabase = `
  do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  create schema extensions;
  create extension pgcrypto schema extensions;
  create schema cron;
  create table cron.job (jobname text primary key, schedule text, command text);
  create function cron.schedule(text, text, text) returns void language sql
    as $$ insert into cron.job values ($1, $2, $3) $$;
`;

/** Everything needed to turn an empty Postgres into a copy of the live database, in order. */
export const setup = [
  supabase,
  ...readdirSync(migrations)
    .sort()
    .map((file) => readFileSync(join(migrations, file), "utf8").replace("create extension if not exists pg_cron;", "")),
];

/** A real Postgres, in memory. */
export async function createDatabase() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  for (const sql of setup) await db.exec(sql);
  return db;
}

const parameters = {
  get_bill: { p_id: "text" },
  save_bill: { p_data: "jsonb", p_id: "text", p_secret: "text", p_network: "text" },
  take_scan: { p_browser: "text", p_network: "text" },
};
export type FunctionName = keyof typeof parameters;

/** Calls a function the way Supabase's API does: as the role of a visitor who isn't signed in. */
export function callAs(db: PGlite, role: "anon" | "authenticated", name: FunctionName, args: Record<string, unknown>) {
  const types: Record<string, string> = parameters[name];
  const given = Object.keys(args).filter((key) => key in types);
  const list = given.map((key, i) => `${key} => $${i + 1}::${types[key]}`).join(", ");
  const values = given.map((key) => (types[key] === "jsonb" ? JSON.stringify(args[key]) : args[key]));
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    const { rows } = await tx.query<{ result: unknown }>(`select public.${name}(${list}) as result`, values);
    return rows[0].result;
  });
}
