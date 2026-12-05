import { expect, test } from "@playwright/test";

test.describe("Buyer QR/GPS Discovery, Geofence, & Read-Only Browsing E2E", () => {
  test("Buyer enters via / or QR /b/{slug}, handles GPS denied/outside/demo/inside states, filters & searches Stores/Products", async ({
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

    // Seed 2 active Buildings (near & far)
    const bNearRes = await adminApi.post("/api/admin/buildings", {
      data: {
        name: "Tower T5 Dekat",
        slug: "tower-t5-near",
        address: "Jl. Dekat No. 5",
        latitude: -6.22,
        longitude: 106.82,
        radiusMeters: 200,
      },
    });
    expect(bNearRes.status()).toBe(201);
    const nearBuildingId = (
      (await bNearRes.json()) as { building: { id: string } }
    ).building.id;

    const bFarRes = await adminApi.post("/api/admin/buildings", {
      data: {
        name: "Tower T5 Jauh",
        slug: "tower-t5-far",
        address: "Jl. Jauh No. 50",
        latitude: -6.18,
        longitude: 106.82,
        radiusMeters: 200,
      },
    });
    expect(bFarRes.status()).toBe(201);

    // 1. Active + Open Store in Tower T5 Dekat
    const openApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    await openApi.post("/api/auth/register-seller", {
      data: {
        name: "Seller T5 Open",
        email: "seller-t5-open@jarak.id",
        password: "password123",
      },
    });
    const openStoreRes = await openApi.post("/api/seller/store", {
      data: {
        buildingId: nearBuildingId,
        name: "Kopi T5 Buka",
        description: "Kopi harian gedung",
        whatsappNumber: "081255551111",
        deliveryFee: 2000,
      },
    });
    const openStoreId = ((await openStoreRes.json()) as { store: { id: string } })
      .store.id;
    await adminApi.patch(`/api/admin/stores/${openStoreId}`, {
      data: { isActive: true },
    });

    const catDrinkRes = await openApi.post("/api/seller/categories", {
      data: { name: "Minuman" },
    });
    const catDrinkId = (
      (await catDrinkRes.json()) as { category: { id: string } }
    ).category.id;
    const catFoodRes = await openApi.post("/api/seller/categories", {
      data: { name: "Camilan" },
    });
    const catFoodId = (
      (await catFoodRes.json()) as { category: { id: string } }
    ).category.id;

    const prodCoffeeRes = await openApi.post("/api/seller/products", {
      data: {
        name: "Es Kopi T5",
        description: "Kopi gula aren spesial",
        categoryId: catDrinkId,
        basePrice: 18000,
        isAvailable: true,
      },
    });
    const prodCoffeeId = (
      (await prodCoffeeRes.json()) as { product: { id: string } }
    ).product.id;
    await openApi.post(`/api/seller/products/${prodCoffeeId}/variants`, {
      data: { name: "Regular", price: 18000, isAvailable: true },
    });
    await openApi.post(`/api/seller/products/${prodCoffeeId}/variants`, {
      data: { name: "Large", price: 24000, isAvailable: false },
    });

    await openApi.post("/api/seller/products", {
      data: {
        name: "Risoles Mayo",
        categoryId: catFoodId,
        basePrice: 8000,
        isAvailable: true,
      },
    });

    // 2. Active + Closed Store in Tower T5 Dekat
    const closedApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    await closedApi.post("/api/auth/register-seller", {
      data: {
        name: "Seller T5 Closed",
        email: "seller-t5-closed@jarak.id",
        password: "password123",
      },
    });
    const closedStoreRes = await closedApi.post("/api/seller/store", {
      data: {
        buildingId: nearBuildingId,
        name: "Warung T5 Tutup",
        whatsappNumber: "081255552222",
        deliveryFee: 3000,
      },
    });
    const closedStoreId = (
      (await closedStoreRes.json()) as { store: { id: string } }
    ).store.id;
    await closedApi.patch("/api/seller/store", { data: { isOpen: false } });
    await adminApi.patch(`/api/admin/stores/${closedStoreId}`, {
      data: { isActive: true },
    });
    await closedApi.post("/api/seller/products", {
      data: { name: "Nasi T5 Tutup", basePrice: 25000, isAvailable: true },
    });

    // 3. Inactive Store in Tower T5 Dekat (must stay hidden)
    const inactiveApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    await inactiveApi.post("/api/auth/register-seller", {
      data: {
        name: "Seller T5 Inactive",
        email: "seller-t5-inactive@jarak.id",
        password: "password123",
      },
    });
    await inactiveApi.post("/api/seller/store", {
      data: {
        buildingId: nearBuildingId,
        name: "Kios T5 Inactive",
        whatsappNumber: "081255553333",
        deliveryFee: 0,
      },
    });
    await inactiveApi.post("/api/seller/products", {
      data: { name: "Menu Rahasia T5", basePrice: 12000, isAvailable: true },
    });

    // Case A: Homepage / with mocked inside-radius GPS sorts Tower T5 Dekat before Tower T5 Jauh
    const nearCtx = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: -6.2202, longitude: 106.82 },
    });
    const nearHome = await nearCtx.newPage();
    await nearHome.goto("/");
    await expect(
      nearHome.getByText("Diurutkan dari Building Terdekat"),
    ).toBeVisible();
    const bodyText = await nearHome.locator("main").innerText();
    expect(bodyText.indexOf("Tower T5 Dekat")).toBeLessThan(
      bodyText.indexOf("Tower T5 Jauh"),
    );

    // Direct QR entry /b/tower-t5-near with inside GPS + Product search
    await nearHome.goto("/b/tower-t5-near");
    await expect(
      nearHome.getByText("Dalam Jangkauan Tower T5 Dekat"),
    ).toBeVisible();
    await expect(nearHome.getByText("Kopi T5 Buka")).toBeVisible();
    await expect(nearHome.getByText("Warung T5 Tutup")).toBeVisible();
    await expect(nearHome.getByText("Tutup", { exact: true })).toBeVisible();
    await expect(nearHome.getByText("Kios T5 Inactive")).toHaveCount(0);

    await nearHome
      .getByPlaceholder("Cari nama Store atau Product di Building ini...")
      .fill("Es Kopi T5");
    await expect(nearHome.getByText("Kopi T5 Buka")).toBeVisible();
    await expect(nearHome.getByText("Warung T5 Tutup")).toHaveCount(0);

    await nearHome
      .getByPlaceholder("Cari nama Store atau Product di Building ini...")
      .fill("Menu Rahasia T5");
    await expect(
      nearHome.getByText("Store atau Product Tidak Ditemukan"),
    ).toBeVisible();
    await nearCtx.close();

    // Case B: Outside-radius GPS shows out-of-range banner and disables ordering
    const outsideCtx = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: -6.21, longitude: 106.82 },
    });
    const outsidePage = await outsideCtx.newPage();
    await outsidePage.goto(`/b/tower-t5-near/stores/${openStoreId}`);
    await expect(
      outsidePage.getByText("Di Luar Jangkauan Pemesanan (Mode Baca)"),
    ).toBeVisible();
    await outsidePage
      .locator('[data-slot="card"]', { hasText: "Es Kopi T5" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    await expect(
      outsidePage.getByRole("button", { name: /Tambah ke Keranjang/ }),
    ).toBeDisabled();
    await outsideCtx.close();

    // Case C: Denied GPS -> manual building list on /, read-only QR entry, category filter, and Demo Simulation toggle
    const deniedCtx = await browser.newContext();
    await deniedCtx.addInitScript(() => {
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: (
            _success: PositionCallback,
            error?: PositionErrorCallback,
          ) => {
            if (error) {
              error({
                code: 1,
                message: "User denied Geolocation",
                PERMISSION_DENIED: 1,
                POSITION_UNAVAILABLE: 2,
                TIMEOUT: 3,
              });
            }
          },
          watchPosition: () => 0,
          clearWatch: () => {},
        },
      });
    });

    const deniedPage = await deniedCtx.newPage();
    await deniedPage.goto("/");
    await expect(
      deniedPage.getByText("Pilih Building Secara Manual"),
    ).toBeVisible();
    await expect(deniedPage.getByText("Tower T5 Dekat")).toBeVisible();

    // Navigate via QR URL /b/tower-t5-near
    await deniedPage.goto("/b/tower-t5-near");
    await expect(
      deniedPage.getByText("Lokasi Tidak Aktif (Mode Baca)"),
    ).toBeVisible();

    // Open Kopi T5 Buka catalog
    await deniedPage
      .locator('[data-slot="card"]', { hasText: "Kopi T5 Buka" })
      .getByRole("link", { name: "Lihat Katalog" })
      .click();
    await expect(deniedPage).toHaveURL(
      new RegExp(`/b/tower-t5-near/stores/${openStoreId}$`),
    );

    // Category filter: Minuman shows Es Kopi T5 and hides Risoles Mayo
    await deniedPage.getByRole("button", { name: "Minuman" }).click();
    await expect(deniedPage.getByText("Es Kopi T5")).toBeVisible();
    await expect(deniedPage.getByText("Risoles Mayo")).toHaveCount(0);

    // Open Product detail: variants & disabled Order CTA in read-only mode
    await deniedPage
      .locator('[data-slot="card"]', { hasText: "Es Kopi T5" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    const dialog = deniedPage.getByRole("dialog");
    await expect(dialog.getByRole("radio", { name: /Regular/ })).toBeChecked();
    await expect(dialog.getByRole("radio", { name: /Large/ })).toBeDisabled();
    await expect(
      dialog.getByRole("button", { name: /Tambah ke Keranjang/ }),
    ).toBeDisabled();
    await dialog.getByRole("button", { name: "Tutup" }).click();

    // Click Demo Location Simulation button -> switches to Mode Demo & enables Order CTA
    await deniedPage
      .getByRole("button", { name: "Simulasikan Lokasi di Building Ini" })
      .click();
    await expect(deniedPage.getByText("Mode Demo")).toBeVisible();
    await expect(
      deniedPage.getByText("Dalam Jangkauan Tower T5 Dekat"),
    ).toBeVisible();

    await deniedPage
      .locator('[data-slot="card"]', { hasText: "Es Kopi T5" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    await expect(
      deniedPage
        .getByRole("dialog")
        .getByRole("button", { name: /Tambah ke Keranjang/ }),
    ).toBeEnabled();
    await deniedPage
      .getByRole("dialog")
      .getByRole("button", { name: "Tutup" })
      .click();

    // Closed Store keeps Order CTA disabled even when inside radius in Demo Mode
    await deniedPage.goto(`/b/tower-t5-near/stores/${closedStoreId}`);
    await expect(deniedPage.getByText("Store Sedang Tutup")).toBeVisible();
    await deniedPage
      .locator('[data-slot="card"]', { hasText: "Nasi T5 Tutup" })
      .getByRole("button", { name: "Lihat Detail" })
      .click();
    await expect(
      deniedPage
        .getByRole("dialog")
        .getByRole("button", { name: /Tambah ke Keranjang/ }),
    ).toBeDisabled();

    await deniedCtx.close();
    await openApi.dispose();
    await closedApi.dispose();
    await inactiveApi.dispose();
    await adminApi.dispose();
  });
});
