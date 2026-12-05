import {
  AppShellSkeleton,
  SellerStoreSkeleton,
} from "@/components/skeletons/page-skeletons";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <SellerStoreSkeleton />
    </AppShellSkeleton>
  );
}
