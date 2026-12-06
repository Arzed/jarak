import Link from "next/link";
import { LogInIcon, StoreIcon } from "lucide-react";
import type { SafeUser } from "@/db/schema";
import { ROLE_DASHBOARD_PATH, ROLE_LABELS } from "@/lib/auth/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function BuyerFooter({ user }: { user: SafeUser | null }) {
  return (
    <footer className="mt-auto border-t bg-card/80">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <StoreIcon className="size-4 text-primary" />
          <span>Halaman khusus warung / penjual</span>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Badge variant="secondary">{ROLE_LABELS[user.role]}</Badge>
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
    </footer>
  );
}
