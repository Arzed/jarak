import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { buildings } from "@/db/schema";
import { getServerSessionUser } from "@/lib/auth/session";
import { findSellerStoreWithBuildings } from "@/lib/stores/queries";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import {
  SellerStoreDashboard,
  type SellerStoreItem,
} from "@/components/seller/seller-store-dashboard";
import { StoreSetupForm } from "@/components/seller/store-setup-form";

export const dynamic = "force-dynamic";

export default async function SellerDashboardPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "SELLER") {
    return <AccessDenied user={user} />;
  }

  const db = await getDb();
  const existing = await findSellerStoreWithBuildings(db, user.id);

  if (!existing) {
    const activeBuildings = await db
      .select({
        id: buildings.id,
        name: buildings.name,
        slug: buildings.slug,
        address: buildings.address,
        latitude: buildings.latitude,
        longitude: buildings.longitude,
        radiusMeters: buildings.radiusMeters,
      })
      .from(buildings)
      .where(eq(buildings.isActive, true))
      .orderBy(asc(buildings.name));

    return (
      <AppShell user={user}>
        <StoreSetupForm buildings={activeBuildings} />
      </AppShell>
    );
  }

  const serializedStore: SellerStoreItem = {
    ...existing,
    createdAt: existing.createdAt.toISOString(),
    updatedAt: existing.updatedAt.toISOString(),
  };

  return (
    <AppShell user={user}>
      <SellerStoreDashboard
        key={`${serializedStore.id}-${serializedStore.isActive}`}
        initialStore={serializedStore}
      />
    </AppShell>
  );
}
