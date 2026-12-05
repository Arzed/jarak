import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { getServerSessionUser } from "@/lib/auth/session";
import { getPublicStoreCatalog } from "@/lib/buyer/queries";
import { isDemoLocationEnabled } from "@/lib/geo/demo-mode";
import { BuyerHeader } from "@/components/buyer/buyer-header";
import { StoreCatalogBrowser } from "@/components/buyer/store-catalog-browser";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export default async function PublicStorePage({
  params,
}: {
  params: Promise<{ slug: string; storeId: string }>;
}) {
  const { slug, storeId } = await params;
  if (!uuidSchema.safeParse(storeId).success) {
    notFound();
  }

  const [db, user] = await Promise.all([getDb(), getServerSessionUser()]);
  const catalog = await getPublicStoreCatalog(db, slug, storeId);

  if (!catalog) {
    notFound();
  }

  const demoEnabled = isDemoLocationEnabled();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BuyerHeader
        user={user}
        backHref={`/b/${catalog.building.slug}`}
        backLabel={catalog.building.name}
      />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">
        <StoreCatalogBrowser
          building={catalog.building}
          store={catalog.store}
          categories={catalog.categories}
          products={catalog.products}
          demoEnabled={demoEnabled}
        />
      </main>
    </div>
  );
}
