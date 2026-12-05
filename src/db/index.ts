import fs from "node:fs";
import path from "node:path";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import ws from "ws";
import * as schema from "./schema";

export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

declare global {
  var __jarakDbPromise: Promise<AppDb> | undefined;
  var __jarakTestDb: AppDb | null | undefined;
}

export function setTestDb(db: AppDb | null): void {
  globalThis.__jarakTestDb = db;
}

async function createDb(): Promise<AppDb> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (url.startsWith("pglite://")) {
    const dataDir = url.slice("pglite://".length);
    if (dataDir && dataDir !== "memory") {
      fs.mkdirSync(path.dirname(path.resolve(dataDir)), { recursive: true });
    }
    const [{ PGlite }, { drizzle: drizzlePglite }, { migrate }] =
      await Promise.all([
        import("@electric-sql/pglite"),
        import("drizzle-orm/pglite"),
        import("drizzle-orm/pglite/migrator"),
      ]);
    const client =
      dataDir && dataDir !== "memory" ? new PGlite(dataDir) : new PGlite();
    const db = drizzlePglite(client, { schema }) as unknown as AppDb;
    await migrate(
      db as unknown as Parameters<typeof migrate>[0],
      { migrationsFolder: path.resolve(process.cwd(), "drizzle") },
    );
    return db;
  }

  neonConfig.webSocketConstructor = ws;
  neonConfig.poolQueryViaFetch = true;
  const pool = new Pool({ connectionString: url });
  pool.on("error", (err: Error) => {
    console.error("Neon pool error:", err);
  });
  return drizzleNeon(pool, { schema }) as unknown as AppDb;
}

export async function getDb(): Promise<AppDb> {
  if (globalThis.__jarakTestDb) {
    return globalThis.__jarakTestDb;
  }
  if (!globalThis.__jarakDbPromise) {
    globalThis.__jarakDbPromise = createDb().catch((err) => {
      globalThis.__jarakDbPromise = undefined;
      throw err;
    });
  }
  return globalThis.__jarakDbPromise;
}
