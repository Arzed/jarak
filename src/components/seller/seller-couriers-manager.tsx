"use client";

import { useState } from "react";
import { PencilIcon, PlusIcon, TruckIcon } from "lucide-react";
import { toast } from "sonner";
import type { SafeUser } from "@/db/schema";
import { CourierFormDialog } from "@/components/seller/courier-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";

export interface SerializedCourierItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: "COURIER";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function toSafeUser(item: SerializedCourierItem): SafeUser {
  return {
    ...item,
    createdAt: new Date(item.createdAt),
    updatedAt: new Date(item.updatedAt),
  };
}

function toSerializedCourier(user: SafeUser): SerializedCourierItem {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: "COURIER",
    isActive: user.isActive,
    createdAt: new Date(user.createdAt).toISOString(),
    updatedAt: new Date(user.updatedAt).toISOString(),
  };
}

export function SellerCouriersManager({
  storeName,
  initialCouriers,
}: {
  storeName: string;
  initialCouriers: SerializedCourierItem[];
}) {
  const [couriers, setCouriers] =
    useState<SerializedCourierItem[]>(initialCouriers);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCourier, setEditingCourier] = useState<SafeUser | null>(null);
  const [togglingCourierId, setTogglingCourierId] = useState<string | null>(
    null,
  );

  function handleSaved(saved: SafeUser, mode: "create" | "edit") {
    const serialized = toSerializedCourier(saved);
    setCouriers((prev) =>
      mode === "create"
        ? [...prev, serialized].sort((a, b) => a.name.localeCompare(b.name))
        : prev.map((c) => (c.id === serialized.id ? serialized : c)),
    );
  }

  async function handleToggleActive(
    courier: SerializedCourierItem,
    checked: boolean,
  ) {
    setTogglingCourierId(courier.id);
    try {
      const response = await fetch(`/api/seller/couriers/${courier.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: checked }),
      });
      const data = (await response.json()) as {
        courier?: SafeUser;
        error?: string;
      };
      if (!response.ok || !data.courier) {
        toast.error(data.error ?? "Gagal mengubah status Courier");
        return;
      }

      const serialized = toSerializedCourier(data.courier);
      setCouriers((prev) =>
        prev.map((c) => (c.id === serialized.id ? serialized : c)),
      );
      toast.success(
        checked
          ? `Courier ${courier.name} diaktifkan`
          : `Courier ${courier.name} dinonaktifkan dan sesinya dicabut`,
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status Courier");
    } finally {
      setTogglingCourierId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Courier {storeName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun Courier internal yang mengantar Order milik Store Anda.
          </p>
        </div>

        <Button
          type="button"
          className="min-h-10"
          onClick={() => {
            setEditingCourier(null);
            setDialogOpen(true);
          }}
        >
          <PlusIcon data-icon="inline-start" />
          <span>Tambah Courier</span>
        </Button>
      </div>

      {couriers.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TruckIcon />
            </EmptyMedia>
            <EmptyTitle>Belum Ada Akun Courier</EmptyTitle>
            <EmptyDescription>
              Anda tetap dapat mengantar Order sendiri dari Dashboard Order, atau
              tambahkan akun Courier internal untuk membantu pengantaran.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              onClick={() => {
                setEditingCourier(null);
                setDialogOpen(true);
              }}
            >
              <PlusIcon data-icon="inline-start" />
              <span>Tambah Courier</span>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {couriers.map((courier) => (
            <Card key={courier.id}>
              <CardHeader>
                <CardTitle>{courier.name}</CardTitle>
                <CardDescription>
                  {[courier.email, courier.phone]
                    .filter(Boolean)
                    .join(" · ") || "Tidak ada kontak"}
                </CardDescription>
                <CardAction>
                  <Badge
                    variant={courier.isActive ? "secondary" : "destructive"}
                  >
                    {courier.isActive ? "Active" : "Inactive"}
                  </Badge>
                </CardAction>
              </CardHeader>

              <CardContent>
                <Field orientation="horizontal">
                  <FieldLabel
                    htmlFor={`courier-active-${courier.id}`}
                    className="flex-1"
                  >
                    Izinkan Courier login & mengambil Order
                  </FieldLabel>
                  <Switch
                    id={`courier-active-${courier.id}`}
                    aria-label={`Status aktif ${courier.name}`}
                    checked={courier.isActive}
                    disabled={togglingCourierId === courier.id}
                    onCheckedChange={(checked) =>
                      void handleToggleActive(courier, checked)
                    }
                  />
                </Field>
              </CardContent>

              <CardFooter className="justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingCourier(toSafeUser(courier));
                    setDialogOpen(true);
                  }}
                >
                  <PencilIcon data-icon="inline-start" />
                  <span>Edit</span>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <CourierFormDialog
        open={dialogOpen}
        courier={editingCourier}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingCourier(null);
        }}
        onSaved={handleSaved}
      />
    </div>
  );
}
