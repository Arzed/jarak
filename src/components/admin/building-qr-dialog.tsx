"use client";

import Image from "next/image";
import { DownloadIcon, QrCodeIcon } from "lucide-react";
import type { BuildingItem } from "@/components/admin/building-form-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function BuildingQrDialog({
  building,
  onOpenChange,
}: {
  building: BuildingItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={Boolean(building)} onOpenChange={onOpenChange}>
      {building && (
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <QrCodeIcon className="size-5 text-primary" />
              <DialogTitle>Kode QR Gedung</DialogTitle>
            </div>
            <DialogDescription>
              Cetak atau unduh Kode QR untuk {building.name} menuju tautan{" "}
              <span className="font-mono text-foreground">
                /b/{building.slug}
              </span>
              .
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-3 rounded-xl border bg-muted/40 p-6">
            <div className="rounded-lg border bg-card p-3">
              <Image
                src={`/api/admin/buildings/${building.id}/qr?format=svg&disposition=inline`}
                alt={`Kode QR ${building.name}`}
                width={224}
                height={224}
                unoptimized
                className="size-56"
              />
            </div>
            <div className="flex flex-col items-center gap-0.5 text-center">
              <span className="font-heading text-sm font-semibold text-foreground">
                {building.name}
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                /b/{building.slug}
              </span>
            </div>
          </div>

          <DialogFooter className="sm:justify-between">
            <Button
              asChild
              variant="outline"
              className="min-h-10 w-full sm:w-auto"
            >
              <a
                href={`/api/admin/buildings/${building.id}/qr?format=svg`}
                download={`menucepat-qr-${building.slug}.svg`}
              >
                <DownloadIcon data-icon="inline-start" />
                <span>Unduh SVG</span>
              </a>
            </Button>

            <Button asChild className="min-h-10 w-full sm:w-auto">
              <a
                href={`/api/admin/buildings/${building.id}/qr?format=png`}
                download={`menucepat-qr-${building.slug}.png`}
              >
                <DownloadIcon data-icon="inline-start" />
                <span>Unduh PNG</span>
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
