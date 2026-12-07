import Link from "next/link";
import { redirect } from "next/navigation";
import { StoreIcon } from "lucide-react";
import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import { listSellerStoreOrders } from "@/lib/orders/queries";
import { findSellerStoreWithBuildings } from "@/lib/stores/queries";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import { SellerOrdersDashboard } from "@/components/seller/seller-orders-dashboard";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const dynamic = "force-dynamic";

export default async function SellerOrdersPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "SELLER") {
    return <AccessDenied user={user} />;
  }

  const db = await getDb();
  const store = await findSellerStoreWithBuildings(db, user.id);

  if (!store) {
    return (
      <AppShell user={user}>
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <StoreIcon />
            </EmptyMedia>
            <EmptyTitle>Buat Profil Warung Terlebih Dahulu</EmptyTitle>
            <EmptyDescription>
              Anda perlu menyiapkan warung di gedung operasional sebelum
              menerima dan memantau pesanan dari pembeli.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/seller">Siapkan Warung</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </AppShell>
    );
  }

  const initialOrders = await listSellerStoreOrders(db, store.id);

  return (
    <AppShell user={user}>
      <SellerOrdersDashboard
        storeName={store.name}
        storeIsActive={store.isActive}
        storeBuildings={store.buildings.map((b) => ({
          id: b.id,
          name: b.name,
          isActive: b.isActive,
        }))}
        initialOrders={initialOrders}
      />
    </AppShell>
  );
}
