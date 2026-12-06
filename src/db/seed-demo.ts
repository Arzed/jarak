import { pathToFileURL } from "node:url";
import { and, eq, or } from "drizzle-orm";
import { getDb, type AppDb } from "./index";
import {
  buildings,
  orderItems,
  orders,
  productCategories,
  products,
  productVariants,
  safeUserColumns,
  stores,
  users,
  type BuildingRow,
  type OrderStatus,
  type PaymentStatus,
  type ProductCategoryRow,
  type ProductRow,
  type ProductVariantRow,
  type SafeUser,
  type StoreRow,
} from "./schema";
import { seedSuperAdmin } from "./seed-super-admin";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { hashPassword } from "@/lib/auth/password";
import type { UserRole } from "@/lib/auth/roles";

export const DEMO_ACCOUNTS = {
  superAdmin: {
    name: process.env.SEED_SUPER_ADMIN_NAME ?? "Super Admin Jarak",
    email: process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@jarak.id",
    phone: process.env.SEED_SUPER_ADMIN_PHONE ?? "628110000001",
    password: process.env.SEED_SUPER_ADMIN_PASSWORD ?? "admin12345",
  },
  platformAdmin: {
    name: "Platform Admin Operasional",
    email: "ops@jarak.id",
    phone: "628110000002",
    password: "demo12345",
  },
  sellers: {
    kopi: {
      name: "Rina Kopi",
      email: "seller.kopi@jarak.id",
      phone: "628120000101",
      password: "demo12345",
    },
    dapur: {
      name: "Budi Dapur",
      email: "seller.dapur@jarak.id",
      phone: "628120000102",
      password: "demo12345",
    },
    roti: {
      name: "Sari Roti",
      email: "seller.roti@jarak.id",
      phone: "628120000103",
      password: "demo12345",
    },
    matcha: {
      name: "Dina Matcha",
      email: "seller.matcha@jarak.id",
      phone: "628120000104",
      password: "demo12345",
    },
  },
} as const;

export interface DemoSeedSummary {
  superAdminId: string;
  platformAdminId: string;
  buildingSlugs: string[];
  storeIds: string[];
  orderCodes: string[];
}

interface EnsureUserInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
}

async function ensureUser(db: AppDb, input: EnsureUserInput): Promise<SafeUser> {
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);

  const [existing] = await db
    .select(safeUserColumns)
    .from(users)
    .where(or(eq(users.email, email), eq(users.phone, phone)))
    .limit(1);

  if (existing) {
    return existing;
  }

  const passwordHash = await hashPassword(input.password);
  const [created] = await db
    .insert(users)
    .values({
      name: input.name,
      email,
      phone,
      passwordHash,
      role: input.role,
      isActive: true,
    })
    .returning(safeUserColumns);

  return created;
}

interface EnsureBuildingInput {
  name: string;
  slug: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
}

async function ensureBuilding(
  db: AppDb,
  input: EnsureBuildingInput,
): Promise<BuildingRow> {
  const [existing] = await db
    .select()
    .from(buildings)
    .where(eq(buildings.slug, input.slug))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await db.insert(buildings).values(input).returning();
  return created;
}

interface EnsureStoreInput {
  sellerId: string;
  buildingId: string;
  name: string;
  description: string;
  whatsappNumber: string;
  logoUrl: string;
  deliveryFee: number;
  isActive: boolean;
  isOpen: boolean;
}

async function ensureStore(
  db: AppDb,
  input: EnsureStoreInput,
): Promise<StoreRow> {
  const [existing] = await db
    .select()
    .from(stores)
    .where(eq(stores.sellerId, input.sellerId))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await db.insert(stores).values(input).returning();
  return created;
}

async function ensureCategory(
  db: AppDb,
  storeId: string,
  name: string,
  sortOrder: number,
): Promise<ProductCategoryRow> {
  const [existing] = await db
    .select()
    .from(productCategories)
    .where(
      and(
        eq(productCategories.storeId, storeId),
        eq(productCategories.name, name),
      ),
    )
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(productCategories)
    .values({ storeId, name, sortOrder })
    .returning();
  return created;
}

