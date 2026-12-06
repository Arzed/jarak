export const USER_ROLES = [
  "SUPER_ADMIN",
  "PLATFORM_ADMIN",
  "SELLER",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Admin Utama",
  PLATFORM_ADMIN: "Admin Platform",
  SELLER: "Penjual",
};

export const ROLE_DASHBOARD_PATH: Record<UserRole, string> = {
  SUPER_ADMIN: "/admin/users",
  PLATFORM_ADMIN: "/admin/buildings",
  SELLER: "/seller",
};
