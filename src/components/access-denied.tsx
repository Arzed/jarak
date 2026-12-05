import Link from "next/link";
import { ShieldAlertIcon } from "lucide-react";
import type { SafeUser } from "@/db/schema";
import { ROLE_DASHBOARD_PATH, ROLE_LABELS } from "@/lib/auth/roles";
import { AppShell } from "@/components/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function AccessDenied({ user }: { user: SafeUser }) {
  const targetDashboard = ROLE_DASHBOARD_PATH[user.role];

  return (
    <AppShell user={user}>
      <div className="flex flex-1 items-center justify-center py-8">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Akses Ditolak</CardTitle>
            <CardDescription>
              Halaman ini hanya tersedia untuk peran dengan hak akses yang
              sesuai.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <ShieldAlertIcon />
              <AlertTitle>403 — Izin Tidak Mencukupi</AlertTitle>
              <AlertDescription>
                Akun Anda masuk sebagai {ROLE_LABELS[user.role]} dan tidak
                memiliki izin membuka halaman ini.
              </AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="justify-end">
            <Button asChild className="min-h-11 w-full sm:w-auto">
              <Link href={targetDashboard}>Kembali ke Dashboard</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    </AppShell>
  );
}
