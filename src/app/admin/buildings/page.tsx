import { desc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { buildings } from "@/db/schema";
import { getServerSessionUser } from "@/lib/auth/session";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import type { BuildingItem } from "@/components/admin/building-form-dialog";
import { BuildingsManager } from "@/components/admin/buildings-manager";

export const dynamic = "force-dynamic";

export default async function AdminBuildingsPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "PLATFORM_ADMIN" && user.role !== "SUPER_ADMIN") {
    return <AccessDenied user={user} />;
  }

  const db = await getDb();
  const rows = await db
    .select()
    .from(buildings)
    .orderBy(desc(buildings.createdAt));

  const initialBuildings: BuildingItem[] = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  return (
    <AppShell user={user}>
      <BuildingsManager initialBuildings={initialBuildings} />
    </AppShell>
  );
}
