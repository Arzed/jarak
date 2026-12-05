import { redirect } from "next/navigation";
import { TruckIcon } from "lucide-react";
import { getServerSessionUser } from "@/lib/auth/session";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CourierDashboardPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "COURIER") {
    return <AccessDenied user={user} />;
  }

  return (
    <AppShell user={user}>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <TruckIcon className="size-5 text-primary" />
            <CardTitle>Antrean Courier</CardTitle>
          </div>
          <CardDescription>
            Daftar Order siap antar milik Store Anda akan hadir pada tiket
            berikutnya.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Selamat bertugas, {user.name}.
        </CardContent>
      </Card>
    </AppShell>
  );
}
