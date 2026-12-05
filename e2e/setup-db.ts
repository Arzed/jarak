import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { AppDb } from "../src/db";
import * as schema from "../src/db/schema";
import { seedSuperAdmin } from "../src/db/seed-super-admin";

async function main() {
  const url = process.env.DATABASE_URL ?? "pglite://.local/e2e-test";
  if (!url.startsWith("pglite://")) {
    throw new Error(`Expected pglite:// DATABASE_URL for E2E, got: ${url}`);
  }

  const dataDir = path.resolve(url.slice("pglite://".length));
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dataDir), { recursive: true });

  const client = new PGlite(dataDir);
  try {
    const db = drizzle(client, { schema });
    await migrate(db, {
      migrationsFolder: path.resolve(process.cwd(), "drizzle"),
    });
    await seedSuperAdmin(db as unknown as AppDb);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("E2E DB setup failed:", err);
  process.exit(1);
});
