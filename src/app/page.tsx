import Link from "next/link";
import { ArrowRightIcon, MapPinIcon } from "lucide-react";
import { ROLE_DASHBOARD_PATH, ROLE_LABELS } from "@/lib/auth/roles";
import { getServerSessionUser } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getServerSessionUser();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <MapPinIcon className="size-5" />
          </span>
          <div className="flex flex-col">
            <span className="font-heading text-xl font-bold tracking-tight text-foreground">
              jarak.id
            </span>
            <span className="text-xs text-muted-foreground">
              Pengantaran Hiper-Lokal Gedung
            </span>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Portal Operasional jarak.id</CardTitle>
              {user && (
                <Badge variant="secondary">{ROLE_LABELS[user.role]}</Badge>
              )}
            </div>
            <CardDescription>
              Kelola pengguna, Building, Store, katalog Product, dan pengantaran
              Order di dalam maupun sekitar gedung.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
            <p>
              Halaman publik Buyer berbasis QR Code dan radius GPS akan tersedia
              pada tahap berikutnya.
            </p>
          </CardContent>
          <CardFooter>
            {user ? (
              <Button asChild className="min-h-11 w-full">
                <Link href={ROLE_DASHBOARD_PATH[user.role]}>
                  <span>Masuk ke Dashboard {ROLE_LABELS[user.role]}</span>
                  <ArrowRightIcon data-icon="inline-end" />
                </Link>
              </Button>
            ) : (
              <Button asChild className="min-h-11 w-full">
                <Link href="/login">
                  <span>Masuk ke Akun</span>
                  <ArrowRightIcon data-icon="inline-end" />
                </Link>
              </Button>
            )}
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
