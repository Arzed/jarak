import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { setTestDb, type AppDb } from "@/db";
import * as schema from "@/db/schema";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { resetFallbackPublicCache } from "@/lib/cache/public-cache";

export async function createTestDb(): Promise<{
  db: AppDb;
  cleanup: () => Promise<void>;
}> {
  const client = new PGlite();
  const pgliteDb = drizzle(client, { schema });
  await migrate(pgliteDb, {
    migrationsFolder: path.resolve(process.cwd(), "drizzle"),
  });
  const db = pgliteDb as unknown as AppDb;
  resetFallbackPublicCache();
  setTestDb(db);

  return {
    db,
    cleanup: async () => {
      resetFallbackPublicCache();
      setTestDb(null);
      await client.close();
    },
  };
}

export function extractCookieHeader(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) {
    throw new Error("Expected Set-Cookie header on response");
  }
  const match = new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`).exec(setCookie);
  if (!match) {
    throw new Error(`Missing ${SESSION_COOKIE_NAME} in Set-Cookie: ${setCookie}`);
  }
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

export function jsonRequest(
  url: string,
  init: { method: string; body?: unknown; cookie?: string },
): Request {
  const headers = new Headers();
  if (init.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (init.cookie) {
    headers.set("cookie", init.cookie);
  }
  return new Request(url, {
    method: init.method,
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}
