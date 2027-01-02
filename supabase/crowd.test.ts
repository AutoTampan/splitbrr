import { randomUUID } from "node:crypto";
import { Client, Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { setup } from "../e2e/stand-ins/database";

/*
 * Many people at the same moment. This needs a Postgres with real connections, where requests can
 * get in each other's way. Runs on GitHub, and locally with TEST_DATABASE_URL set.
 */
const server = process.env.TEST_DATABASE_URL;
const CONNECTIONS = 40;
const name = `splitbrr_crowd_${process.pid}`;

describe.skipIf(!server)("many people at once", () => {
  let owner: Client;
  let everyone: Pool;

  const ask = async (sql: string, values: unknown[]) =>
    (await everyone.query({ text: sql, values, rowMode: "array" })).rows[0][0];
  const save = (data: unknown, id: string | null = null, secret: string | null = null, network: string = randomUUID()) =>
    ask("select public.save_bill($1, $2, $3, $4)", [JSON.stringify(data), id, secret, network]) as Promise<{
      id: string;
      secret: string;
    } | null>;
  const read = (id: string) => ask("select public.get_bill($1)", [id]);
  const scan = (browser: string, network: string) => ask("select public.take_scan($1, $2)", [browser, network]);
  const together = <T>(count: number, act: (i: number) => Promise<T>) =>
    Promise.all(Array.from({ length: count }, (_, i) => act(i)));

  beforeAll(async () => {
    const admin = new Client({ connectionString: server });
    await admin.connect();
    await admin.query(`create database ${name}`);
    await admin.end();
    const url = new URL(server!);
    url.pathname = name;
    owner = new Client({ connectionString: url.href });
    await owner.connect();
    for (const sql of setup) await owner.query(sql);
    everyone = new Pool({ connectionString: url.href, max: CONNECTIONS, options: "-c role=anon" });
  });
  beforeEach(() => owner.query("truncate private.shared_bills, private.scan_counts, private.link_counts"));
  afterAll(async () => {
    await everyone.end();
    await owner.end();
    const admin = new Client({ connectionString: server });
    await admin.connect();
    await admin.query(`drop database ${name}`);
    await admin.end();
  });

  it("gives one browser exactly 10 scans, however fast it taps", async () => {
    const taken = await together(100, () => scan("mine", "home"));
    expect(taken.filter(Boolean)).toHaveLength(10);
  });

  it("never lets the app go over 200 scans", async () => {
    const taken = await together(400, (i) => scan(`browser ${i}`, `network ${i}`));
    expect(taken.filter(Boolean)).toHaveLength(200);
  });

  it("keeps 250 bills apart when they are shared at the same moment", async () => {
    const keys = await together(250, (i) => save({ bill: i }));
    expect(new Set(keys.map((key) => key!.id)).size).toBe(250);
    const bills = await together(250, (i) => read(keys[i]!.id));
    expect(bills).toEqual(keys.map((_, i) => ({ bill: i })));
  });

  it("shows a complete bill to friends while the payer keeps changing it", async () => {
    const version = (n: number) => ({ start: n, food: "x".repeat(5_000), end: n });
    const key = (await save(version(0)))!;
    const seen = await together(400, (i) =>
      i % 10 === 0 ? save(version(i), key.id, key.secret).then(() => null) : read(key.id),
    );
    for (const bill of seen.filter((entry) => entry !== null)) {
      expect(bill).toMatchObject({ start: expect.any(Number), end: (bill as { start: number }).start });
    }
  });

  it("stops at 300 new bills an hour, also when they come all at once", async () => {
    const results = await Promise.allSettled(Array.from({ length: 400 }, (_, i) => save({ bill: i })));
    const saved = results.filter((result) => result.status === "fulfilled").length;
    expect(saved).toBe(300);
  });

  it("gives one network exactly 60 new bills an hour, also all at once", async () => {
    const results = await Promise.allSettled(Array.from({ length: 150 }, (_, i) => save(i, null, null, "script")));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(60);
  });
});
