import { expect, test } from "@playwright/test";

test.describe("Single-Store Cart, Floating Cart, LocalStorage Profile, & 1-Click WhatsApp Checkout E2E", () => {
  test("Buyer uses quick-add, switches Store, opens checkout from Building & Store floating cart, persists profile in localStorage, and gets simplified wa.me link without tracking", async ({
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
        buildingIds: [buildingId],
        latitude: -6.22,
        longitude: 106.82,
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

    await apiA.post("/api/seller/products", {
      data: { name: "Es Kopi T6", basePrice: 18000, isAvailable: true },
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
        buildingIds: [buildingId],
        latitude: -6.22,
        longitude: 106.82,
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

    const b2Res = await adminApi.post("/api/admin/buildings", {
      data: {
        name: "Tower T6 Dua",
        slug: "tower-t6-dua",
        address: "Jl. Checkout No. 6B",
        latitude: -6.22,
        longitude: 106.82,
        radiusMeters: 200,
      },
    });
    expect(b2Res.status()).toBe(201);
    const building2Id = ((await b2Res.json()) as { building: { id: string } })
      .building.id;

    // Store C in Tower T6 Dua (to verify per-Building deliveryPoint isolation in localStorage)
    const apiC = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    await apiC.post("/api/auth/register-seller", {
      data: {
        name: "Seller T6 C",
        email: "seller-t6-c@jarak.id",
        password: "password123",
      },
    });
    const storeCRes = await apiC.post("/api/seller/store", {
      data: {
        buildingIds: [building2Id],
        latitude: -6.22,
        longitude: 106.82,
        name: "Bakso T6 C",
        whatsappNumber: "081266663333",
        deliveryFee: 0,
      },
    });
    const storeCId = ((await storeCRes.json()) as { store: { id: string } })
      .store.id;
    await adminApi.patch(`/api/admin/stores/${storeCId}`, {
      data: { isActive: true },
    });
    await apiC.post("/api/seller/products", {
      data: { name: "Bakso Urat T6", basePrice: 20000, isAvailable: true },
    });

    // 1. Removed routes return 404 & outside-radius API returns 403
    const removedTrackRes = await adminApi.get("/track/any-token");
    expect(removedTrackRes.status()).toBe(404);
    const removedCourierRes = await adminApi.get("/courier");
    expect(removedCourierRes.status()).toBe(404);

    const outsideApiRes = await adminApi.post("/api/public/orders", {
      data: {
        buildingSlug: "tower-t6",
        storeId: storeBId,
        buyerName: "Andi Luar",
        deliveryPoint: "Lobby",
        latitude: -6.21,
        longitude: 106.82,
        lines: [{ productId: sotoId, quantity: 1 }],
      },
    });
    expect(outsideApiRes.status()).toBe(403);

    // 2. Inside-radius Buyer adds item + note on Store A -> reload verifies cart persistence
    const insideCtx = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: -6.2201, longitude: 106.82 },
    });
    const page = await insideCtx.newPage();
    await page.addInitScript(() => {
      (window as unknown as { __openedWaUrls?: string[] }).__openedWaUrls = [];
      window.open = ((url?: string | URL) => {
        if (url) {
          (
            window as unknown as { __openedWaUrls?: string[] }
          ).__openedWaUrls?.push(String(url));
        }
        return {} as Window;
      }) as typeof window.open;
    });
    await page.goto(`/b/tower-t6/stores/${storeAId}`);

    await page
      .locator('[data-slot="card"]', { hasText: "Es Kopi T6" })
      .getByText("Es Kopi T6")
      .click();
    await page.getByLabel("Catatan Menu (Opsional)").fill("Es sedikit");
    await page.getByRole("button", { name: /Tambah ke Keranjang/ }).click();

    const cartBar = page.locator('[data-testid="cart-bar"]');
    await expect(cartBar.getByText("Kopi T6 A")).toBeVisible();
    await expect(cartBar.getByText(/Rp\s*18\.000/)).toBeVisible();

    // Floating cart works directly from Building Detail without redirecting first
    await page.goto("/b/tower-t6");
    await expect(cartBar.getByText("Kopi T6 A")).toBeVisible();
    await cartBar.getByRole("button").click();
    await expect(
      page.getByRole("dialog", { name: "Keranjang & Pesan via WhatsApp" }),
    ).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Tutup" }).first().click();

    // 3. Visit Store B -> quick-add triggers single-Store AlertDialog confirmation
    await page.goto(`/b/tower-t6/stores/${storeBId}`);
    await page
      .locator('[data-slot="card"]', { hasText: "Soto T6" })
      .getByRole("button", { name: "Tambah" })
      .click();
    await expect(
      page.getByRole("alertdialog", { name: /Ganti Keranjang/ }),
    ).toBeVisible();

    // Cancel keeps Store A cart
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Batal" })
      .click();
    await expect(cartBar.getByText("Kopi T6 A")).toBeVisible();

    // Confirm replaces cart with Store B
    await page
      .locator('[data-slot="card"]', { hasText: "Soto T6" })
      .getByRole("button", { name: "Tambah" })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Ganti Keranjang" })
      .click();
    await expect(cartBar.getByText(/Rp\s*25\.000/)).toBeVisible();

    // 4. Open checkout -> read-only Building, compact layout fits narrow mobile without scroll/overflow, green WA button -> 1-click Pesan via WhatsApp
    await page.setViewportSize({ width: 360, height: 800 });
    await cartBar.getByRole("button").click();
    const checkoutDialog = page.getByRole("dialog", {
      name: "Keranjang & Pesan via WhatsApp",
    });
    await expect(checkoutDialog.getByLabel("Nomor WhatsApp")).toHaveCount(0);

    const dialogBox = await checkoutDialog.boundingBox();
    expect(dialogBox).not.toBeNull();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(360);

    const buildingInput = checkoutDialog.getByLabel("Gedung");
    await expect(buildingInput).toHaveValue("Tower T6");
    await expect(buildingInput).toHaveAttribute("readonly", "");

    const waSubmitButton = checkoutDialog.getByRole("button", {
      name: /Pesan via WhatsApp/,
    });
    await expect(waSubmitButton).toBeInViewport();
    const waBtnBox = await waSubmitButton.boundingBox();
    expect(waBtnBox).not.toBeNull();
    expect(waBtnBox!.x + waBtnBox!.width).toBeLessThanOrEqual(
      dialogBox!.x + dialogBox!.width,
    );
    await expect(waSubmitButton.locator("svg")).toBeVisible();
    const waBgColor = await waSubmitButton.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    expect(waBgColor).toBe("rgb(37, 211, 102)");

    const scrollMetrics = await checkoutDialog
      .getByTestId("cart-dialog-scroll-area")
      .evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      }));
    expect(scrollMetrics.scrollHeight).toBeLessThanOrEqual(
      scrollMetrics.clientHeight,
    );
    expect(scrollMetrics.scrollWidth).toBeLessThanOrEqual(
      scrollMetrics.clientWidth,
    );

    await checkoutDialog.getByRole("button", { name: "Tambah Soto T6" }).click();
    await expect(checkoutDialog.getByText(/Rp\s*51\.000/).first()).toBeVisible();

    await checkoutDialog.getByLabel("Nama Lengkap").fill("Andi Wijaya");
    await checkoutDialog
      .getByLabel("Titik Antar")
      .fill("Lantai 8 Ruang 8B");
    await checkoutDialog
      .getByRole("button", { name: /Tambah catatan pesanan/i })
      .click();
    await checkoutDialog
      .getByLabel("Catatan Pesanan (Opsional)")
      .fill("Tolong bawa sendok");
    const bgOrderPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/public/orders") &&
        res.request().method() === "POST",
    );
    await waSubmitButton.click();
    await page.setViewportSize({ width: 1280, height: 720 });

    // Instant confirmation modal displays order code and updated wa.me link without waiting for API
    const confirmDialog = page.getByRole("dialog", { name: "Pesanan Tercatat" });
    await expect(confirmDialog).toBeVisible();
    const openedWaUrls = await page.evaluate(
      () => (window as unknown as { __openedWaUrls?: string[] }).__openedWaUrls ?? [],
    );
    expect(openedWaUrls).toHaveLength(1);
    expect(openedWaUrls[0]).toContain("https://wa.me/6281266662222?text=");
    const waLink = confirmDialog.getByRole("link", { name: "Buka WhatsApp" });
    await expect(waLink).toBeVisible();
    const waHref = await waLink.getAttribute("href");
    expect(waHref).toBeTruthy();
    expect(waHref!.startsWith("https://wa.me/6281266662222?text=")).toBe(true);
    const decodedText = new URL(waHref!).searchParams.get("text") ?? "";
    expect(decodedText).toContain("Halo *Warung T6 B*");
    expect(decodedText).toContain("*Saya pesan:*");
    expect(decodedText).toContain("1. Soto T6 x2");
    expect(decodedText).toContain("*Dibayar* Bayar di Tempat");
    expect(decodedText).toContain("*Untuk dikirim ke:*");
    expect(decodedText).toContain("Nama: Andi Wijaya");
    expect(decodedText).toContain("Gedung: Tower T6");
    expect(decodedText).toContain("Titik kirim: Lantai 8 Ruang 8B");
    expect(decodedText).toContain("Catatan: Tolong bawa sendok");
    expect(decodedText).not.toContain("Referensi pesanan:");
    expect(decodedText).toContain("ID pesan: JRK-");
    expect(decodedText).toMatch(/Tautan Pesanan: https?:\/\/[^\s]+\/seller\/orders/);
    expect(decodedText).not.toContain("/track/");

    // Background order persistence completes with 201 and matching orderCode
    const bgOrderRes = await bgOrderPromise;
    expect(bgOrderRes.status()).toBe(201);
    const bgOrderPayload = (await bgOrderRes.json()) as {
      order: { orderCode: string };
    };
    expect(decodedText).toContain(`ID pesan: ${bgOrderPayload.order.orderCode}`);

    await confirmDialog.getByRole("button", { name: "Tutup" }).first().click();

    // 5. Re-add item and reopen checkout -> localStorage auto-fills Nama Lengkap & Delivery Point
    await page
      .locator('[data-slot="card"]', { hasText: "Soto T6" })
      .getByRole("button", { name: "Tambah" })
      .click();
    await cartBar.getByRole("button").click();
    const secondCheckout = page.getByRole("dialog", {
      name: "Keranjang & Pesan via WhatsApp",
    });
    await expect(secondCheckout.getByLabel("Nama Lengkap")).toHaveValue(
      "Andi Wijaya",
    );
    await expect(
      secondCheckout.getByLabel("Titik Antar"),
    ).toHaveValue("Lantai 8 Ruang 8B");
    await secondCheckout.getByRole("button", { name: "Tutup" }).first().click();

    // 5b. Visiting a different Building keeps global buyerName while isolating deliveryPoint per Building
    await page.goto(`/b/tower-t6-dua/stores/${storeCId}`);
    await page
      .locator('[data-slot="card"]', { hasText: "Bakso Urat T6" })
      .getByRole("button", { name: "Tambah" })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Ganti Keranjang" })
      .click();
    await cartBar.getByRole("button").click();
    const otherBuildingCheckout = page.getByRole("dialog", {
      name: "Keranjang & Pesan via WhatsApp",
    });
    await expect(otherBuildingCheckout.getByLabel("Nama Lengkap")).toHaveValue(
      "Andi Wijaya",
    );
    await expect(otherBuildingCheckout.getByLabel("Gedung")).toHaveValue(
      "Tower T6 Dua",
    );
    await expect(
      otherBuildingCheckout.getByLabel("Titik Antar"),
    ).toHaveValue("");
    await otherBuildingCheckout.getByRole("button", { name: "Tutup" }).first().click();

    // 6. Homepage does NOT render Riwayat Order Terakhir
    await page.goto("/");
    await expect(page.getByText("Riwayat Order Terakhir")).toHaveCount(0);

    await insideCtx.close();
    await apiA.dispose();
    await apiB.dispose();
    await apiC.dispose();
    await adminApi.dispose();
  });
});
