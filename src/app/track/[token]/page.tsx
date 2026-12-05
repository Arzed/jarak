import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import { getPublicOrderByTrackingToken } from "@/lib/orders/queries";
import { BuyerHeader } from "@/components/buyer/buyer-header";
import { OrderTracker } from "@/components/buyer/order-tracker";

export const dynamic = "force-dynamic";

export default async function PublicOrderTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const [{ token }, query, db, user] = await Promise.all([
    params,
    searchParams,
    getDb(),
    getServerSessionUser(),
  ]);

  const tracked = await getPublicOrderByTrackingToken(db, token);
  if (!tracked) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BuyerHeader
        user={user}
        backHref={`/b/${tracked.order.buildingSlug}`}
        backLabel={tracked.order.buildingName}
      />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">
        <OrderTracker
          initialOrder={tracked.order}
          trackingUrl={tracked.trackingUrl}
          whatsappUrl={tracked.whatsappUrl}
          justCreated={query.created === "1"}
        />
      </main>
    </div>
  );
}
