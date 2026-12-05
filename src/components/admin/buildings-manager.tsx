"use client";

import { useMemo, useState } from "react";
import {
  Building2Icon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  QrCodeIcon,
  SearchIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
  EmptyContent,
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
  BuildingFormDialog,
  type BuildingItem,
} from "@/components/admin/building-form-dialog";
import { BuildingQrDialog } from "@/components/admin/building-qr-dialog";

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

function BuildingActions({
  building,
  toggling,
  onShowQr,
  onToggle,
  onEdit,
}: {
  building: BuildingItem;
  toggling: boolean;
  onShowQr: () => void;
  onToggle: (checked: boolean) => void;
  onEdit: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <Switch
        aria-label={`Status aktif ${building.name}`}
        checked={building.isActive}
        disabled={toggling}
        onCheckedChange={onToggle}
      />
      <Button variant="outline" size="sm" onClick={onShowQr}>
        <QrCodeIcon data-icon="inline-start" />
        <span>QR Code</span>
      </Button>
      <Button variant="outline" size="sm" onClick={onEdit}>
        <PencilIcon data-icon="inline-start" />
        <span>Edit</span>
      </Button>
    </div>
  );
}

export function BuildingsManager({
  initialBuildings,
}: {
  initialBuildings: BuildingItem[];
}) {
  const [buildingList, setBuildingList] =
    useState<BuildingItem[]>(initialBuildings);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<BuildingItem | null>(
    null,
  );
  const [qrBuilding, setQrBuilding] = useState<BuildingItem | null>(null);

  const stats = useMemo(() => {
    const activeCount = buildingList.filter((b) => b.isActive).length;
    return [
      {
        label: "Total Building",
        value: buildingList.length,
        tone: "text-foreground",
      },
      { label: "Aktif", value: activeCount, tone: "text-primary" },
      {
        label: "Nonaktif",
        value: buildingList.length - activeCount,
        tone: "text-destructive",
      },
    ];
  }, [buildingList]);

  const filteredBuildings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return buildingList.filter((building) => {
      if (statusFilter === "ACTIVE" && !building.isActive) return false;
      if (statusFilter === "INACTIVE" && building.isActive) return false;
      if (!q) return true;
      return (
        building.name.toLowerCase().includes(q) ||
        building.slug.toLowerCase().includes(q) ||
        building.address.toLowerCase().includes(q)
      );
    });
  }, [buildingList, searchQuery, statusFilter]);

  function openCreateDialog() {
    setEditingBuilding(null);
    setFormOpen(true);
  }

  function openEditDialog(building: BuildingItem) {
    setEditingBuilding(building);
    setFormOpen(true);
  }

  function handleSaved(saved: BuildingItem, mode: "create" | "edit") {
    setBuildingList((prev) =>
      mode === "create"
        ? [saved, ...prev]
        : prev.map((item) => (item.id === saved.id ? saved : item)),
    );
  }

  async function handleToggleActive(
    building: BuildingItem,
    nextActive: boolean,
  ) {
    setTogglingId(building.id);
    try {
      const response = await fetch(`/api/admin/buildings/${building.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = (await response.json()) as {
        building?: BuildingItem;
        error?: string;
      };
      if (!response.ok || !data.building) {
        toast.error(data.error ?? "Gagal mengubah status Building");
        return;
      }
      setBuildingList((prev) =>
        prev.map((item) =>
          item.id === data.building!.id ? data.building! : item,
        ),
      );
      toast.success(
        nextActive
          ? `${building.name} diaktifkan`
          : `${building.name} dinonaktifkan`,
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status Building");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Manajemen Building
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola lokasi Building, batas radius GPS pengantaran, dan unduh QR
            Code per Building.
          </p>
        </div>

        <Button onClick={openCreateDialog} className="min-h-11 shrink-0">
          <PlusIcon data-icon="inline-start" />
          <span>Tambah Building</span>
        </Button>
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
          <CardTitle>Daftar Building</CardTitle>
          <CardDescription>
            Setiap Building memiliki URL publik /b/slug yang dapat dicetak
            sebagai QR Code.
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
                placeholder="Cari nama, slug, atau alamat Building..."
                aria-label="Cari Building"
              />
            </InputGroup>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as StatusFilter)}
            >
              <SelectTrigger
                aria-label="Filter status Building"
                className="min-h-10 w-full sm:w-48"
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

          {filteredBuildings.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2Icon />
                </EmptyMedia>
                <EmptyTitle>Belum ada Building yang cocok</EmptyTitle>
                <EmptyDescription>
                  Tambahkan Building baru atau ubah kata kunci pencarian Anda.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={openCreateDialog}>
                  <PlusIcon data-icon="inline-start" />
                  <span>Tambah Building</span>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="flex flex-col gap-3 md:hidden">
                {filteredBuildings.map((building) => (
                  <Card key={building.id} size="sm">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-col gap-1">
                          <CardTitle className="truncate">
                            {building.name}
                          </CardTitle>
                          <CardDescription className="truncate">
                            /b/{building.slug}
                          </CardDescription>
                        </div>
                        <Badge
                          variant={
                            building.isActive ? "default" : "destructive"
                          }
                        >
                          {building.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      <p className="text-xs text-muted-foreground">
                        {building.address}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="secondary">
                          <MapPinIcon data-icon="inline-start" />
                          <span>Radius {building.radiusMeters} m</span>
                        </Badge>
                        <BuildingActions
                          building={building}
                          toggling={togglingId === building.id}
                          onShowQr={() => setQrBuilding(building)}
                          onToggle={(checked) =>
                            handleToggleActive(building, checked)
                          }
                          onEdit={() => openEditDialog(building)}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Building</TableHead>
                      <TableHead>Slug QR</TableHead>
                      <TableHead>Koordinat &amp; Radius</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredBuildings.map((building) => (
                      <TableRow key={building.id}>
                        <TableCell>
                          <div className="flex max-w-xs flex-col gap-0.5">
                            <span className="font-medium text-foreground">
                              {building.name}
                            </span>
                            <span className="truncate text-xs text-muted-foreground">
                              {building.address}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          /b/{building.slug}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                            <span>
                              {building.latitude.toFixed(4)},{" "}
                              {building.longitude.toFixed(4)}
                            </span>
                            <span className="font-medium text-foreground">
                              {building.radiusMeters} m
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              building.isActive ? "default" : "destructive"
                            }
                          >
                            {building.isActive ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <BuildingActions
                            building={building}
                            toggling={togglingId === building.id}
                            onShowQr={() => setQrBuilding(building)}
                            onToggle={(checked) =>
                              handleToggleActive(building, checked)
                            }
                            onEdit={() => openEditDialog(building)}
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

      <BuildingFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingBuilding={editingBuilding}
        onSaved={handleSaved}
      />

      <BuildingQrDialog
        building={qrBuilding}
        onOpenChange={(open) => {
          if (!open) setQrBuilding(null);
        }}
      />
    </div>
  );
}
