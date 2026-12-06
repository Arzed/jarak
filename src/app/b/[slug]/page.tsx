import { notFound } from "next/navigation";
import { getServerSessionUser } from "@/lib/auth/session";
import {
  getCachedPublicBuildingBySlug,
  getCachedPublicBuildingStores,
} from "@/lib/buyer/queries";
import { isDemoLocationEnabled } from "@/lib/geo/demo-mode";
import { BuildingStoreBrowser } from "@/components/buyer/building-store-browser";
import { BuyerFooter } from "@/components/buyer/buyer-footer";
import { BuyerHeader } from "@/components/buyer/buyer-header";

export const dynamic = "force-dynamic";

export default async function BuildingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [building, user] = await Promise.all([
    getCachedPublicBuildingBySlug(slug),
    getServerSessionUser(),
  ]);

  if (!building) {
    notFound();
  }

  const stores = await getCachedPublicBuildingStores(building.id);
  const demoEnabled = isDemoLocationEnabled();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BuyerHeader user={user} backHref="/" backLabel="Pilih Lokasi" />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">
        <BuildingStoreBrowser
          building={building}
          initialStores={stores}
          demoEnabled={demoEnabled}
        />
      </main>
      <BuyerFooter user={user} />
    </div>
  );
}
