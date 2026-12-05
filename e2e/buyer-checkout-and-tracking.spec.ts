import { expect, test } from "@playwright/test";

test.describe("Single-Store Cart, Strict-Geofence Checkout, WhatsApp Handoff, & Public Buyer Order Tracking E2E", () => {
  test("Buyer manages single-Store cart, confirms Store switch, hits outside-radius block, checks out inside radius, gets wa.me link, and tracks via token", async ({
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
        name: "Tower T6",
        slug: "tower-t6",
        address: "Jl. Checkout No. 6",
        latitude: -6.22,
        longitude: 106.82,
        radiusMeters: 200,
      },
    });
    expect(bRes.status()).toBe(201);
    const buildingId = ((await bRes.json()) as { building: { id: string } })
      .building.id;

    // Store A: Active + Open
    const apiA = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    await apiA.post("/api/auth/register-seller", {
      data: {
        name: "Seller T6 A",
        email: "seller-t6-a@jarak.id",
        password: "password123",
      },
    });
    const storeARes = await apiA.post("/api/seller/store", {
      data: {
        buildingId,
        name: "Kopi T6 A",
        whatsappNumber: "081266661111",
        deliveryFee: 2000,
      },
    });
    const storeAId = ((await storeARes.json()) as { store: { id: string } })
      .store.id;
    await adminApi.patch(`/api/admin/stores/${storeAId}`, {
      data: { isActive: true },
    });

    const kopiRes = await apiA.post("/api/seller/products", {
      data: { name: "Es Kopi T6", basePrice: 18000, isAvailable: true },
    });
    const kopiId = ((await kopiRes.json()) as { product: { id: string } })
      .product.id;
    await apiA.post(`/api/seller/products/${kopiId}/variants`, {
      data: { name: "Regular", price: 18000, isAvailable: true },
    });
    await apiA.post(`/api/seller/products/${kopiId}/variants`, {
      data: { name: "Large", price: 24000, isAvailable: true },
    });

    // Store B: Active + Open
    const apiB = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    await apiB.post("/api/auth/register-seller", {
      data: {
        name: "Seller T6 B",
        email: "seller-t6-b@jarak.id",
        password: "password123",
      },
    });
    const storeBRes = await apiB.post("/api/seller/store", {
      data: {
        buildingId,
        name: "Warung T6 B",
        whatsappNumber: "081266662222",
        deliveryFee: 1000,
      },
    });
    const storeBId = ((await storeBRes.json()) as { store: { id: string } })
      .store.id;
    await adminApi.patch(`/api/admin/stores/${storeBId}`, {
      data: { isActive: true },
    });

    const sotoRes = await apiB.post("/api/seller/products", {
      data: { name: "Soto T6", basePrice: 25000, isAvailable: true },
    });
    const sotoId = ((await sotoRes.json()) as { product: { id: string } })
      .product.id;

    // 1. Outside-radius GPS blocks UI cart add AND server API checkout (403)
    const outsideCtx = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: -6.21, longitude: 106.82 },
    });
    const outsidePage = await outsideCtx.newPage();
    await outsidePage.goto(`/b/tower-t6/stores/${storeBId}`);
    await expect(
      outsidePage.getByText("Di Luar Jangkauan Pemesanan (Mode Baca)"),
    ).toBeVisible();
    await outsidePage
      .locator('[data-slot="card"]', { hasText: "Soto T6" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    await expect(
      outsidePage.getByRole("button", { name: /Tambah ke Keranjang/ }),
    ).toBeDisabled();

    const outsideApiRes = await outsidePage.request.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t6",
        storeId: storeBId,
        buyerName: "Andi Luar",
        buyerWhatsapp: "081234567890",
        deliveryPoint: "Lobby",
        latitude: -6.21,
        longitude: 106.82,
        lines: [{ productId: sotoId, quantity: 1 }],
      },
    });
    expect(outsideApiRes.status()).toBe(403);
    await outsideCtx.close();

    // 2. Inside-radius Buyer adds variant + note on Store A -> reload verifies localStorage persistence
    const insideCtx = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: -6.2201, longitude: 106.82 },
    });
    const page = await insideCtx.newPage();
    await page.goto(`/b/tower-t6/stores/${storeAId}`);
    await expect(page.getByText("Dalam Jangkauan Tower T6")).toBeVisible();

    await page
      .locator('[data-slot="card"]', { hasText: "Es Kopi T6" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    await page.getByRole("radio", { name: /Large/ }).click();
    await page.getByLabel("Catatan Product (Opsional)").fill("Es sedikit");
    await page.getByRole("button", { name: /Tambah ke Keranjang/ }).click();
    const cartBar = page.locator('[data-testid="cart-bar"]');
    await expect(cartBar.getByText("Kopi T6 A")).toBeVisible();
    await expect(cartBar.getByText(/Subtotal\s*Rp\s*24\.000/)).toBeVisible();

    await page.reload();
    await expect(cartBar.getByText(/Subtotal\s*Rp\s*24\.000/)).toBeVisible();

    // 3. Visit Store B -> adding triggers single-Store AlertDialog confirmation
    await page.goto(`/b/tower-t6/stores/${storeBId}`);
    await page
      .locator('[data-slot="card"]', { hasText: "Soto T6" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    await page.getByRole("button", { name: /Tambah ke Keranjang/ }).click();
    await expect(
      page.getByRole("alertdialog", { name: /Ganti Keranjang/ }),
    ).toBeVisible();

    // Cancel keeps Store A cart
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Batal" })
      .click();
    await page.getByRole("dialog").getByRole("button", { name: "Tutup" }).click();
    await expect(cartBar.getByText("Kopi T6 A")).toBeVisible();

    // Confirm replaces cart with Store B
    await page
      .locator('[data-slot="card"]', { hasText: "Soto T6" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    await page.getByRole("button", { name: /Tambah ke Keranjang/ }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Ganti Keranjang" })
      .click();
    await expect(cartBar.getByText(/Subtotal\s*Rp\s*25\.000/)).toBeVisible();

    // 4. Open Cart & Checkout dialog -> adjust qty to 2 -> submit Order
    await page.getByRole("button", { name: "Lihat Keranjang" }).click();
    const checkoutDialog = page.getByRole("dialog", {
      name: "Keranjang & Checkout Order",
    });
    await checkoutDialog.getByRole("button", { name: "Tambah Soto T6" }).click();
    await expect(checkoutDialog.getByText(/Rp\s*51\.000/).first()).toBeVisible();

    await checkoutDialog.getByLabel("Nama Lengkap").fill("Andi Wijaya");
    await checkoutDialog.getByLabel("Nomor WhatsApp").fill("081234567890");
    await checkoutDialog.getByLabel("Delivery Point").fill("Lantai 8 Ruang 8B");
    await checkoutDialog
      .getByLabel("Catatan Order (Opsional)")
      .fill("Tolong bawa sendok");
    await checkoutDialog.getByRole("button", { name: /Buat Order/ }).click();

    await expect(page).toHaveURL(/\/track\/.+\?created=1$/);
    const trackUrl = new URL(page.url());
    const trackingPath = trackUrl.pathname;

    await expect(page.getByText(/Order Berhasil Dicatat/)).toBeVisible();
    await expect(
      page.getByText(`http://localhost:3100${trackingPath}`),
    ).toBeVisible();
    await expect(page.getByText("Menunggu Konfirmasi").first()).toBeVisible();
    await expect(page.getByText("Unpaid", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Delivery Point: Lantai 8 Ruang 8B"),
    ).toBeVisible();
    await expect(page.getByText("Soto T6 × 2")).toBeVisible();

    // Inspect WhatsApp deep-link href + encoded payload
    const waLink = page.getByRole("link", { name: "Kirim Order via WhatsApp" });
    await expect(waLink).toBeVisible();
    const waHref = await waLink.getAttribute("href");
    expect(waHref).toBeTruthy();
    expect(waHref!.startsWith("https://wa.me/6281266662222?text=")).toBe(true);
    const decodedText = new URL(waHref!).searchParams.get("text") ?? "";
    expect(decodedText).toContain("Soto T6 x2");
    expect(decodedText).toContain("Lantai 8 Ruang 8B");
    expect(decodedText).toContain("Tolong bawa sendok");
    expect(decodedText).toContain("1.000");
    expect(decodedText).toContain("51.000");
    expect(decodedText).toContain(`http://localhost:3100${trackingPath}`);

    // Original browser homepage shows Order in Riwayat Order Terakhir
    await page.goto("/");
    await expect(page.getByText("Riwayat Order Terakhir")).toBeVisible();
    await expect(page.getByText(/Warung T6 B/)).toBeVisible();
    await insideCtx.close();

    // 5. Fresh unauthenticated Buyer browser context can view Order via tracking token
    const publicBuyerCtx = await browser.newContext();
    const publicBuyerPage = await publicBuyerCtx.newPage();
    await publicBuyerPage.goto(trackingPath);
    await expect(
      publicBuyerPage.getByText("Delivery Point: Lantai 8 Ruang 8B"),
    ).toBeVisible();
    await expect(
      publicBuyerPage.getByText("Unpaid", { exact: true }),
    ).toBeVisible();
    await publicBuyerCtx.close();

    await apiA.dispose();
    await apiB.dispose();
    await adminApi.dispose();
  });
});
