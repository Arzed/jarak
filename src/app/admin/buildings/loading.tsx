import {
  AppShellSkeleton,
  TableDashboardSkeleton,
} from "@/components/skeletons/page-skeletons";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <TableDashboardSkeleton statsCount={3} />
    </AppShellSkeleton>
  );
}
