"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function ReplaceCartAlertDialog({
  open,
  conflictStoreName,
  targetStoreName,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  conflictStoreName: string | null;
  targetStoreName: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Ganti Keranjang dari Warung Lain?</AlertDialogTitle>
          <AlertDialogDescription>
            Keranjang Anda saat ini berisi menu dari {conflictStoreName}. Setiap
            pesanan hanya berlaku untuk satu warung. Ganti isi keranjang dengan
            menu dari {targetStoreName}?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            Ganti Keranjang
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
