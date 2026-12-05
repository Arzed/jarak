import Link from "next/link";
import { redirect } from "next/navigation";
import { StoreIcon } from "lucide-react";
import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import { listStoreCatalog } from "@/lib/catalog/queries";
import { findSellerStoreWithBuilding } from "@/lib/stores/queries";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import { SellerCatalogManager } from "@/components/seller/catalog-manager";
import type {
  CatalogCategoryItem,
  CatalogProductItem,
} from "@/components/seller/catalog-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const dynamic = "force-dynamic";

export default async function SellerCatalogPage() {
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
        <Card>
          <CardContent className="py-10">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <StoreIcon />
                </EmptyMedia>
                <EmptyTitle>Buat Profil Store Terlebih Dahulu</EmptyTitle>
                <EmptyDescription>
                  Anda perlu menyiapkan Store di Building operasional sebelum
                  menambahkan Product Category dan Product.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild>
                  <Link href="/seller">Siapkan Store</Link>
                </Button>
              </EmptyContent>
            </Empty>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const catalog = await listStoreCatalog(db, store.id);

  const initialCategories: CatalogCategoryItem[] = catalog.categories.map(
    (category) => ({
      ...category,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    }),
  );

  const initialProducts: CatalogProductItem[] = catalog.products.map(
    (product) => ({
      ...product,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
      variants: product.variants.map((variant) => ({
        ...variant,
        createdAt: variant.createdAt.toISOString(),
        updatedAt: variant.updatedAt.toISOString(),
      })),
    }),
  );

  return (
    <AppShell user={user}>
      <SellerCatalogManager
        storeName={store.name}
        initialCategories={initialCategories}
        initialProducts={initialProducts}
      />
    </AppShell>
  );
}
