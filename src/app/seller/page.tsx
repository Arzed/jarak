import { redirect } from "next/navigation";
import { StoreIcon } from "lucide-react";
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

export default async function SellerDashboardPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "SELLER") {
    return <AccessDenied user={user} />;
  }

  return (
    <AppShell user={user}>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <StoreIcon className="size-5 text-primary" />
            <CardTitle>Dashboard Seller</CardTitle>
          </div>
          <CardDescription>
            Pengaturan Store, katalog Product, dan manajemen Order akan hadir
            pada tiket berikutnya.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Selamat datang, {user.name}.
        </CardContent>
      </Card>
    </AppShell>
  );
}
