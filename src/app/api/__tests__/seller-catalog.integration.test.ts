import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAdminBuilding } from "@/app/api/admin/buildings/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import {
  GET as getCategories,
  POST as postCategory,
} from "@/app/api/seller/categories/route";
import { PATCH as patchReorderCategories } from "@/app/api/seller/categories/reorder/route";
import {
  DELETE as deleteCategory,
  PATCH as patchCategory,
} from "@/app/api/seller/categories/[id]/route";
import {
  GET as getProducts,
  POST as postProduct,
} from "@/app/api/seller/products/route";
import {
  DELETE as deleteProduct,
  GET as getProductById,
  PATCH as patchProduct,
} from "@/app/api/seller/products/[id]/route";
import { POST as postVariant } from "@/app/api/seller/products/[id]/variants/route";
import {
  DELETE as deleteVariant,
  PATCH as patchVariant,
} from "@/app/api/seller/products/[id]/variants/[variantId]/route";
import { POST as postSellerStore } from "@/app/api/seller/store/route";
import { POST as postUpload } from "@/app/api/uploads/route";
import type { AppDb } from "@/db";
import { products, productVariants } from "@/db/schema";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import {
  createInMemoryMediaStorage,
  setMediaStorage,
} from "@/lib/media/storage";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Seller Store Catalog Management (Category, Product, Variant) integration", () => {
  let db: AppDb;
  let cleanup: () => Promise<void>;

  beforeEach(async () => {
    const testCtx = await createTestDb();
    db = testCtx.db;
    cleanup = testCtx.cleanup;
  });

  afterEach(async () => {
    await cleanup();
  });

  async function loginAs(identifier: string, password: string): Promise<string> {
    const res = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier, password },
      }),
    );
    expect(res.status).toBe(200);
    return extractCookieHeader(res);
  }

  async function setupCatalogTestActors() {
    await seedSuperAdmin(db, {
      email: "super@jarak.id",
      phone: "628110000001",
      password: "super-password",
    });
    const superCookie = await loginAs("super@jarak.id", "super-password");

    await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Platform Admin",
          email: "platform@jarak.id",
          password: "password123",
          role: "PLATFORM_ADMIN",
        },
      }),
    );
    const platformCookie = await loginAs("platform@jarak.id", "password123");

    await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Courier Satu",
          email: "courier@jarak.id",
          password: "password123",
          role: "COURIER",
        },
      }),
    );
    const courierCookie = await loginAs("courier@jarak.id", "password123");

    const buildingRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Menara Jarak",
          address: "Jl. Gatot Subroto No. 10",
          latitude: -6.22,
          longitude: 106.82,
        },
      }),
    );
    expect(buildingRes.status).toBe(201);
    const building = (await buildingRes.json()).building as { id: string };

    const regA = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller A",
          email: "seller-a@jarak.id",
          password: "password123",
        },
      }),
    );
    expect(regA.status).toBe(201);
    const sellerACookie = extractCookieHeader(regA);

    const storeARes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          buildingId: building.id,
          name: "Kopi A",
          whatsappNumber: "081234567890",
          deliveryFee: 2000,
        },
      }),
    );
    expect(storeARes.status).toBe(201);
    const storeA = (await storeARes.json()).store as { id: string };

    const regB = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller B",
          email: "seller-b@jarak.id",
          password: "password123",
        },
      }),
    );
    expect(regB.status).toBe(201);
    const sellerBCookie = extractCookieHeader(regB);

    const storeBRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerBCookie,
        body: {
          buildingId: building.id,
          name: "Warung B",
          whatsappNumber: "081234567891",
          deliveryFee: 3000,
        },
      }),
    );
    expect(storeBRes.status).toBe(201);
    const storeB = (await storeBRes.json()).store as { id: string };

    const regNoStore = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller No Store",
          email: "seller-nostore@jarak.id",
          password: "password123",
        },
      }),
    );
    expect(regNoStore.status).toBe(201);
    const sellerNoStoreCookie = extractCookieHeader(regNoStore);

    return {
      superCookie,
      platformCookie,
      courierCookie,
      building,
      sellerACookie,
      storeA,
      sellerBCookie,
      storeB,
      sellerNoStoreCookie,
    };
  }

  it("Slice 1: Seller can create, list, edit, reorder, and delete Product Category scoped to own Store", async () => {
    const { sellerACookie, storeA } = await setupCatalogTestActors();

    const create1 = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Minuman" },
      }),
    );
    expect(create1.status).toBe(201);
    const cat1 = (await create1.json()).category as {
      id: string;
      name: string;
      sortOrder: number;
      storeId: string;
    };
    expect(cat1.name).toBe("Minuman");
    expect(cat1.sortOrder).toBe(0);
    expect(cat1.storeId).toBe(storeA.id);

    const create2 = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Makanan" },
      }),
    );
    expect(create2.status).toBe(201);
    const cat2 = (await create2.json()).category as {
      id: string;
      name: string;
      sortOrder: number;
    };
    expect(cat2.sortOrder).toBe(1);

    const dup = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Minuman" },
      }),
    );
    expect(dup.status).toBe(409);

    const updateRes = await patchCategory(
      jsonRequest(`http://localhost/api/seller/categories/${cat1.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { name: "Kopi & Minuman" },
      }),
      { params: Promise.resolve({ id: cat1.id }) },
    );
    expect(updateRes.status).toBe(200);
    expect((await updateRes.json()).category.name).toBe("Kopi & Minuman");

    const reorderRes = await patchReorderCategories(
      jsonRequest("http://localhost/api/seller/categories/reorder", {
        method: "PATCH",
        cookie: sellerACookie,
        body: { categoryIds: [cat2.id, cat1.id] },
      }),
    );
    expect(reorderRes.status).toBe(200);
    const reorderedBody = (await reorderRes.json()) as {
      categories: Array<{ id: string; name: string; sortOrder: number }>;
    };
    expect(reorderedBody.categories.map((c) => c.id)).toEqual([
      cat2.id,
      cat1.id,
    ]);
    expect(reorderedBody.categories.map((c) => c.sortOrder)).toEqual([0, 1]);

    const listRes = await getCategories(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "GET",
        cookie: sellerACookie,
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      categories: Array<{ id: string }>;
    };
    expect(listBody.categories.map((c) => c.id)).toEqual([cat2.id, cat1.id]);

    // Insert a product linked to cat1 and verify deleting cat1 preserves the product with categoryId = null
    const [linkedProduct] = await db
      .insert(products)
      .values({
        storeId: storeA.id,
        categoryId: cat1.id,
        name: "Es Kopi Susu",
        basePrice: 18000,
      })
      .returning();

    const delRes = await deleteCategory(
      jsonRequest(`http://localhost/api/seller/categories/${cat1.id}`, {
        method: "DELETE",
        cookie: sellerACookie,
      }),
      { params: Promise.resolve({ id: cat1.id }) },
    );
    expect(delRes.status).toBe(200);

    const [afterDeleteProduct] = await db
      .select()
      .from(products)
      .where(eq(products.id, linkedProduct.id));
    expect(afterDeleteProduct).toBeDefined();
    expect(afterDeleteProduct.categoryId).toBeNull();
  });

  it("Slice 2: Seller can upload photo via MediaStorage stub and create, list, edit, toggle Available/Unavailable, and delete Product", async () => {
    const { sellerACookie, storeA } = await setupCatalogTestActors();

    const catRes = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Minuman" },
      }),
    );
    expect(catRes.status).toBe(201);
    const category = (await catRes.json()).category as { id: string };

    const stubStorage = createInMemoryMediaStorage();
    setMediaStorage(stubStorage);
    let uploadedUrl = "";
    try {
      const formData = new FormData();
      formData.append(
        "file",
        new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47])], "kopi.png", {
          type: "image/png",
        }),
      );
      const uploadRes = await postUpload(
        new Request("http://localhost/api/uploads", {
          method: "POST",
          headers: { cookie: sellerACookie },
          body: formData,
        }),
      );
      expect(uploadRes.status).toBe(201);
      uploadedUrl = ((await uploadRes.json()) as { url: string }).url;
      expect(uploadedUrl).toMatch(/^https:\/\/stub\.blob\.local\//);
    } finally {
      setMediaStorage(null);
    }

    // Invalid basePrice / imageUrl rejected (400)
    const badPrice = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Es Kopi",
          basePrice: -100,
        },
      }),
    );
    expect(badPrice.status).toBe(400);

    const floatPrice = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Es Kopi",
          basePrice: 15000.5,
        },
      }),
    );
    expect(floatPrice.status).toBe(400);

    const badImage = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Es Kopi",
          basePrice: 15000,
          imageUrl: "ftp://invalid.example.com/kopi.png",
        },
      }),
    );
    expect(badImage.status).toBe(400);

    // Valid Product create
    const createRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Es Kopi Susu Gula Aren",
          description: "Kopi robusta dengan susu segar",
          imageUrl: uploadedUrl,
          categoryId: category.id,
          basePrice: 18000,
          isAvailable: true,
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).product as {
      id: string;
      storeId: string;
      categoryId: string | null;
      name: string;
      description: string | null;
      imageUrl: string | null;
      basePrice: number;
      isAvailable: boolean;
      variants: unknown[];
    };
    expect(created.storeId).toBe(storeA.id);
    expect(created.categoryId).toBe(category.id);
    expect(created.imageUrl).toBe(uploadedUrl);
    expect(created.basePrice).toBe(18000);
    expect(created.isAvailable).toBe(true);
    expect(created.variants).toEqual([]);

    // List & Get single product
    const listRes = await getProducts(
      jsonRequest("http://localhost/api/seller/products", {
        method: "GET",
        cookie: sellerACookie,
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      products: Array<{ id: string }>;
    };
    expect(listBody.products.map((p) => p.id)).toEqual([created.id]);

    const getOneRes = await getProductById(
      jsonRequest(`http://localhost/api/seller/products/${created.id}`, {
        method: "GET",
        cookie: sellerACookie,
      }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(getOneRes.status).toBe(200);
    expect((await getOneRes.json()).product.name).toBe("Es Kopi Susu Gula Aren");

    // Edit & toggle Available/Unavailable
    const patchRes = await patchProduct(
      jsonRequest(`http://localhost/api/seller/products/${created.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: {
          name: "Kopi Susu Signature",
          basePrice: 20000,
          isAvailable: false,
          categoryId: null,
        },
      }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(patchRes.status).toBe(200);
    const updated = (await patchRes.json()).product as typeof created;
    expect(updated.name).toBe("Kopi Susu Signature");
    expect(updated.basePrice).toBe(20000);
    expect(updated.isAvailable).toBe(false);
    expect(updated.categoryId).toBeNull();

    // Delete product
    const delRes = await deleteProduct(
      jsonRequest(`http://localhost/api/seller/products/${created.id}`, {
        method: "DELETE",
        cookie: sellerACookie,
      }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(delRes.status).toBe(200);

    const afterDelGet = await getProductById(
      jsonRequest(`http://localhost/api/seller/products/${created.id}`, {
        method: "GET",
        cookie: sellerACookie,
      }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(afterDelGet.status).toBe(404);
  });

  it("Slice 3: Seller can manage 0..N single-level Product Variant per Product with individual prices and cascade delete", async () => {
    const { sellerACookie } = await setupCatalogTestActors();

    // Product starts with 0 variants -> basePrice applies
    const pRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Matcha Latte", basePrice: 22000 },
      }),
    );
    expect(pRes.status).toBe(201);
    const product = (await pRes.json()).product as {
      id: string;
      basePrice: number;
      variants: unknown[];
    };
    expect(product.basePrice).toBe(22000);
    expect(product.variants).toEqual([]);

    // Invalid variant price rejected
    const badPrice = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${product.id}/variants`, {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Small", price: -500 },
      }),
      { params: Promise.resolve({ id: product.id }) },
    );
    expect(badPrice.status).toBe(400);

    // Add 2 variants
    const v1Res = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${product.id}/variants`, {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Regular", price: 22000 },
      }),
      { params: Promise.resolve({ id: product.id }) },
    );
    expect(v1Res.status).toBe(201);
    const v1 = (await v1Res.json()).variant as {
      id: string;
      name: string;
      price: number;
      isAvailable: boolean;
      sortOrder: number;
    };
    expect(v1.sortOrder).toBe(0);
    expect(v1.isAvailable).toBe(true);

    const v2Res = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${product.id}/variants`, {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Large", price: 28000 },
      }),
      { params: Promise.resolve({ id: product.id }) },
    );
    expect(v2Res.status).toBe(201);
    const v2 = (await v2Res.json()).variant as typeof v1;
    expect(v2.sortOrder).toBe(1);

    // Duplicate variant name on same product -> 409
    const dupVar = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${product.id}/variants`, {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Regular", price: 23000 },
      }),
      { params: Promise.resolve({ id: product.id }) },
    );
    expect(dupVar.status).toBe(409);

    // Edit variant name/price and toggle availability
    const patchV2 = await patchVariant(
      jsonRequest(
        `http://localhost/api/seller/products/${product.id}/variants/${v2.id}`,
        {
          method: "PATCH",
          cookie: sellerACookie,
          body: { name: "Jumbo", price: 30000, isAvailable: false },
        },
      ),
      { params: Promise.resolve({ id: product.id, variantId: v2.id }) },
    );
    expect(patchV2.status).toBe(200);
    const updatedV2 = (await patchV2.json()).variant as typeof v1;
    expect(updatedV2.name).toBe("Jumbo");
    expect(updatedV2.price).toBe(30000);
    expect(updatedV2.isAvailable).toBe(false);

    // Fetching product returns nested variants
    const fetchedProduct = await getProductById(
      jsonRequest(`http://localhost/api/seller/products/${product.id}`, {
        method: "GET",
        cookie: sellerACookie,
      }),
      { params: Promise.resolve({ id: product.id }) },
    );
    expect(fetchedProduct.status).toBe(200);
    const fetchedBody = (await fetchedProduct.json()).product as {
      variants: Array<{ id: string; name: string; price: number }>;
    };
    expect(fetchedBody.variants.map((v) => v.name)).toEqual([
      "Regular",
      "Jumbo",
    ]);

    // Delete single variant
    const delV1 = await deleteVariant(
      jsonRequest(
        `http://localhost/api/seller/products/${product.id}/variants/${v1.id}`,
        {
          method: "DELETE",
          cookie: sellerACookie,
        },
      ),
      { params: Promise.resolve({ id: product.id, variantId: v1.id }) },
    );
    expect(delV1.status).toBe(200);

    // Deleting parent product cascades remaining variants
    const delParent = await deleteProduct(
      jsonRequest(`http://localhost/api/seller/products/${product.id}`, {
        method: "DELETE",
        cookie: sellerACookie,
      }),
      { params: Promise.resolve({ id: product.id }) },
    );
    expect(delParent.status).toBe(200);

    const remainingVariants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, product.id));
    expect(remainingVariants).toEqual([]);
  });

  it("Slice 4: enforces strict cross-Store isolation, RBAC, and Store requirement", async () => {
    const {
      superCookie,
      platformCookie,
      courierCookie,
      sellerACookie,
      sellerBCookie,
      sellerNoStoreCookie,
    } = await setupCatalogTestActors();

    // Unauthenticated rejected (401)
    expect(
      (
        await getCategories(
          jsonRequest("http://localhost/api/seller/categories", {
            method: "GET",
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await getProducts(
          jsonRequest("http://localhost/api/seller/products", {
            method: "GET",
          }),
        )
      ).status,
    ).toBe(401);

    // Non-SELLER roles rejected (403)
    for (const cookie of [superCookie, platformCookie, courierCookie]) {
      expect(
        (
          await getCategories(
            jsonRequest("http://localhost/api/seller/categories", {
              method: "GET",
              cookie,
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await getProducts(
            jsonRequest("http://localhost/api/seller/products", {
              method: "GET",
              cookie,
            }),
          )
        ).status,
      ).toBe(403);
    }

    // SELLER without a Store yet rejected (404)
    expect(
      (
        await getCategories(
          jsonRequest("http://localhost/api/seller/categories", {
            method: "GET",
            cookie: sellerNoStoreCookie,
          }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await postProduct(
          jsonRequest("http://localhost/api/seller/products", {
            method: "POST",
            cookie: sellerNoStoreCookie,
            body: { name: "Produk Awal", basePrice: 10000 },
          }),
        )
      ).status,
    ).toBe(404);

    // Seller A creates category, product, and variant
    const catARes = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Kategori A" },
      }),
    );
    const catA = (await catARes.json()).category as { id: string };

    const prodARes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Produk A",
          categoryId: catA.id,
          basePrice: 15000,
        },
      }),
    );
    const prodA = (await prodARes.json()).product as { id: string };

    const varARes = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${prodA.id}/variants`, {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Varian A", price: 17000 },
      }),
      { params: Promise.resolve({ id: prodA.id }) },
    );
    const varA = (await varARes.json()).variant as { id: string };

    // Seller B creates own category and product
    const catBRes = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: sellerBCookie,
        body: { name: "Kategori B" },
      }),
    );
    const catB = (await catBRes.json()).category as { id: string };

    const prodBRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerBCookie,
        body: {
          name: "Produk B",
          categoryId: catB.id,
          basePrice: 12000,
        },
      }),
    );
    const prodB = (await prodBRes.json()).product as { id: string };

    // Seller B listing only shows Seller B's records
    const listCatB = (await (
      await getCategories(
        jsonRequest("http://localhost/api/seller/categories", {
          method: "GET",
          cookie: sellerBCookie,
        }),
      )
    ).json()) as { categories: Array<{ id: string }> };
    expect(listCatB.categories.map((c) => c.id)).toEqual([catB.id]);

    const listProdB = (await (
      await getProducts(
        jsonRequest("http://localhost/api/seller/products", {
          method: "GET",
          cookie: sellerBCookie,
        }),
      )
    ).json()) as { products: Array<{ id: string }> };
    expect(listProdB.products.map((p) => p.id)).toEqual([prodB.id]);

    // Seller B cannot read, modify, reorder, attach, or delete Seller A's entities
    expect(
      (
        await patchCategory(
          jsonRequest(`http://localhost/api/seller/categories/${catA.id}`, {
            method: "PATCH",
            cookie: sellerBCookie,
            body: { name: "Hijacked" },
          }),
          { params: Promise.resolve({ id: catA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await deleteCategory(
          jsonRequest(`http://localhost/api/seller/categories/${catA.id}`, {
            method: "DELETE",
            cookie: sellerBCookie,
          }),
          { params: Promise.resolve({ id: catA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await patchReorderCategories(
          jsonRequest("http://localhost/api/seller/categories/reorder", {
            method: "PATCH",
            cookie: sellerBCookie,
            body: { categoryIds: [catB.id, catA.id] },
          }),
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await postProduct(
          jsonRequest("http://localhost/api/seller/products", {
            method: "POST",
            cookie: sellerBCookie,
            body: {
              name: "Cross Store Attach",
              categoryId: catA.id,
              basePrice: 10000,
            },
          }),
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await patchProduct(
          jsonRequest(`http://localhost/api/seller/products/${prodB.id}`, {
            method: "PATCH",
            cookie: sellerBCookie,
            body: { categoryId: catA.id },
          }),
          { params: Promise.resolve({ id: prodB.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await getProductById(
          jsonRequest(`http://localhost/api/seller/products/${prodA.id}`, {
            method: "GET",
            cookie: sellerBCookie,
          }),
          { params: Promise.resolve({ id: prodA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await patchProduct(
          jsonRequest(`http://localhost/api/seller/products/${prodA.id}`, {
            method: "PATCH",
            cookie: sellerBCookie,
            body: { isAvailable: false },
          }),
          { params: Promise.resolve({ id: prodA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await deleteProduct(
          jsonRequest(`http://localhost/api/seller/products/${prodA.id}`, {
            method: "DELETE",
            cookie: sellerBCookie,
          }),
          { params: Promise.resolve({ id: prodA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await postVariant(
          jsonRequest(
            `http://localhost/api/seller/products/${prodA.id}/variants`,
            {
              method: "POST",
              cookie: sellerBCookie,
              body: { name: "Hijack Variant", price: 5000 },
            },
          ),
          { params: Promise.resolve({ id: prodA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await patchVariant(
          jsonRequest(
            `http://localhost/api/seller/products/${prodA.id}/variants/${varA.id}`,
            {
              method: "PATCH",
              cookie: sellerBCookie,
              body: { price: 1 },
            },
          ),
          { params: Promise.resolve({ id: prodA.id, variantId: varA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await deleteVariant(
          jsonRequest(
            `http://localhost/api/seller/products/${prodA.id}/variants/${varA.id}`,
            {
              method: "DELETE",
              cookie: sellerBCookie,
            },
          ),
          { params: Promise.resolve({ id: prodA.id, variantId: varA.id }) },
        )
      ).status,
    ).toBe(404);
  });
});
