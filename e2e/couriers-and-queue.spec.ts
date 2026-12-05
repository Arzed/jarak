import { expect, test } from "@playwright/test";

test.describe("Store-Owned Courier Accounts & Courier Delivery Queue E2E", () => {
  test("Seller creates Store Courier, Courier claims/unclaims/completes Order with COD Paid, and Seller deactivation revokes Courier session", async ({
    browser,
    playwright,
  }) => {
    const adminApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });

    const superLogin = await adminApi.post("/api/auth/login", {
      data: { identifier: "admin@jarak.id", password: "admin12345" },
    });
    expect(superLogin.ok()).toBe(true);

    const bRes = await adminApi.post("/api/admin/buildings", {
      data: {
        name: "Tower T8",
        slug: "tower-t8",
        address: "Jl. Pengantaran No. 8",
        latitude: -6.22,
        longitude: 106.82,
        radiusMeters: 200,
      },
    });
    expect(bRes.status()).toBe(201);
    const buildingId = ((await bRes.json()) as { building: { id: string } })
      .building.id;

    // Seed Seller + Active Open Store + Product
    const sellerApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    const regSeller = await sellerApi.post("/api/auth/register-seller", {
      data: {
        name: "Seller T8",
        email: "seller-t8@jarak.id",
        password: "password123",
      },
    });
    expect(regSeller.status()).toBe(201);
    const sellerUserId = ((await regSeller.json()) as { user: { id: string } })
      .user.id;

    const storeRes = await sellerApi.post("/api/seller/store", {
      data: {
        buildingId,
        name: "Kopi T8",
        whatsappNumber: "081288881111",
        deliveryFee: 2000,
      },
    });
    const storeId = ((await storeRes.json()) as { store: { id: string } }).store
      .id;
    await adminApi.patch(`/api/admin/stores/${storeId}`, {
      data: { isActive: true },
    });

    const prodRes = await sellerApi.post("/api/seller/products", {
      data: { name: "Americano T8", basePrice: 16000, isAvailable: true },
    });
    const productId = ((await prodRes.json()) as { product: { id: string } })
      .product.id;

    // 1. Seller logs in and creates Courier T8 via /seller/couriers UI
    const sellerCtx = await browser.newContext();
    const sellerPage = await sellerCtx.newPage();
    await sellerPage.goto("/login");
    await sellerPage.getByLabel("Email atau Nomor HP").fill("seller-t8@jarak.id");
    await sellerPage.getByLabel("Password").fill("password123");
    await sellerPage.getByRole("button", { name: "Masuk" }).click();
    await expect(sellerPage).toHaveURL(/\/seller$/);

    await sellerPage.getByRole("link", { name: "Courier", exact: true }).click();
    await expect(sellerPage).toHaveURL(/\/seller\/couriers$/);

    await sellerPage
      .getByRole("button", { name: "Tambah Courier" })
      .first()
      .click();
    const courierDialog = sellerPage.getByRole("dialog", {
      name: "Tambah Akun Courier",
    });
    await courierDialog.getByLabel("Nama Courier").fill("Courier T8");
    await courierDialog
      .getByLabel("Email (Opsional)")
      .fill("courier-t8@jarak.id");
    await courierDialog.getByLabel("Nomor HP (Opsional)").fill("081288887777");
    await courierDialog.getByLabel("Password").fill("password123");
    await courierDialog.getByRole("button", { name: "Simpan Courier" }).click();
    await expect(
      sellerPage.getByText("Courier T8", { exact: true }),
    ).toBeVisible();

    // 2. Buyer places Order -> Seller moves Order to READY
    const buyerApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    const orderRes = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t8",
        storeId,
        buyerName: "Rani T8",
        buyerWhatsapp: "081399990000",
        deliveryPoint: "Lantai 12 Suite B",
        notes: "Kabar sebelum naik",
        latitude: -6.22,
        longitude: 106.82,
        lines: [{ productId, quantity: 1 }],
      },
    });
    expect(orderRes.status()).toBe(201);
    const createdOrder = (
      (await orderRes.json()) as {
        order: { id: string; orderCode: string; trackingToken: string };
      }
    ).order;

    await sellerApi.patch(`/api/seller/orders/${createdOrder.id}`, {
      data: { status: "PREPARING" },
    });
    await sellerApi.patch(`/api/seller/orders/${createdOrder.id}`, {
      data: { status: "READY" },
    });

    // 3. Courier T8 logs in -> claims -> unclaims -> re-claims
    const courierCtx = await browser.newContext();
    const courierPage = await courierCtx.newPage();
    await courierPage.goto("/login");
    await courierPage
      .getByLabel("Email atau Nomor HP")
      .fill("courier-t8@jarak.id");
    await courierPage.getByLabel("Password").fill("password123");
    await courierPage.getByRole("button", { name: "Masuk" }).click();
    await expect(courierPage).toHaveURL(/\/courier$/);

    const readyCard = courierPage.locator('[data-slot="card"]', {
      hasText: createdOrder.orderCode,
    });
    await expect(readyCard).toBeVisible();
    await readyCard.getByRole("button", { name: "Ambil Order" }).click();

    await expect(
      courierPage.getByRole("heading", { name: "Tugas Aktif Anda (1)" }),
    ).toBeVisible();
    const activeCard = courierPage.locator('[data-slot="card"]', {
      hasText: createdOrder.orderCode,
    });
    await expect(
      activeCard.getByText("Delivery Point: Lantai 12 Suite B"),
    ).toBeVisible();
    const waBuyerHref = await activeCard
      .getByRole("link", { name: "WhatsApp Buyer" })
      .getAttribute("href");
    expect(waBuyerHref).toContain("https://wa.me/6281399990000");

    // Release back to queue (unclaim) then re-claim
    await activeCard.getByRole("button", { name: "Lepas Order" }).click();
    await expect(
      courierPage.getByRole("heading", { name: "Tugas Aktif Anda (0)" }),
    ).toBeVisible();
    await readyCard.getByRole("button", { name: "Ambil Order" }).click();
    await expect(
      courierPage.getByRole("heading", { name: "Tugas Aktif Anda (1)" }),
    ).toBeVisible();

    // Seller sees assigned Courier on /seller/orders
    await sellerPage.goto("/seller/orders");
    const sellerOrderCard = sellerPage.locator('[data-slot="card"]', {
      hasText: createdOrder.orderCode,
    });
    await expect(
      sellerOrderCard.getByText("Courier: Courier T8"),
    ).toBeVisible();

    // 4. Courier completes delivery and marks COD Paid
    await activeCard.getByRole("button", { name: "Selesaikan Antar" }).click();
    const completeDialog = courierPage.getByRole("alertdialog");
    await completeDialog
      .getByRole("switch", {
        name: "Tandai Paid (pembayaran COD telah diterima)",
      })
      .click();
    await completeDialog
      .getByRole("button", { name: "Konfirmasi Selesai" })
      .click();
    await expect(
      courierPage.getByRole("heading", { name: "Tugas Aktif Anda (0)" }),
    ).toBeVisible();

    // Public tracking shows Selesai + Paid
    const buyerCtx = await browser.newContext();
    const buyerPage = await buyerCtx.newPage();
    await buyerPage.goto(`/track/${createdOrder.trackingToken}`);
    await expect(buyerPage.getByText("Paid", { exact: true })).toBeVisible();
    await expect(
      buyerPage.locator('[data-slot="badge"]', { hasText: "Selesai" }),
    ).toBeVisible();
    await buyerCtx.close();

    // 5. Super Admin deactivates Seller -> Courier session immediately revoked -> redirects to /login
    const deactRes = await adminApi.patch(`/api/admin/users/${sellerUserId}`, {
      data: { isActive: false },
    });
    expect(deactRes.status()).toBe(200);

    await courierPage.reload();
    await expect(courierPage).toHaveURL(/\/login$/);

    await courierCtx.close();
    await sellerCtx.close();
    await buyerApi.dispose();
    await sellerApi.dispose();
    await adminApi.dispose();
  });
});
