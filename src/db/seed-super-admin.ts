import { pathToFileURL } from "node:url";
import { eq, or } from "drizzle-orm";
import { getDb, type AppDb } from "./index";
import { safeUserColumns, users, type SafeUser } from "./schema";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { hashPassword } from "@/lib/auth/password";

export interface SeedSuperAdminOverrides {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
}

export async function seedSuperAdmin(
  db: AppDb,
  overrides: SeedSuperAdminOverrides = {},
): Promise<SafeUser> {
  const name =
    overrides.name ?? process.env.SEED_SUPER_ADMIN_NAME ?? "Super Admin Jarak";
  const email = normalizeEmail(
    overrides.email ?? process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@jarak.id",
  );
  const phone = normalizePhone(
    overrides.phone ?? process.env.SEED_SUPER_ADMIN_PHONE ?? "628110000001",
  );
  const password =
    overrides.password ??
    process.env.SEED_SUPER_ADMIN_PASSWORD ??
    "admin12345";

  const [existing] = await db
    .select(safeUserColumns)
    .from(users)
    .where(or(eq(users.email, email), eq(users.phone, phone)))
    .limit(1);

  if (existing) {
    return existing;
  }

  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(users)
    .values({
      name,
      email,
      phone,
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    })
    .returning(safeUserColumns);

  return created;
}

async function runCli() {
  await import("dotenv/config");
  const db = await getDb();
  const user = await seedSuperAdmin(db);
  console.log(
    `Super Admin siap: ${user.name} (${user.email ?? user.phone ?? user.id})`,
  );
  process.exit(0);
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  runCli().catch((err) => {
    console.error("Gagal seed Super Admin:", err);
    process.exit(1);
  });
}
