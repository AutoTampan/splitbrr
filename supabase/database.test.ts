import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type FunctionName, callAs, createDatabase } from "../e2e/stand-ins/database";

type Key = { id: string; secret: string };
const dinner = { bill: "dinner" };

let db: PGlite;
const call = (name: FunctionName, args: Record<string, unknown>) => callAs(db, "anon", name, args);
const save = (data: unknown, key?: Partial<Key>, network = "home") =>
  call("save_bill", {
    p_data: data,
    p_id: key?.id ?? null,
    p_secret: key?.secret ?? null,
    p_network: network,
  }) as Promise<Key | null>;
const read = (id: string) => call("get_bill", { p_id: id });
const scan = (browser: string, network = "home") => call("take_scan", { p_browser: browser, p_network: network });
const runJob = async (name: string) => {
  const { rows } = await db.query<{ command: string }>("select command from cron.job where jobname = $1", [name]);
  await db.exec(rows[0].command);
};
const count = async (table: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from private.${table}`)).rows[0].n;

beforeAll(async () => {
  db = await createDatabase();
});
beforeEach(() => db.exec("reset role; truncate private.shared_bills, private.scan_counts, private.link_counts"));

describe("what a stranger can reach", () => {
  it.each(["anon", "authenticated"])("%s can't touch the tables", async (role) => {
    await save(dinner);
    await db.exec(`set role ${role}`);
    for (const table of ["shared_bills", "scan_counts", "link_counts"]) {
      await expect(db.query(`select * from private.${table}`)).rejects.toThrow("permission denied");
      await expect(db.query(`delete from private.${table}`)).rejects.toThrow("permission denied");
    }
    await expect(db.query("update private.shared_bills set data = '{}'")).rejects.toThrow("permission denied");
  });

  it("offers three functions, one in two versions, through the API, and nothing else", async () => {
    const { rows } = await db.query<{ name: string }>(`
      select proname as name from pg_proc
      where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
      union all
      select relname from pg_class where relnamespace = 'public'::regnamespace
      order by name`);
    expect(rows.map((row) => row.name)).toEqual(["get_bill", "save_bill", "save_bill", "take_scan"]);
  });

  it.each<[FunctionName, Record<string, unknown>]>([
    ["get_bill", { p_id: "x" }],
    ["save_bill", { p_data: dinner }],
    ["take_scan", { p_browser: "b", p_network: "n" }],
  ])("keeps %s from signed-in accounts, which the app doesn't have", async (name, args) => {
    await expect(callAs(db, "authenticated", name, args)).rejects.toThrow("permission denied");
  });
});

describe("shared bills", () => {
  it("opens with the id, and never shows the secret", async () => {
    const key = await save(dinner);
    expect(key).toEqual({ id: expect.stringMatching(/^[\w-]{16}$/), secret: expect.stringMatching(/^[0-9a-f]{48}$/) });
    expect(await read(key!.id)).toEqual(dinner);
  });

  it("stores only a hash of the secret", async () => {
    const key = await save(dinner);
    const { rows } = await db.query<{ row: string }>("select b::text as row from private.shared_bills b");
    expect(rows[0].row).toContain(key!.id);
    expect(rows[0].row).not.toContain(key!.secret);
  });

  it("changes only for someone who holds the secret", async () => {
    const mine = (await save(dinner))!;
    const theirs = (await save({ bill: "lunch" }))!;
    const forged = { bill: "forged" };
    expect(await save(forged, { id: mine.id })).toBeNull();
    expect(await save(forged, { id: mine.id, secret: "" })).toBeNull();
    expect(await save(forged, { id: mine.id, secret: theirs.secret })).toBeNull();
    expect(await read(mine.id)).toEqual(dinner);

    expect(await save({ bill: "fixed" }, mine)).toEqual(mine);
    expect(await read(mine.id)).toEqual({ bill: "fixed" });
    expect(await read(theirs.id)).toEqual({ bill: "lunch" });
  });

  it.each(["", "%", "*", "' or true --"])("finds nothing for the id %j", async (id) => {
    await save(dinner);
    expect(await read(id)).toBeNull();
  });

  it("closes after 30 days, even with the secret, and is then deleted", async () => {
    const old = (await save(dinner))!;
    const fresh = (await save(dinner))!;
    await db.query("update private.shared_bills set expires_at = expires_at - interval '30 days' where id = $1", [old.id]);
    expect(await read(old.id)).toBeNull();
    expect(await save({ bill: "revived" }, old)).toBeNull();

    await runJob("delete-expired-bills");
    expect(await count("shared_bills")).toBe(1);
    expect(await read(fresh.id)).toEqual(dinner);
  });

  it("refuses a bill that is far too large", async () => {
    await expect(save({ bill: "x".repeat(40_000) })).rejects.toThrow("bill too large");
  });

  it("stops a script from filling the database", async () => {
    await db.exec(`insert into private.shared_bills (id, secret_hash, data)
      select 'bill-' || n, '', '{}' from generate_series(1, 299) n`);
    expect(await save(dinner)).not.toBeNull();
    await expect(save(dinner)).rejects.toThrow("too many bills");
  });
});

describe("limits on new links", () => {
  const used = (network: string, links: number, hoursAgo = 0) =>
    db.query("insert into private.link_counts values (date_trunc('hour', now()) - $3 * interval '1 hour', $1, $2)", [
      network,
      links,
      hoursAgo,
    ]);

  it("gives one network 60 an hour, and leaves the others alone", async () => {
    await used("cafe", 59);
    const last = await save(dinner, undefined, "cafe");
    expect(last).not.toBeNull();
    await expect(save(dinner, undefined, "cafe")).rejects.toMatchObject({ code: "53400" });
    expect(await save(dinner, undefined, "elsewhere")).not.toBeNull();
    // Changing a bill that is already shared keeps working.
    expect(await save({ bill: "fixed" }, last!, "cafe")).toEqual(last);
  });

  it("starts again the next hour", async () => {
    await used("cafe", 60, 1);
    expect(await save(dinner, undefined, "cafe")).not.toBeNull();
  });

  it("gives one network 200 a day", async () => {
    for (let hour = 1; hour <= 4; hour++) await used("cafe", 50, hour);
    await expect(save(dinner, undefined, "cafe")).rejects.toThrow("too many bills from this network");
    await db.exec("update private.link_counts set hour = hour - interval '20 hours'");
    expect(await save(dinner, undefined, "cafe")).not.toBeNull();
  });

  it("counts callers that don't say where they are as one network", async () => {
    await used("unknown", 60);
    await expect(call("save_bill", { p_data: dinner })).rejects.toThrow("too many bills from this network");
  });

  it("forgets the networks after a day", async () => {
    await used("cafe", 5, 26);
    await used("home", 5, 23);
    await runJob("delete-old-link-counts");
    expect(await count("link_counts")).toBe(1);
  });
});

describe("scan limits", () => {
  const used = (who: string, scans: number) =>
    db.query("insert into private.scan_counts values ((now() at time zone 'Asia/Jakarta')::date, $1, $2)", [who, scans]);

  it("gives one browser 10 scans a day", async () => {
    for (let i = 0; i < 10; i++) expect(await scan("mine")).toBe(true);
    expect(await scan("mine")).toBe(false);
    expect(await scan("someone else's")).toBe(true);
  });

  it("gives one network 60 scans a day", async () => {
    await used("network:cafe", 59);
    expect(await scan("a", "cafe")).toBe(true);
    expect(await scan("b", "cafe")).toBe(false);
    expect(await scan("b", "home")).toBe(true);
  });

  it("gives the whole app 200 scans a day", async () => {
    await used("app", 199);
    expect(await scan("a")).toBe(true);
    expect(await scan("b", "elsewhere")).toBe(false);
  });

  it("doesn't count a refused scan", async () => {
    await used("browser:mine", 10);
    expect(await scan("mine")).toBe(false);
    expect(await count("scan_counts")).toBe(1);
  });

  it("starts again the next day, and forgets the day before", async () => {
    await used("browser:mine", 10);
    await db.exec("update private.scan_counts set day = day - 1");
    expect(await scan("mine")).toBe(true);
    await runJob("delete-old-scan-counts");
    expect(await count("scan_counts")).toBe(3);
  });
});
