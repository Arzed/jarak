import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPinIcon } from "lucide-react";
import { ROLE_DASHBOARD_PATH } from "@/lib/auth/roles";
import { getServerSessionUser } from "@/lib/auth/session";
import { SellerRegisterForm } from "@/components/auth/seller-register-form";

export const dynamic = "force-dynamic";

export default async function SellerRegisterPage() {
  const user = await getServerSessionUser();
  if (user) {
    redirect(ROLE_DASHBOARD_PATH[user.role]);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Link
          href="/"
          className="flex items-center gap-3 self-center font-heading text-xl font-bold tracking-tight text-foreground"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <MapPinIcon className="size-5" />
          </span>
          <span>menucepat</span>
        </Link>

        <SellerRegisterForm />
      </div>
    </main>
  );
}
