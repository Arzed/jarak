import {
  AppShellSkeleton,
  SellerCatalogSkeleton,
} from "@/components/skeletons/page-skeletons";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <SellerCatalogSkeleton />
    </AppShellSkeleton>
  );
}
