import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { UserRole } from "@/lib/auth/roles";

export const userRoleEnum = pgEnum("user_role", [
  "SUPER_ADMIN",
  "PLATFORM_ADMIN",
  "SELLER",
  "COURIER",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").unique(),
    phone: text("phone").unique(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "users_identifier_check",
      sql`${table.email} IS NOT NULL OR ${table.phone} IS NOT NULL`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export type UserRow = typeof users.$inferSelect;
export type SafeUser = Omit<UserRow, "passwordHash"> & { role: UserRole };

export const safeUserColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  phone: users.phone,
  role: users.role,
  isActive: users.isActive,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
} as const;

export const buildings = pgTable(
  "buildings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    address: text("address").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    radiusMeters: integer("radius_meters").notNull().default(200),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "buildings_latitude_check",
      sql`${table.latitude} >= -90 AND ${table.latitude} <= 90`,
    ),
    check(
      "buildings_longitude_check",
      sql`${table.longitude} >= -180 AND ${table.longitude} <= 180`,
    ),
    check("buildings_radius_check", sql`${table.radiusMeters} > 0`),
  ],
);

export type BuildingRow = typeof buildings.$inferSelect;

export const stores = pgTable(
  "stores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sellerId: uuid("seller_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description"),
    whatsappNumber: text("whatsapp_number").notNull(),
    logoUrl: text("logo_url"),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    isActive: boolean("is_active").notNull().default(false),
    isOpen: boolean("is_open").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("stores_delivery_fee_check", sql`${table.deliveryFee} >= 0`),
    index("stores_building_id_idx").on(table.buildingId),
  ],
);

export type StoreRow = typeof stores.$inferSelect;

export const productCategories = pgTable(
  "product_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("product_categories_store_name_unique").on(
      table.storeId,
      table.name,
    ),
    index("product_categories_store_sort_idx").on(
      table.storeId,
      table.sortOrder,
    ),
    check("product_categories_sort_order_check", sql`${table.sortOrder} >= 0`),
  ],
);

export type ProductCategoryRow = typeof productCategories.$inferSelect;

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => productCategories.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
    basePrice: integer("base_price").notNull(),
    isAvailable: boolean("is_available").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("products_base_price_check", sql`${table.basePrice} >= 0`),
    index("products_store_id_idx").on(table.storeId),
    index("products_category_id_idx").on(table.categoryId),
  ],
);

export type ProductRow = typeof products.$inferSelect;

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    price: integer("price").notNull(),
    isAvailable: boolean("is_available").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("product_variants_price_check", sql`${table.price} >= 0`),
    check("product_variants_sort_order_check", sql`${table.sortOrder} >= 0`),
    index("product_variants_product_id_idx").on(table.productId),
    uniqueIndex("product_variants_product_name_unique").on(
      table.productId,
      table.name,
    ),
  ],
);

export type ProductVariantRow = typeof productVariants.$inferSelect;

export const orderStatusEnum = pgEnum("order_status", [
  "PENDING",
  "PREPARING",
  "READY",
  "DELIVERING",
  "COMPLETED",
  "CANCELLED",
]);

export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];

export const paymentStatusEnum = pgEnum("payment_status", ["UNPAID", "PAID"]);

export type PaymentStatus = (typeof paymentStatusEnum.enumValues)[number];

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderCode: text("order_code").notNull().unique(),
    trackingToken: text("tracking_token").notNull().unique(),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id, { onDelete: "restrict" }),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "restrict" }),
    courierId: uuid("courier_id").references(() => users.id, {
      onDelete: "set null",
    }),
    isSelfDelivered: boolean("is_self_delivered").notNull().default(false),
    buyerName: text("buyer_name").notNull(),
    buyerWhatsapp: text("buyer_whatsapp").notNull(),
    deliveryPoint: text("delivery_point").notNull(),
    notes: text("notes"),
    buyerLatitude: doublePrecision("buyer_latitude").notNull(),
    buyerLongitude: doublePrecision("buyer_longitude").notNull(),
    distanceMeters: integer("distance_meters").notNull(),
    status: orderStatusEnum("status").notNull().default("PENDING"),
    paymentStatus: paymentStatusEnum("payment_status")
      .notNull()
      .default("UNPAID"),
    subtotal: integer("subtotal").notNull(),
    deliveryFee: integer("delivery_fee").notNull(),
    total: integer("total").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("orders_subtotal_check", sql`${table.subtotal} >= 0`),
    check("orders_delivery_fee_check", sql`${table.deliveryFee} >= 0`),
    check("orders_total_check", sql`${table.total} >= 0`),
    check("orders_distance_check", sql`${table.distanceMeters} >= 0`),
    index("orders_store_status_idx").on(table.storeId, table.status),
    index("orders_building_id_idx").on(table.buildingId),
    index("orders_courier_id_idx").on(table.courierId),
  ],
);

export type OrderRow = typeof orders.$inferSelect;

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    variantId: uuid("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    productNameSnapshot: text("product_name_snapshot").notNull(),
    variantNameSnapshot: text("variant_name_snapshot"),
    unitPriceSnapshot: integer("unit_price_snapshot").notNull(),
    quantity: integer("quantity").notNull(),
    lineSubtotal: integer("line_subtotal").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("order_items_unit_price_check", sql`${table.unitPriceSnapshot} >= 0`),
    check("order_items_quantity_check", sql`${table.quantity} > 0`),
    check("order_items_line_subtotal_check", sql`${table.lineSubtotal} >= 0`),
    index("order_items_order_id_idx").on(table.orderId),
  ],
);

export type OrderItemRow = typeof orderItems.$inferSelect;

export const storeCouriers = pgTable(
  "store_couriers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("store_couriers_store_id_idx").on(table.storeId)],
);

export type StoreCourierRow = typeof storeCouriers.$inferSelect;
