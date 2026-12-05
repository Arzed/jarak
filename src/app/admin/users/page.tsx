import { desc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { safeUserColumns, users } from "@/db/schema";
import type { UserRole } from "@/lib/auth/roles";
import { getServerSessionUser } from "@/lib/auth/session";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import { UsersManager } from "@/components/admin/users-manager";
import type { UserItem } from "@/components/admin/user-form-dialog";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const currentUser = await getServerSessionUser();
  if (!currentUser) {
    redirect("/login");
  }
  if (currentUser.role !== "SUPER_ADMIN") {
    return <AccessDenied user={currentUser} />;
  }

  const db = await getDb();
  const rows = await db
    .select(safeUserColumns)
    .from(users)
    .orderBy(desc(users.createdAt));

  const initialUsers: UserItem[] = rows.map((row) => ({
    ...row,
    role: row.role as UserRole,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  return (
    <AppShell user={currentUser}>
      <UsersManager
        initialUsers={initialUsers}
        currentUserId={currentUser.id}
      />
    </AppShell>
  );
}
