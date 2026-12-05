import { redirect } from "next/navigation";
import { StoreIcon } from "lucide-react";
import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import { findCourierStoreWithBuilding } from "@/lib/couriers/queries";
import { listCourierQueueOrders } from "@/lib/orders/queries";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import { CourierQueueDashboard } from "@/components/courier/courier-queue-dashboard";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const dynamic = "force-dynamic";

export default async function CourierDashboardPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "COURIER") {
    return <AccessDenied user={user} />;
  }

  const db = await getDb();
  const assignment = await findCourierStoreWithBuilding(db, user.id);

  if (!assignment) {
    return (
      <AppShell user={user}>
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <StoreIcon />
            </EmptyMedia>
            <EmptyTitle>Store Tidak Ditemukan</EmptyTitle>
            <EmptyDescription>
              Akun Courier Anda belum terhubung ke Store operasional. Hubungi
              Seller pemilik Store Anda.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </AppShell>
    );
  }

  const initialOrders = await listCourierQueueOrders(
    db,
    assignment.store.id,
    user.id,
  );

  return (
    <AppShell user={user}>
      <CourierQueueDashboard
        courierName={user.name}
        storeName={assignment.store.name}
        buildingName={assignment.building.name}
        initialOrders={initialOrders}
      />
    </AppShell>
  );
}
