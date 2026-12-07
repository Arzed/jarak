"use client";

import { useMemo, useState } from "react";
import {
  Building2Icon,
  SearchIcon,
  Settings2Icon,
  StoreIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatCurrencyOrFree } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  StoreModerationDialog,
  type AdminBuildingOption,
  type AdminStoreItem,
} from "@/components/admin/store-moderation-dialog";

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

function StoreActions({
  store,
  toggling,
  onToggle,
  onManage,
}: {
  store: AdminStoreItem;
  toggling: boolean;
  onToggle: (checked: boolean) => void;
  onManage: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <Switch
        aria-label={`Status aktif ${store.name}`}
        checked={store.isActive}
        disabled={toggling}
        onCheckedChange={onToggle}
      />
      <Button variant="outline" size="sm" onClick={onManage}>
        <Settings2Icon data-icon="inline-start" />
        <span>Kelola</span>
      </Button>
    </div>
  );
}

export function StoresManager({
  initialStores,
  buildings,
}: {
  initialStores: AdminStoreItem[];
  buildings: AdminBuildingOption[];
}) {
  const [storeList, setStoreList] = useState<AdminStoreItem[]>(initialStores);
  const [searchQuery, setSearchQuery] = useState("");
  const [buildingFilter, setBuildingFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [managingStore, setManagingStore] = useState<AdminStoreItem | null>(
    null,
  );

  const stats = useMemo(() => {
    const activeCount = storeList.filter((s) => s.isActive).length;
    return [
      { label: "Total Warung", value: storeList.length, tone: "text-foreground" },
      { label: "Aktif", value: activeCount, tone: "text-primary" },
      {
        label: "Nonaktif",
        value: storeList.length - activeCount,
        tone: "text-destructive",
      },
    ];
  }, [storeList]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return storeList.filter((store) => {
      if (
        buildingFilter !== "ALL" &&
        !store.buildings.some((b) => b.id === buildingFilter)
      ) {
        return false;
      }
      if (statusFilter === "ACTIVE" && !store.isActive) return false;
      if (statusFilter === "INACTIVE" && store.isActive) return false;
      if (!q) return true;
      return (
        store.name.toLowerCase().includes(q) ||
        store.buildings.some((b) => b.name.toLowerCase().includes(q)) ||
        store.seller.name.toLowerCase().includes(q) ||
        (store.seller.email?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [storeList, searchQuery, buildingFilter, statusFilter]);

  function handleSaved(updated: AdminStoreItem) {
    setStoreList((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  async function handleToggleActive(
    store: AdminStoreItem,
    nextActive: boolean,
  ) {
    setTogglingId(store.id);
    try {
      const response = await fetch(`/api/admin/stores/${store.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = (await response.json()) as {
        store?: AdminStoreItem;
        error?: string;
      };
      if (!response.ok || !data.store) {
        toast.error(data.error ?? "Gagal mengubah status warung");
        return;
      }
      handleSaved(data.store);
      toast.success(
        nextActive
          ? `${store.name} diaktifkan`
          : `${store.name} dinonaktifkan`,
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status warung");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          Moderasi Warung
        </h1>
        <p className="text-sm text-muted-foreground">
          Aktifkan, nonaktifkan, atau pindahkan gedung operasional warung
          lintas gedung.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {stats.map((stat) => (
          <Card key={stat.label} size="sm">
            <CardHeader>
              <CardDescription>{stat.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <span className={cn("font-heading text-2xl font-bold", stat.tone)}>
                {stat.value}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Warung</CardTitle>
          <CardDescription>
            Warung baru mulai dalam status Nonaktif hingga diaktifkan oleh
            Admin Platform.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <InputGroup className="h-10 flex-1">
              <InputGroupAddon align="inline-start">
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama warung, penjual, atau gedung..."
                aria-label="Cari Warung"
              />
            </InputGroup>

            <Select value={buildingFilter} onValueChange={setBuildingFilter}>
              <SelectTrigger
                aria-label="Saring gedung"
                className="min-h-10 w-full sm:w-52"
              >
                <SelectValue placeholder="Semua Gedung" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value="ALL">Semua Gedung</SelectItem>
                  {buildings.map((building) => (
                    <SelectItem key={building.id} value={building.id}>
                      {building.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as StatusFilter)}
            >
              <SelectTrigger
                aria-label="Saring status warung"
                className="min-h-10 w-full sm:w-44"
              >
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value="ALL">Semua Status</SelectItem>
                  <SelectItem value="ACTIVE">Aktif</SelectItem>
                  <SelectItem value="INACTIVE">Nonaktif</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {filteredStores.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <StoreIcon />
                </EmptyMedia>
                <EmptyTitle>Belum ada warung yang cocok</EmptyTitle>
                <EmptyDescription>
                  Warung yang didaftarkan oleh penjual akan muncul di sini.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="flex flex-col gap-3 md:hidden">
                {filteredStores.map((store) => (
                  <Card key={store.id} size="sm">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-col gap-1">
                          <CardTitle className="truncate">{store.name}</CardTitle>
                          <CardDescription className="truncate">
                            Penjual: {store.seller.name}
                          </CardDescription>
                        </div>
                        <Badge
                          variant={store.isActive ? "default" : "destructive"}
                        >
                          {store.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {store.buildings.map((building) => (
                          <Badge
                            key={building.id}
                            variant={
                              building.isActive ? "secondary" : "destructive"
                            }
                          >
                            <Building2Icon data-icon="inline-start" />
                            <span>
                              {building.name}
                              {building.isActive ? "" : " (Nonaktif)"}
                            </span>
                          </Badge>
                        ))}
                        <Badge variant="outline">
                          {store.isOpen ? "Buka" : "Tutup"}
                        </Badge>
                      </div>
                      <StoreActions
                        store={store}
                        toggling={togglingId === store.id}
                        onToggle={(checked) =>
                          handleToggleActive(store, checked)
                        }
                        onManage={() => setManagingStore(store)}
                      />
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Warung</TableHead>
                      <TableHead>Penjual</TableHead>
                      <TableHead>Gedung</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStores.map((store) => (
                      <TableRow key={store.id}>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium text-foreground">
                              {store.name}
                            </span>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              WA: {store.whatsappNumber} · Ongkir{" "}
                              {formatCurrencyOrFree(store.deliveryFee)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm text-foreground">
                              {store.seller.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {store.seller.email ?? store.seller.phone}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {store.buildings.map((building) => (
                              <Badge
                                key={building.id}
                                variant={
                                  building.isActive
                                    ? "secondary"
                                    : "destructive"
                                }
                              >
                                {building.name}
                                {building.isActive ? "" : " (Nonaktif)"}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={
                                store.isActive ? "default" : "destructive"
                              }
                            >
                              {store.isActive ? "Aktif" : "Nonaktif"}
                            </Badge>
                            <Badge variant="outline">
                              {store.isOpen ? "Buka" : "Tutup"}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <StoreActions
                            store={store}
                            toggling={togglingId === store.id}
                            onToggle={(checked) =>
                              handleToggleActive(store, checked)
                            }
                            onManage={() => setManagingStore(store)}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <StoreModerationDialog
        store={managingStore}
        buildings={buildings}
        onOpenChange={(open) => {
          if (!open) setManagingStore(null);
        }}
        onSaved={handleSaved}
      />
    </div>
  );
}
