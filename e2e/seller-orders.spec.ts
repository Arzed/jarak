import { expect, test } from "@playwright/test";

test.describe("Seller Order Dashboard & Self-Delivery E2E", () => {
  test("Seller processes Orders through self-delivery, toggles Paid, cancels ghost order, and completes in-flight Order after Store deactivation", async ({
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
    const varRes = await sellerApi.post(
      `/api/seller/products/${productId}/variants`,
      {
        data: { name: "Large", price: 24000, isAvailable: true },
      },
    );
    const variantId = ((await varRes.json()) as { variant: { id: string } })
      .variant.id;

    // Seed 2 Buyer Orders
    const buyerApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    const order1Res = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t7",
        storeId,
        buyerName: "Dewi Pertama",
        buyerWhatsapp: "081311112222",
        deliveryPoint: "Lantai 10 Suite 10A",
        notes: "Tolong kabari di lobi",
        latitude: -6.22,
        longitude: 106.82,
        lines: [
          { productId, variantId, quantity: 2, notes: "Gula sedikit" },
        ],
      },
    });
    expect(order1Res.status()).toBe(201);
    const order1 = (
      (await order1Res.json()) as {
        order: { orderCode: string; trackingToken: string };
      }
    ).order;

    const order2Res = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t7",
        storeId,
        buyerName: "Budi Ghost",
        buyerWhatsapp: "081333334444",
        deliveryPoint: "Ruang 2B",
        latitude: -6.22,
        longitude: 106.82,
        lines: [{ productId, variantId, quantity: 1 }],
      },
    });
    expect(order2Res.status()).toBe(201);
    const order2 = (
      (await order2Res.json()) as {
        order: { orderCode: string; trackingToken: string };
      }
    ).order;

    // 1. Seller logs in and navigates to /seller/orders
    const sellerContext = await browser.newContext();
    const page = await sellerContext.newPage();
    await page.goto("/login");
    await page.getByLabel("Email atau Nomor HP").fill("seller-t7@jarak.id");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL(/\/seller$/);

    await page.getByRole("link", { name: "Order", exact: true }).click();
    await expect(page).toHaveURL(/\/seller\/orders$/);
    await expect(
      page.getByRole("heading", { name: "Dashboard Order" }),
    ).toBeVisible();

    // 2. Open Order 1 Detail dialog -> check snapshot, notes, and WhatsApp Buyer link
    const order1Card = page.locator('[data-slot="card"]', {
      hasText: order1.orderCode,
    });
    await expect(order1Card).toBeVisible();
    await order1Card.getByRole("button", { name: "Detail" }).click();

    const detailDialog = page.getByRole("dialog", {
      name: `Order ${order1.orderCode}`,
    });
    await expect(detailDialog.getByText(/Dewi Pertama/)).toBeVisible();
    await expect(
      detailDialog.getByText("Delivery Point: Lantai 10 Suite 10A"),
    ).toBeVisible();
    await expect(
      detailDialog.getByText("Es Kopi T7 (Large) × 2"),
    ).toBeVisible();
    await expect(detailDialog.getByText("Catatan: Gula sedikit")).toBeVisible();
    const waBuyerHref = await detailDialog
      .getByRole("link", { name: "WhatsApp Buyer" })
      .getAttribute("href");
    expect(waBuyerHref).toContain("https://wa.me/6281311112222");
    await detailDialog.getByRole("button", { name: "Tutup" }).click();

    // 3. Complete full self-delivery flow & mark Paid on Order 1
    await order1Card.getByRole("button", { name: "Terima & Siapkan" }).click();
    await expect(
      order1Card.getByText("Sedang Disiapkan", { exact: true }),
    ).toBeVisible();

    await order1Card
      .getByRole("button", { name: "Tandai Siap Diantar" })
      .click();
    await expect(
      order1Card.getByText("Siap Diantar", { exact: true }),
    ).toBeVisible();

    await order1Card.getByRole("button", { name: "Antar Sendiri" }).click();
    await expect(
      order1Card.getByText("Dalam Pengantaran", { exact: true }),
    ).toBeVisible();
    await expect(
      order1Card.getByText("Diantar Sendiri", { exact: true }),
    ).toBeVisible();

    const paySwitch = order1Card.getByRole("switch", {
      name: `Status pembayaran ${order1.orderCode}`,
    });
    await paySwitch.click();
    await expect(paySwitch).toBeChecked();

    await order1Card.getByRole("button", { name: "Selesaikan Antar" }).click();
    await expect(
      order1Card.getByText("Selesai", { exact: true }),
    ).toBeVisible();

    // Verify public tracking reflects Selesai & Paid
    const publicBuyerCtx = await browser.newContext();
    const publicBuyerPage = await publicBuyerCtx.newPage();
    await publicBuyerPage.goto(`/track/${order1.trackingToken}`);
    await expect(
      publicBuyerPage.getByText("Paid", { exact: true }),
    ).toBeVisible();
    await expect(
      publicBuyerPage.locator('[data-slot="badge"]', { hasText: "Selesai" }),
    ).toBeVisible();
    await publicBuyerCtx.close();

    // 4. Cancel ghost Order 2 via AlertDialog
    const order2Card = page.locator('[data-slot="card"]', {
      hasText: order2.orderCode,
    });
    await order2Card.getByRole("button", { name: "Batalkan" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Batalkan Order" })
      .click();
    await expect(
      order2Card.getByText("Dibatalkan", { exact: true }),
    ).toBeVisible();
    await expect(
      order2Card.getByRole("switch", {
        name: `Status pembayaran ${order2.orderCode}`,
      }),
    ).toBeDisabled();

    // 5. Deactivate Store while Order 3 is in-flight -> new Order blocked (404), Seller completes Order 3
    const order3Res = await buyerApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t7",
        storeId,
        buyerName: "Inflight Buyer",
        buyerWhatsapp: "081355556666",
        deliveryPoint: "Resepsionis Lt. 1",
        latitude: -6.22,
        longitude: 106.82,
        lines: [{ productId, variantId, quantity: 1 }],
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
        buyerWhatsapp: "081377778888",
        deliveryPoint: "Lobby",
        latitude: -6.22,
        longitude: 106.82,
        lines: [{ productId, variantId, quantity: 1 }],
      },
    });
    expect(blockedOrderRes.status()).toBe(404);

    await page.reload();
    await expect(page.getByText("Store Berstatus Inactive")).toBeVisible();

    const order3Card = page.locator('[data-slot="card"]', {
      hasText: order3.orderCode,
    });
    await order3Card.getByRole("button", { name: "Terima & Siapkan" }).click();
    await order3Card
      .getByRole("button", { name: "Tandai Siap Diantar" })
      .click();
    await order3Card.getByRole("button", { name: "Antar Sendiri" }).click();
    await order3Card.getByRole("button", { name: "Selesaikan Antar" }).click();
    await expect(
      order3Card.getByText("Selesai", { exact: true }),
    ).toBeVisible();

    await sellerContext.close();
    await buyerApi.dispose();
    await sellerApi.dispose();
    await adminApi.dispose();
  });
});
