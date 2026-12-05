import { redirect } from "next/navigation";
import { Building2Icon } from "lucide-react";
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

export default async function AdminBuildingsPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "PLATFORM_ADMIN" && user.role !== "SUPER_ADMIN") {
    return <AccessDenied user={user} />;
  }

  return (
    <AppShell user={user}>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Building2Icon className="size-5 text-primary" />
            <CardTitle>Kelola Building &amp; QR Code</CardTitle>
          </div>
          <CardDescription>
            Halaman pengelolaan Building, radius GPS, dan QR Code siap cetak
            akan hadir pada tiket T2.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Anda masuk sebagai {user.name}. Fitur CRUD Building dan moderasi Store
          sedang disiapkan.
        </CardContent>
      </Card>
    </AppShell>
  );
}
