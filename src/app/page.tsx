import { getServerSessionUser } from "@/lib/auth/session";
import { getCachedPublicActiveBuildings } from "@/lib/buyer/queries";
import { isDemoLocationEnabled } from "@/lib/geo/demo-mode";
import { BuildingDiscovery } from "@/components/buyer/building-discovery";
import { BuyerFooter } from "@/components/buyer/buyer-footer";
import { BuyerHeader } from "@/components/buyer/buyer-header";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [buildings, user] = await Promise.all([
    getCachedPublicActiveBuildings(),
    getServerSessionUser(),
  ]);
  const demoEnabled = isDemoLocationEnabled();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BuyerHeader user={user} />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">
        <BuildingDiscovery buildings={buildings} demoEnabled={demoEnabled} />
      </main>
      <BuyerFooter user={user} />
    </div>
  );
}
