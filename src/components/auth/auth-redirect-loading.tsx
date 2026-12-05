"use client";

import { CheckCircle2Icon, MapPinIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

export function AuthRedirectLoading({
  badgeLabel = "Login berhasil",
  title = "Menyiapkan Dashboard Anda...",
  subtitle = "Mengambil data terbaru sebelum membuka halaman...",
}: {
  badgeLabel?: string;
  title?: string;
  subtitle?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10"
    >
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="flex items-center gap-3 font-heading text-xl font-bold tracking-tight text-foreground">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <MapPinIcon className="size-5" />
          </span>
          <span>jarak.id</span>
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <Badge variant="secondary" className="gap-1.5 px-3 py-1">
            <CheckCircle2Icon className="size-3.5 text-primary" />
            <span>{badgeLabel}</span>
          </Badge>
          <h1 className="font-heading text-xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner className="size-4 text-primary" />
            <span>{subtitle}</span>
          </p>
        </div>

        <Card className="w-full">
          <CardHeader className="gap-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-64" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1.5 rounded-lg border p-2.5">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-6 w-10" />
              </div>
              <div className="flex flex-col gap-1.5 rounded-lg border p-2.5">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-6 w-10" />
              </div>
              <div className="flex flex-col gap-1.5 rounded-lg border p-2.5">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-6 w-10" />
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
