import { notFound } from "next/navigation";
import { z } from "zod";
import { getServerSessionUser } from "@/lib/auth/session";
import { getCachedPublicStoreCatalog } from "@/lib/buyer/queries";
import { isDemoLocationEnabled } from "@/lib/geo/demo-mode";
import { BuyerFooter } from "@/components/buyer/buyer-footer";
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

  const [catalog, user] = await Promise.all([
    getCachedPublicStoreCatalog(slug, storeId),
    getServerSessionUser(),
  ]);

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
      <BuyerFooter user={user} />
    </div>
  );
}