interface EnsureProductInput {
  storeId: string;
  categoryId: string;
  name: string;
  description: string;
  imageUrl: string;
  basePrice: number;
  isAvailable: boolean;
}

async function ensureProduct(
  db: AppDb,
  input: EnsureProductInput,
): Promise<ProductRow> {
  const [existing] = await db
    .select()
    .from(products)
    .where(and(eq(products.storeId, input.storeId), eq(products.name, input.name)))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await db.insert(products).values(input).returning();
  return created;
}

interface EnsureVariantInput {
  productId: string;
  name: string;
  price: number;
  isAvailable: boolean;
  sortOrder: number;
}

async function ensureVariant(
  db: AppDb,
  input: EnsureVariantInput,
): Promise<ProductVariantRow> {
  const [existing] = await db
    .select()
    .from(productVariants)
    .where(
      and(
        eq(productVariants.productId, input.productId),
        eq(productVariants.name, input.name),
      ),
    )
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await db.insert(productVariants).values(input).returning();
  return created;
}

interface EnsureOrderLineInput {
  productId: string;
  variantId: string | null;
  productNameSnapshot: string;
  variantNameSnapshot: string | null;
  unitPriceSnapshot: number;
  quantity: number;
  notes?: string;
}

interface EnsureOrderInput {
  orderCode: string;
  buildingId: string;
  storeId: string;
  buyerName: string;
  deliveryPoint: string;
  notes?: string;
  buyerLatitude: number;
  buyerLongitude: number;
  distanceMeters: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryFee: number;
  lines: EnsureOrderLineInput[];
}

async function ensureOrderWithLines(
  db: AppDb,
  input: EnsureOrderInput,
): Promise<void> {
  const [existing] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderCode, input.orderCode))
    .limit(1);

  if (existing) {
    return;
  }

  const subtotal = input.lines.reduce(
    (sum, line) => sum + line.unitPriceSnapshot * line.quantity,
    0,
  );
  const total = subtotal + input.deliveryFee;

  const [createdOrder] = await db
    .insert(orders)
    .values({
      orderCode: input.orderCode,
      buildingId: input.buildingId,
      storeId: input.storeId,
      buyerName: input.buyerName,
      deliveryPoint: input.deliveryPoint,
      notes: input.notes ?? null,
      buyerLatitude: input.buyerLatitude,
      buyerLongitude: input.buyerLongitude,
      distanceMeters: input.distanceMeters,
      status: input.status,
      paymentStatus: input.paymentStatus,
      subtotal,
      deliveryFee: input.deliveryFee,
      total,
    })
    .returning();

  await db.insert(orderItems).values(
    input.lines.map((line) => ({
      orderId: createdOrder.id,
      productId: line.productId,
      variantId: line.variantId,
      productNameSnapshot: line.productNameSnapshot,
      variantNameSnapshot: line.variantNameSnapshot,
      unitPriceSnapshot: line.unitPriceSnapshot,
      quantity: line.quantity,
      lineSubtotal: line.unitPriceSnapshot * line.quantity,
      notes: line.notes ?? null,
    })),
  );
}

/**
 * Seeds a realistic, idempotent demo dataset across all four jarak.id roles.
 * Safe to invoke repeatedly against Neon PostgreSQL or local PGlite.
 */
