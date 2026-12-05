import Link from "next/link";
import { redirect } from "next/navigation";
import { StoreIcon } from "lucide-react";
import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import { listStoreCouriers } from "@/lib/couriers/queries";
import { findSellerStoreWithBuilding } from "@/lib/stores/queries";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import {
  SellerCouriersManager,
  type SerializedCourierItem,
} from "@/components/seller/seller-couriers-manager";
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

export default async function SellerCouriersPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "SELLER") {
    return <AccessDenied user={user} />;
  }

  const db = await getDb();
  const store = await findSellerStoreWithBuilding(db, user.id);

  if (!store) {
    return (
      <AppShell user={user}>
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <StoreIcon />
            </EmptyMedia>
            <EmptyTitle>Buat Profil Store Terlebih Dahulu</EmptyTitle>
            <EmptyDescription>
              Anda perlu menyiapkan Store di Building operasional sebelum
              menambahkan akun Courier internal.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/seller">Siapkan Store</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </AppShell>
    );
  }

  const rows = await listStoreCouriers(db, store.id);
  const initialCouriers: SerializedCourierItem[] = rows.map((courier) => ({
    id: courier.id,
    name: courier.name,
    email: courier.email,
    phone: courier.phone,
    role: "COURIER",
    isActive: courier.isActive,
    createdAt: courier.createdAt.toISOString(),
    updatedAt: courier.updatedAt.toISOString(),
  }));

  return (
    <AppShell user={user}>
      <SellerCouriersManager
        storeName={store.name}
        initialCouriers={initialCouriers}
      />
    </AppShell>
  );
}
