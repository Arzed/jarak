"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2Icon,
  LogOutIcon,
  MapPinIcon,
  StoreIcon,
  TruckIcon,
  UsersIcon,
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
  icon: "users" | "buildings" | "store" | "courier";
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/admin/users",
    label: "Pengguna",
    roles: ["SUPER_ADMIN"],
    icon: "users",
  },
  {
    href: "/admin/buildings",
    label: "Building",
    roles: ["SUPER_ADMIN", "PLATFORM_ADMIN"],
    icon: "buildings",
  },
  {
    href: "/seller",
    label: "Toko",
    roles: ["SELLER"],
    icon: "store",
  },
  {
    href: "/courier",
    label: "Antrean",
    roles: ["COURIER"],
    icon: "courier",
  },
];

function NavIcon({ name }: { name: NavItem["icon"] }) {
  switch (name) {
    case "users":
      return <UsersIcon data-icon="inline-start" />;
    case "buildings":
      return <Building2Icon data-icon="inline-start" />;
    case "store":
      return <StoreIcon data-icon="inline-start" />;
    case "courier":
      return <TruckIcon data-icon="inline-start" />;
  }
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
              {visibleNav.map((item) => {
                const active = pathname === item.href;
                return (
                  <Button
                    key={item.href}
                    asChild
                    variant={active ? "secondary" : "ghost"}
                    size="sm"
                  >
                    <Link href={item.href}>
                      <NavIcon name={item.icon} />
                      {item.label}
                    </Link>
                  </Button>
                );
              })}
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
            {visibleNav.map((item) => {
              const active = pathname === item.href;
              return (
                <Button
                  key={item.href}
                  asChild
                  variant={active ? "secondary" : "ghost"}
                  size="sm"
                  className="min-h-9 shrink-0"
                >
                  <Link href={item.href}>
                    <NavIcon name={item.icon} />
                    {item.label}
                  </Link>
                </Button>
              );
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
