"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2Icon,
  ClipboardListIcon,
  LogOutIcon,
  MapPinIcon,
  PackageIcon,
  StoreIcon,
  TruckIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { SafeUser } from "@/db/schema";
import { ROLE_LABELS, type UserRole } from "@/lib/auth/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

interface NavItem {
  href: string;
  label: string;
  roles: UserRole[];
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/admin/users",
    label: "Pengguna",
    roles: ["SUPER_ADMIN"],
    icon: UsersIcon,
  },
  {
    href: "/admin/buildings",
    label: "Building",
    roles: ["SUPER_ADMIN", "PLATFORM_ADMIN"],
    icon: Building2Icon,
  },
  {
    href: "/admin/stores",
    label: "Store",
    roles: ["SUPER_ADMIN", "PLATFORM_ADMIN"],
    icon: StoreIcon,
  },
  {
    href: "/seller",
    label: "Store",
    roles: ["SELLER"],
    icon: StoreIcon,
  },
  {
    href: "/seller/catalog",
    label: "Katalog",
    roles: ["SELLER"],
    icon: PackageIcon,
  },
  {
    href: "/seller/orders",
    label: "Order",
    roles: ["SELLER"],
    icon: ClipboardListIcon,
  },
  {
    href: "/seller/couriers",
    label: "Courier",
    roles: ["SELLER"],
    icon: TruckIcon,
  },
  {
    href: "/courier",
    label: "Antrean",
    roles: ["COURIER"],
    icon: TruckIcon,
  },
];

function NavLinks({
  items,
  pathname,
  mobile = false,
}: {
  items: NavItem[];
  pathname: string;
  mobile?: boolean;
}) {
  return items.map((item) => {
    const Icon = item.icon;
    const active = pathname === item.href;
    return (
      <Button
        key={item.href}
        asChild
        variant={active ? "secondary" : "ghost"}
        size="sm"
        className={mobile ? "min-h-9 shrink-0" : undefined}
      >
        <Link href={item.href}>
          <Icon data-icon="inline-start" />
          {item.label}
        </Link>
      </Button>
    );
  });
}

export function AppShell({
  user,
  children,
}: {
  user: SafeUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 font-heading text-base font-bold tracking-tight text-foreground"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <MapPinIcon className="size-4" />
              </span>
              <span>jarak.id</span>
            </Link>

            <nav
              aria-label="Navigasi utama"
              className="hidden items-center gap-1 sm:flex"
            >
              <NavLinks items={visibleNav} pathname={pathname} />
            </nav>
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden flex-col items-end sm:flex">
              <span className="max-w-44 truncate text-sm font-medium text-foreground">
                {user.name}
              </span>
            </div>
            <Badge variant="secondary">{ROLE_LABELS[user.role]}</Badge>
            <Button
              variant="outline"
              size="sm"
              className="min-h-9"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <LogOutIcon data-icon="inline-start" />
              )}
              <span>Keluar</span>
            </Button>
          </div>
        </div>

        {visibleNav.length > 0 && (
          <nav
            aria-label="Navigasi seluler"
            className="mx-auto flex w-full max-w-5xl items-center gap-1 overflow-x-auto border-t px-4 py-2 sm:hidden"
          >
            <NavLinks items={visibleNav} pathname={pathname} mobile />
          </nav>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
