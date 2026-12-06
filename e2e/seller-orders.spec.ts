import { expect, test } from "@playwright/test";

test.describe("Seller Simplified Order Dashboard E2E", () => {
  test("Seller views orders without payment status or completion actions, cancels ghost order, sees no Courier/Buyer WA/tracking chrome, and manages in-flight Order after Store deactivation", async ({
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
        name: "Tower T7",
        slug: "tower-t7",
        address: "Jl. Order No. 7",
        latitude: -6.22,
        longitude: 106.82,
        radiusMeters: 200,
      },
    });
    expect(bRes.status()).toBe(201);
    const buildingId = ((await bRes.json()) as { building: { id: string } })
      .building.id;

    const sellerApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    await sellerApi.post("/api/auth/register-seller", {
      data: {
        name: "Seller T7",
        email: "seller-t7@jarak.id",
        password: "password123",
      },
    });
    const storeRes = await sellerApi.post("/api/seller/store", {
      data: {
        buildingId,
        name: "Kopi T7",
        whatsappNumber: "081277771111",
        deliveryFee: 2000,
      },
    });
    const storeId = ((await storeRes.json()) as { store: { id: string } }).store
      .id;
    await adminApi.patch(`/api/admin/stores/${storeId}`, {
      data: { isActive: true },
    });

    const prodRes = await sellerApi.post("/api/seller/products", {
      data: { name: "Es Kopi T7", basePrice: 18000, isAvailable: true },
    });
    const productId = ((await prodRes.json()) as { product: { id: string } })
      .product.id;

    // Seed 2 Buyer Orders (without buyerWhatsapp)
    const buyerApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    const order1Res = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t7",
        storeId,
        buyerName: "Dewi Pertama",
        deliveryPoint: "Lantai 10 Suite 10A",
        notes: "Tolong kabari di lobi",
        latitude: -6.22,
        longitude: 106.82,
        lines: [
          { productId, quantity: 2, notes: "Gula sedikit" },
        ],
      },
    });
    expect(order1Res.status()).toBe(201);
    const order1 = (
      (await order1Res.json()) as {
        order: { orderCode: string };
      }
    ).order;

    const order2Res = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t7",
        storeId,
        buyerName: "Budi Ghost",
        deliveryPoint: "Ruang 2B",
        latitude: -6.22,
        longitude: 106.82,
        lines: [{ productId, quantity: 1 }],
      },
    });
    expect(order2Res.status()).toBe(201);
    const order2 = (
      (await order2Res.json()) as {
        order: { orderCode: string };
      }
    ).order;

    // 1. Seller logs in and navigates to /seller/orders (no Courier nav link)
    const sellerContext = await browser.newContext();
    const page = await sellerContext.newPage();
    await page.goto("/login");
    await page.getByLabel("Email atau Nomor HP").fill("seller-t7@jarak.id");
    await page.getByLabel("Kata Sandi").fill("password123");
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL(/\/seller$/);
    await expect(page.getByRole("link", { name: "Courier" })).toHaveCount(0);

    await page.getByRole("link", { name: "Pesanan", exact: true }).click();
    await expect(page).toHaveURL(/\/seller\/orders$/);
    await expect(
      page.getByRole("heading", { name: "Dasbor Pesanan" }),
    ).toBeVisible();

    // 2. Open Order 1 Detail dialog -> check snapshot, notes, and absence of Buyer WA / Tracking links
    const order1Card = page.locator('[data-slot="card"]', {
      hasText: order1.orderCode,
    });
    await expect(order1Card).toBeVisible();
    await expect(
      order1Card.getByRole("link", { name: "WhatsApp Buyer" }),
    ).toHaveCount(0);
    await order1Card.getByRole("button", { name: "Detail" }).click();

    const detailDialog = page.getByRole("dialog", {
      name: `Pesanan ${order1.orderCode}`,
    });
    await expect(detailDialog.getByText(/Dewi Pertama/)).toBeVisible();
    await expect(
      detailDialog.getByText("Titik Antar: Lantai 10 Suite 10A"),
    ).toBeVisible();
    await expect(detailDialog.getByText("Es Kopi T7 × 2")).toBeVisible();
    await expect(detailDialog.getByText("Catatan: Gula sedikit")).toBeVisible();
    await expect(
      detailDialog.getByRole("link", { name: "WhatsApp Buyer" }),
    ).toHaveCount(0);
    await expect(
      detailDialog.getByRole("link", { name: "Lihat Tracking Buyer" }),
    ).toHaveCount(0);
    await expect(detailDialog.getByRole("switch")).toHaveCount(0);
    await expect(
      detailDialog.getByRole("button", { name: "Selesaikan Pesanan" }),
    ).toHaveCount(0);
    await detailDialog.getByRole("button", { name: "Tutup" }).first().click();

    // 3. Verify no payment switches, Lunas/Belum Bayar badges, Selesaikan Pesanan, or Selesai filter
    await expect(page.getByRole("switch")).toHaveCount(0);
    await expect(page.getByText("Belum Bayar")).toHaveCount(0);
    await expect(page.getByText("Lunas")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Selesaikan Pesanan" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("radio", { name: /^Selesai/ }),
    ).toHaveCount(0);
    await expect(
      order1Card.getByText("Tercatat", { exact: true }),
    ).toBeVisible();

    // 4. Cancel ghost Order 2 via AlertDialog
    const order2Card = page.locator('[data-slot="card"]', {
      hasText: order2.orderCode,
    });
    await order2Card.getByRole("button", { name: "Batalkan" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Batalkan Pesanan" })
      .click();
    await expect(
      order2Card.getByText("Dibatalkan", { exact: true }),
    ).toBeVisible();
    await expect(
      order2Card.getByRole("button", { name: "Batalkan" }),
    ).toHaveCount(0);

    // 5. Deactivate Store while Order 3 is in-flight -> new Order blocked (404), Seller still manages Order 3
    const order3Res = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t7",
        storeId,
        buyerName: "Inflight Buyer",
        deliveryPoint: "Resepsionis Lt. 1",
        latitude: -6.22,
        longitude: 106.82,
        lines: [{ productId, quantity: 1 }],
      },
    });
    expect(order3Res.status()).toBe(201);
    const order3 = (
      (await order3Res.json()) as { order: { orderCode: string } }
    ).order;

    await adminApi.patch(`/api/admin/stores/${storeId}`, {
      data: { isActive: false },
    });

    const blockedOrderRes = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t7",
        storeId,
        buyerName: "Blocked Buyer",
        deliveryPoint: "Lobby",
        latitude: -6.22,
        longitude: 106.82,
        lines: [{ productId, quantity: 1 }],
      },
    });
    expect(blockedOrderRes.status()).toBe(404);

    await page.reload();
    await expect(page.getByText("Warung Berstatus Nonaktif")).toBeVisible();

    const order3Card = page.locator('[data-slot="card"]', {
      hasText: order3.orderCode,
    });
    await expect(
      order3Card.getByText("Tercatat", { exact: true }),
    ).toBeVisible();
    await order3Card.getByRole("button", { name: "Batalkan" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Batalkan Pesanan" })
      .click();
    await expect(
      order3Card.getByText("Dibatalkan", { exact: true }),
    ).toBeVisible();

    await sellerContext.close();
    await buyerApi.dispose();
    await sellerApi.dispose();
    await adminApi.dispose();
  });
});
