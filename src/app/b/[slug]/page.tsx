import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import {
  getPublicBuildingBySlug,
  listPublicBuildingStores,
} from "@/lib/buyer/queries";
import { isDemoLocationEnabled } from "@/lib/geo/demo-mode";
import { BuildingStoreBrowser } from "@/components/buyer/building-store-browser";
import { BuyerHeader } from "@/components/buyer/buyer-header";

export const dynamic = "force-dynamic";

export default async function BuildingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [db, user] = await Promise.all([getDb(), getServerSessionUser()]);
  const building = await getPublicBuildingBySlug(db, slug);

  if (!building) {
    notFound();
  }

  const stores = await listPublicBuildingStores(db, building.id);
  const demoEnabled = isDemoLocationEnabled();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BuyerHeader user={user} backHref="/" backLabel="Semua Building" />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">
        <BuildingStoreBrowser
          building={building}
          initialStores={stores}
          demoEnabled={demoEnabled}
        />
      </main>
    </div>
  );
}
