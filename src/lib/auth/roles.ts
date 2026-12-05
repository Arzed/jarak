export const USER_ROLES = [
  "SUPER_ADMIN",
  "PLATFORM_ADMIN",
  "SELLER",
  "COURIER",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  PLATFORM_ADMIN: "Platform Admin",
  SELLER: "Seller",
  COURIER: "Courier",
};

export const ROLE_DASHBOARD_PATH: Record<UserRole, string> = {
  SUPER_ADMIN: "/admin/users",
  PLATFORM_ADMIN: "/admin/buildings",
  SELLER: "/seller",
  COURIER: "/courier",
};
