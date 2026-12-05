import Link from "next/link";
import { ArrowLeftIcon, LogInIcon, MapPinIcon } from "lucide-react";
import type { SafeUser } from "@/db/schema";
import { ROLE_DASHBOARD_PATH, ROLE_LABELS } from "@/lib/auth/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function BuyerHeader({
  user,
  backHref,
  backLabel,
}: {
  user: SafeUser | null;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur-xs">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          {backHref && backLabel ? (
            <Button asChild variant="ghost" size="sm" className="min-h-9">
              <Link href={backHref}>
                <ArrowLeftIcon data-icon="inline-start" />
                <span className="truncate">{backLabel}</span>
              </Link>
            </Button>
          ) : (
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 font-heading text-base font-bold tracking-tight text-foreground"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <MapPinIcon className="size-4" />
              </span>
              <span>jarak.id</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Badge variant="secondary" className="hidden sm:inline-flex">
                {ROLE_LABELS[user.role]}
              </Badge>
              <Button asChild variant="outline" size="sm" className="min-h-9">
                <Link href={ROLE_DASHBOARD_PATH[user.role]}>Dashboard</Link>
              </Button>
            </>
          ) : (
            <Button asChild variant="outline" size="sm" className="min-h-9">
              <Link href="/login">
                <LogInIcon data-icon="inline-start" />
                <span>Masuk</span>
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
