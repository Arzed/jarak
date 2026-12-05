"use client";

import { useMemo, useState } from "react";
import {
  PencilIcon,
  PlusIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react";
import { toast } from "sonner";
import { ROLE_LABELS, USER_ROLES, type UserRole } from "@/lib/auth/roles";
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
import { Input } from "@/components/ui/input";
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
  UserFormDialog,
  type UserItem,
} from "@/components/admin/user-form-dialog";

type RoleFilter = "ALL" | UserRole;

export function UsersManager({
  initialUsers,
  currentUserId,
}: {
  initialUsers: UserItem[];
  currentUserId: string;
}) {
  const [userList, setUserList] = useState<UserItem[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);

  const stats = useMemo(() => {
    const activeCount = userList.filter((u) => u.isActive).length;
    const platformAdminCount = userList.filter(
      (u) => u.role === "PLATFORM_ADMIN",
    ).length;
    return {
      total: userList.length,
      active: activeCount,
      inactive: userList.length - activeCount,
      platformAdmins: platformAdminCount,
    };
  }, [userList]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return userList.filter((user) => {
      if (roleFilter !== "ALL" && user.role !== roleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        user.name.toLowerCase().includes(q) ||
        (user.email?.toLowerCase().includes(q) ?? false) ||
        (user.phone?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [userList, searchQuery, roleFilter]);

  function openCreateDialog() {
    setEditingUser(null);
    setDialogOpen(true);
  }

  function openEditDialog(user: UserItem) {
    setEditingUser(user);
    setDialogOpen(true);
  }

  function handleSaved(saved: UserItem, mode: "create" | "edit") {
    setUserList((prev) =>
      mode === "create"
        ? [saved, ...prev]
        : prev.map((item) => (item.id === saved.id ? saved : item)),
    );
  }

  async function handleToggleActive(user: UserItem, nextActive: boolean) {
    setTogglingId(user.id);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = (await response.json()) as {
        user?: UserItem;
        error?: string;
      };
      if (!response.ok || !data.user) {
        toast.error(data.error ?? "Gagal mengubah status akun");
        return;
      }
      setUserList((prev) =>
        prev.map((item) => (item.id === data.user!.id ? data.user! : item)),
      );
      toast.success(
        nextActive
          ? `${user.name} diaktifkan kembali`
          : `${user.name} dinonaktifkan dan sesinya dicabut`,
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status akun");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Manajemen Pengguna
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun Platform Admin, Seller, Courier, dan Super Admin beserta
            status keaktifannya.
          </p>
        </div>

        <Button onClick={openCreateDialog} className="min-h-11 shrink-0">
          <PlusIcon data-icon="inline-start" />
          <span>Tambah Pengguna</span>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardDescription>Total Pengguna</CardDescription>
            <CardTitle className="text-2xl">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Aktif</CardDescription>
            <CardTitle className="text-2xl text-primary">
              {stats.active}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Nonaktif</CardDescription>
            <CardTitle className="text-2xl text-destructive">
              {stats.inactive}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Platform Admin</CardDescription>
            <CardTitle className="text-2xl">{stats.platformAdmins}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Akun</CardTitle>
          <CardDescription>
            Menonaktifkan pengguna langsung menghapus seluruh sesi login aktif
            milik akun tersebut.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, email, atau nomor HP..."
                aria-label="Cari pengguna"
                className="min-h-10 pl-9"
              />
            </div>

            <Select
              value={roleFilter}
              onValueChange={(value) => setRoleFilter(value as RoleFilter)}
            >
              <SelectTrigger
                aria-label="Filter role"
                className="min-h-10 w-full sm:w-52"
              >
                <SelectValue placeholder="Semua Role" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value="ALL">Semua Role</SelectItem>
                  {USER_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {filteredUsers.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>Tidak ada pengguna yang cocok</EmptyTitle>
                <EmptyDescription>
                  Ubah kata kunci pencarian atau tambah pengguna baru.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={openCreateDialog}>
                  <PlusIcon data-icon="inline-start" />
                  <span>Tambah Pengguna</span>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="flex flex-col gap-3 md:hidden">
                {filteredUsers.map((user) => {
                  const isSelf = user.id === currentUserId;
                  return (
                    <Card key={user.id} size="sm">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-col gap-1">
                            <CardTitle className="truncate">
                              {user.name}
                            </CardTitle>
                            <CardDescription className="truncate">
                              {user.email ?? user.phone}
                            </CardDescription>
                            {user.email && user.phone && (
                              <span className="text-xs text-muted-foreground">
                                {user.phone}
                              </span>
                            )}
                          </div>
                          <Badge
                            variant={
                              user.isActive ? "default" : "destructive"
                            }
                          >
                            {user.isActive ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="flex items-center justify-between gap-3">
                        <Badge variant="secondary">
                          {ROLE_LABELS[user.role]}
                        </Badge>
                        <div className="flex items-center gap-3">
                          <Switch
                            aria-label={`Status aktif ${user.name}`}
                            checked={user.isActive}
                            disabled={isSelf || togglingId === user.id}
                            onCheckedChange={(checked) =>
                              handleToggleActive(user, checked)
                            }
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDialog(user)}
                          >
                            <PencilIcon data-icon="inline-start" />
                            <span>Edit</span>
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama</TableHead>
                      <TableHead>Kontak</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => {
                      const isSelf = user.id === currentUserId;
                      return (
                        <TableRow key={user.id}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              <span>{user.name}</span>
                              {isSelf && <Badge variant="outline">Anda</Badge>}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col text-xs text-muted-foreground">
                              {user.email && (
                                <span className="text-sm text-foreground">
                                  {user.email}
                                </span>
                              )}
                              {user.phone && <span>{user.phone}</span>}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {ROLE_LABELS[user.role]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Switch
                                aria-label={`Status aktif ${user.name}`}
                                checked={user.isActive}
                                disabled={isSelf || togglingId === user.id}
                                onCheckedChange={(checked) =>
                                  handleToggleActive(user, checked)
                                }
                              />
                              <Badge
                                variant={
                                  user.isActive ? "default" : "destructive"
                                }
                              >
                                {user.isActive ? "Aktif" : "Nonaktif"}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditDialog(user)}
                            >
                              <PencilIcon data-icon="inline-start" />
                              <span>Edit</span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <UserFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingUser={editingUser}
        currentUserId={currentUserId}
        onSaved={handleSaved}
      />
    </div>
  );
}
