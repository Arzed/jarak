import {
  AppShellSkeleton,
  OrderQueueSkeleton,
} from "@/components/skeletons/page-skeletons";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <OrderQueueSkeleton />
    </AppShellSkeleton>
  );
}
