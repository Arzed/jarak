import { asc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { buildings } from "@/db/schema";
import { getServerSessionUser } from "@/lib/auth/session";
import { listStoresWithDetails } from "@/lib/stores/queries";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import type {
  AdminBuildingOption,
  AdminStoreItem,
} from "@/components/admin/store-moderation-dialog";
import { StoresManager } from "@/components/admin/stores-manager";

export const dynamic = "force-dynamic";

export default async function AdminStoresPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "PLATFORM_ADMIN" && user.role !== "SUPER_ADMIN") {
    return <AccessDenied user={user} />;
  }

  const db = await getDb();
  const [storeRows, buildingRows] = await Promise.all([
    listStoresWithDetails(db),
    db
      .select({
        id: buildings.id,
        name: buildings.name,
        isActive: buildings.isActive,
      })
      .from(buildings)
      .orderBy(asc(buildings.name)),
  ]);

  const initialStores: AdminStoreItem[] = storeRows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    seller: {
      id: row.seller.id,
      name: row.seller.name,
      email: row.seller.email,
      phone: row.seller.phone,
      isActive: row.seller.isActive,
    },
  }));

  const buildingOptions: AdminBuildingOption[] = buildingRows;

  return (
    <AppShell user={user}>
      <StoresManager
        initialStores={initialStores}
        buildings={buildingOptions}
      />
    </AppShell>
  );
}
