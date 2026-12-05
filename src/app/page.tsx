import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import { listPublicActiveBuildings } from "@/lib/buyer/queries";
import { isDemoLocationEnabled } from "@/lib/geo/demo-mode";
import { BuildingDiscovery } from "@/components/buyer/building-discovery";
import { BuyerHeader } from "@/components/buyer/buyer-header";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [db, user] = await Promise.all([getDb(), getServerSessionUser()]);
  const buildings = await listPublicActiveBuildings(db);
  const demoEnabled = isDemoLocationEnabled();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BuyerHeader user={user} />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">
        <BuildingDiscovery buildings={buildings} demoEnabled={demoEnabled} />
      </main>
    </div>
  );
}