export async function seedDemoData(outerDb: AppDb): Promise<DemoSeedSummary> {
  return outerDb.transaction(async (tx) => {
    const db = tx as unknown as AppDb;
    const superAdmin = await seedSuperAdmin(db);
  const platformAdmin = await ensureUser(db, {
    ...DEMO_ACCOUNTS.platformAdmin,
    role: "PLATFORM_ADMIN",
  });

  const sellerKopi = await ensureUser(db, {
    ...DEMO_ACCOUNTS.sellers.kopi,
    role: "SELLER",
  });
  const sellerDapur = await ensureUser(db, {
    ...DEMO_ACCOUNTS.sellers.dapur,
    role: "SELLER",
  });
  const sellerRoti = await ensureUser(db, {
    ...DEMO_ACCOUNTS.sellers.roti,
    role: "SELLER",
  });
  const sellerMatcha = await ensureUser(db, {
    ...DEMO_ACCOUNTS.sellers.matcha,
    role: "SELLER",
  });

  const menaraSudirman = await ensureBuilding(db, {
    name: "Menara Sudirman",
    slug: "menara-sudirman",
    address: "Jl. Jenderal Sudirman Kav. 52, Jakarta Selatan",
    latitude: -6.2244,
    longitude: 106.8095,
    radiusMeters: 250,
    isActive: true,
  });

  const apartemenKuningan = await ensureBuilding(db, {
    name: "Apartemen Kuningan",
    slug: "apartemen-kuningan",
    address: "Jl. H.R. Rasuna Said Kav. C-11, Jakarta Selatan",
    latitude: -6.2215,
    longitude: 106.8326,
    radiusMeters: 200,
    isActive: true,
  });

  const wismaSatrio = await ensureBuilding(db, {
    name: "Wisma Satrio",
    slug: "wisma-satrio",
    address: "Jl. Prof. Dr. Satrio No. 18, Jakarta Selatan",
    latitude: -6.2258,
    longitude: 106.8262,
    radiusMeters: 180,
    isActive: true,
  });

  const storeKopi = await ensureStore(db, {
    sellerId: sellerKopi.id,
    buildingId: menaraSudirman.id,
    name: "Kopi Lantai 3",
    description:
      "Kopi susu gula aren dan pastry hangat untuk penghuni Menara Sudirman.",
    whatsappNumber: DEMO_ACCOUNTS.sellers.kopi.phone,
    logoUrl:
      "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=640&q=80",
    deliveryFee: 2000,
    isActive: true,
    isOpen: true,
  });

  const storeDapur = await ensureStore(db, {
    sellerId: sellerDapur.id,
    buildingId: apartemenKuningan.id,
    name: "Dapur Nusantara",
    description:
      "Hidangan rumahan segar dan minuman dingin antar langsung ke unit.",
    whatsappNumber: DEMO_ACCOUNTS.sellers.dapur.phone,
    logoUrl:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=640&q=80",
    deliveryFee: 3000,
    isActive: true,
    isOpen: true,
  });

  const storeRoti = await ensureStore(db, {
    sellerId: sellerRoti.id,
    buildingId: menaraSudirman.id,
    name: "Roti Sore",
    description:
      "Roti panggang klasik siap santap (buka kembali besok pagi pukul 07.00).",
    whatsappNumber: DEMO_ACCOUNTS.sellers.roti.phone,
    logoUrl:
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=640&q=80",
    deliveryFee: 2000,
    isActive: true,
    isOpen: false,
  });

  const storeMatcha = await ensureStore(db, {
    sellerId: sellerMatcha.id,
    buildingId: apartemenKuningan.id,
    name: "Matcha Baru",
    description:
      "Bar minuman matcha artisanal yang menunggu persetujuan Platform Admin.",
    whatsappNumber: DEMO_ACCOUNTS.sellers.matcha.phone,
    logoUrl:
      "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=640&q=80",
    deliveryFee: 2500,
    isActive: false,
    isOpen: true,
  });

  // Catalog: Kopi Lantai 3
  const catKopiDrink = await ensureCategory(
    db,
    storeKopi.id,
    "Kopi & Minuman",
    0,
  );
  const catKopiPastry = await ensureCategory(
    db,
    storeKopi.id,
    "Pastry & Camilan",
    1,
  );

  const prodEsKopi = await ensureProduct(db, {
    storeId: storeKopi.id,
    categoryId: catKopiDrink.id,
    name: "Es Kopi Susu Aren",
    description: "Espresso double shot dengan susu segar dan gula aren.",
    imageUrl:
      "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80",
    basePrice: 18000,
    isAvailable: true,
  });
  const varEsKopiRegular = await ensureVariant(db, {
    productId: prodEsKopi.id,
    name: "Regular",
    price: 18000,
    isAvailable: true,
    sortOrder: 0,
  });
  await ensureVariant(db, {
    productId: prodEsKopi.id,
    name: "Large",
    price: 24000,
    isAvailable: true,
    sortOrder: 1,
  });
  await ensureVariant(db, {
    productId: prodEsKopi.id,
    name: "Oat Milk",
    price: 27000,
    isAvailable: false,
    sortOrder: 2,
  });

  const prodMatchaLatte = await ensureProduct(db, {
    storeId: storeKopi.id,
    categoryId: catKopiDrink.id,
    name: "Matcha Latte Dingin",
    description: "Bubuk matcha panggang dengan susu dingin creamy.",
    imageUrl:
      "https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=800&q=80",
    basePrice: 24000,
    isAvailable: true,
  });
  await ensureVariant(db, {
    productId: prodMatchaLatte.id,
    name: "Regular",
    price: 24000,
    isAvailable: true,
    sortOrder: 0,
  });
  const varMatchaLarge = await ensureVariant(db, {
    productId: prodMatchaLatte.id,
    name: "Large",
    price: 30000,
    isAvailable: true,
    sortOrder: 1,
  });

  const prodCroissant = await ensureProduct(db, {
    storeId: storeKopi.id,
    categoryId: catKopiPastry.id,
    name: "Croissant Mentega",
    description: "Croissant renyah berlapis mentega Prancis panggang pagi.",
    imageUrl:
      "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
    basePrice: 22000,
    isAvailable: true,
  });

  // Catalog: Dapur Nusantara
  const catDapurNasi = await ensureCategory(
    db,
    storeDapur.id,
    "Nasi & Lauk",
    0,
  );
  const catDapurDrink = await ensureCategory(
    db,
    storeDapur.id,
    "Minuman Segar",
    1,
  );

  const prodNasiAyam = await ensureProduct(db, {
    storeId: storeDapur.id,
    categoryId: catDapurNasi.id,
    name: "Nasi Ayam Sambal Matah",
    description: "Nasi hangat dengan ayam suwir krispi dan sambal matah Bali.",
    imageUrl:
      "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80",
    basePrice: 28000,
    isAvailable: true,
  });
  await ensureVariant(db, {
    productId: prodNasiAyam.id,
    name: "Reguler",
    price: 28000,
    isAvailable: true,
    sortOrder: 0,
  });
  const varNasiJumbo = await ensureVariant(db, {
    productId: prodNasiAyam.id,
    name: "Jumbo",
    price: 35000,
    isAvailable: true,
    sortOrder: 1,
  });

  const prodEsTehLeci = await ensureProduct(db, {
    storeId: storeDapur.id,
    categoryId: catDapurDrink.id,
    name: "Es Teh Leci",
    description: "Teh melati dingin dengan sirup dan buah leci utuh.",
    imageUrl:
      "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80",
    basePrice: 12000,
    isAvailable: true,
  });

  // Catalog: Roti Sore (Active + Closed)
  const catRoti = await ensureCategory(db, storeRoti.id, "Roti Panggang", 0);
  await ensureProduct(db, {
    storeId: storeRoti.id,
    categoryId: catRoti.id,
    name: "Roti Cokelat Keju",
    description: "Roti bakar isi cokelat lumer dan keju parut.",
    imageUrl:
      "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=800&q=80",
    basePrice: 16000,
    isAvailable: true,
  });

  // Catalog: Matcha Baru (Inactive awaiting moderation)
  const catMatcha = await ensureCategory(
    db,
    storeMatcha.id,
    "Minuman Matcha",
    0,
  );
  await ensureProduct(db, {
    storeId: storeMatcha.id,
    categoryId: catMatcha.id,
    name: "Uji Matcha Signature",
    description: "Minuman matcha ceremonial grade asal Uji.",
    imageUrl:
      "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80",
    basePrice: 29000,
    isAvailable: true,
  });

  // Sample Orders across simplified workflow statuses (PENDING, COMPLETED, CANCELLED)
  const orderCodes = [
    "JRK-DEMO-0001",
    "JRK-DEMO-0002",
    "JRK-DEMO-0005",
  ];

  await ensureOrderWithLines(db, {
    orderCode: orderCodes[0],
    buildingId: menaraSudirman.id,
    storeId: storeKopi.id,
    buyerName: "Nadia Pratama",
    deliveryPoint: "Lantai 12, Ruang Rapat Melati",
    notes: "Mohon titip di resepsionis lantai 12.",
    buyerLatitude: -6.2243,
    buyerLongitude: 106.8096,
    distanceMeters: 15,
    status: "PENDING",
    paymentStatus: "UNPAID",
    deliveryFee: storeKopi.deliveryFee,
    lines: [
      {
        productId: prodEsKopi.id,
        variantId: varEsKopiRegular.id,
        productNameSnapshot: prodEsKopi.name,
        variantNameSnapshot: varEsKopiRegular.name,
        unitPriceSnapshot: varEsKopiRegular.price,
        quantity: 2,
        notes: "Sedikit es",
      },
    ],
  });

  await ensureOrderWithLines(db, {
    orderCode: orderCodes[1],
    buildingId: menaraSudirman.id,
    storeId: storeKopi.id,
    buyerName: "Raka Wijaya",
    deliveryPoint: "Lantai 8, Meja 8B",
    buyerLatitude: -6.2245,
    buyerLongitude: 106.8094,
    distanceMeters: 25,
    status: "COMPLETED",
    paymentStatus: "PAID",
    deliveryFee: storeKopi.deliveryFee,
    lines: [
      {
        productId: prodMatchaLatte.id,
        variantId: varMatchaLarge.id,
        productNameSnapshot: prodMatchaLatte.name,
        variantNameSnapshot: varMatchaLarge.name,
        unitPriceSnapshot: varMatchaLarge.price,
        quantity: 1,
      },
      {
        productId: prodCroissant.id,
        variantId: null,
        productNameSnapshot: prodCroissant.name,
        variantNameSnapshot: null,
        unitPriceSnapshot: prodCroissant.basePrice,
        quantity: 1,
      },
    ],
  });

  await ensureOrderWithLines(db, {
    orderCode: orderCodes[2],
    buildingId: apartemenKuningan.id,
    storeId: storeDapur.id,
    buyerName: "Tania Kusuma",
    deliveryPoint: "Tower B, Unit 1904",
    buyerLatitude: -6.2216,
    buyerLongitude: 106.8325,
    distanceMeters: 20,
    status: "COMPLETED",
    paymentStatus: "PAID",
    deliveryFee: storeDapur.deliveryFee,
    lines: [
      {
        productId: prodNasiAyam.id,
        variantId: varNasiJumbo.id,
        productNameSnapshot: prodNasiAyam.name,
        variantNameSnapshot: varNasiJumbo.name,
        unitPriceSnapshot: varNasiJumbo.price,
        quantity: 1,
      },
      {
        productId: prodEsTehLeci.id,
        variantId: null,
        productNameSnapshot: prodEsTehLeci.name,
        variantNameSnapshot: null,
        unitPriceSnapshot: prodEsTehLeci.basePrice,
        quantity: 1,
      },
    ],
  });

    return {
      superAdminId: superAdmin.id,
      platformAdminId: platformAdmin.id,
      buildingSlugs: [
        menaraSudirman.slug,
        apartemenKuningan.slug,
        wismaSatrio.slug,
      ],
      storeIds: [storeKopi.id, storeDapur.id, storeRoti.id, storeMatcha.id],
      orderCodes,
    };
  });
}

async function runCli() {
  await import("dotenv/config");
  const db = await getDb();
  const summary = await seedDemoData(db);
  console.log(
    `Demo seed siap: ${summary.buildingSlugs.length} Building, ${summary.storeIds.length} Store, ${summary.orderCodes.length} Order.`,
  );
  process.exit(0);
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  runCli().catch((err) => {
    console.error("Gagal menjalankan seed demo:", err);
    process.exit(1);
  });
}
