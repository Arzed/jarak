import { expect, test } from "@playwright/test";

test.describe("Buyer QR/GPS Discovery, Geofence, Bestsellers, & Quick-Add E2E", () => {
  test("Buyer sees only in-range Buildings on /, no search boxes, top-3 bestsellers, compact mobile banner, quick-add controls, and McD theme", async ({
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
        logoUrl:
          "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NDAiIGhlaWdodD0iMzIwIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGEyOTFjIi8+PC9zdmc+",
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

    // Case A: Mobile viewport Homepage / with inside-radius GPS hides out-of-range Building & shows McD theme
    const nearCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ["geolocation"],
      geolocation: { latitude: -6.2202, longitude: 106.82 },
    });
    const nearHome = await nearCtx.newPage();
    await nearHome.goto("/");
    await expect(
      nearHome.getByRole("heading", { name: "Pilih Lokasimu" }),
    ).toBeVisible();
    await expect(nearHome.locator("input")).toHaveCount(0);
    await expect(
      nearHome.getByRole("banner").getByRole("link", { name: "Masuk" }),
    ).toHaveCount(0);
    const footer = nearHome.getByRole("contentinfo");
    await expect(footer.getByText(/Halaman khusus warung/)).toBeVisible();
    await expect(footer.getByRole("link", { name: "Masuk" })).toBeVisible();
    await expect(nearHome.getByText("Tower T5 Dekat")).toBeVisible();
    await expect(nearHome.getByText("Tower T5 Jauh")).toHaveCount(0);
    const nearCard = nearHome.locator('[data-slot="card"]', {
      hasText: "Tower T5 Dekat",
    });
    await expect(nearCard.getByText("2 Warung Aktif")).toBeVisible();
    await expect(nearCard.getByText(/Radius/)).toHaveCount(0);
    await expect(nearCard.getByText("Dalam Radius")).toHaveCount(0);

    const lihatWarungBtn = nearCard.getByRole("link", { name: "Lihat Warung" });
    await expect(lihatWarungBtn).toBeVisible();
    const themeColors = await nearHome.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        primary: style.getPropertyValue("--primary").trim().toLowerCase(),
        accent: style.getPropertyValue("--accent").trim().toLowerCase(),
      };
    });
    expect(themeColors.primary).toBe("#da291c");
    expect(themeColors.accent).toBe("#ffc72c");
    const primaryBg = await lihatWarungBtn.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    expect(primaryBg).toBe("rgb(218, 41, 28)");
    const badgeBg = await nearCard
      .getByText("2 Warung Aktif")
      .evaluate((el) => getComputedStyle(el.closest('[data-slot="badge"]')!).backgroundColor);
    expect(badgeBg).toBe("rgb(255, 199, 44)");

    // Navigate to Building detail: no in-range geofence card, no search input, 3 bestsellers shown
    await lihatWarungBtn.click();
    await expect(nearHome).toHaveURL(/\/b\/tower-t5-near$/);
    await expect(nearHome.getByText("2 Warung Aktif")).toBeVisible();
    await expect(nearHome.getByText(/Dalam Jangkauan/)).toHaveCount(0);
    await expect(nearHome.locator("input")).toHaveCount(0);
    await expect(nearHome.getByText("Kopi T5 Buka")).toBeVisible();
    await expect(nearHome.getByText("Warung T5 Tutup")).toBeVisible();
    await expect(nearHome.getByText("Kios T5 Inactive")).toHaveCount(0);

    const topProductsBox = nearHome.locator(
      `[data-testid="store-top-products-${openStoreId}"]`,
    );
    await expect(topProductsBox.getByText("Menu Terlaris")).toBeVisible();
    const topScrollStrip = nearHome.locator(
      `[data-testid="store-top-products-scroll-${openStoreId}"]`,
    );
    await expect(topScrollStrip).toHaveClass(/overflow-x-auto/);
    await expect(topScrollStrip.getByText("Es Kopi T5")).toBeVisible();
    await expect(topScrollStrip.getByText("Risoles Mayo")).toBeVisible();

    // Open Store catalog: compact mobile geofence banner, no search box, inline quick-add
    await nearHome
      .locator('[data-slot="card"]', { hasText: "Kopi T5 Buka" })
      .getByRole("link", { name: "Lihat Menu" })
      .click();
    await expect(nearHome).toHaveURL(
      new RegExp(`/b/tower-t5-near/stores/${openStoreId}$`),
    );
    await expect(
      nearHome.locator('[data-testid="geofence-in-range-compact"]'),
    ).toBeVisible();
    const storeHeroThumb = nearHome.locator('[data-testid="store-hero-thumbnail"]');
    await expect(storeHeroThumb).toBeVisible();
    const heroImg = storeHeroThumb.getByRole("img", { name: "Kopi T5 Buka" });
    await expect(heroImg).toBeVisible();
    const heroBox = await heroImg.boundingBox();
    expect(heroBox).not.toBeNull();
    expect(heroBox!.width).toBeGreaterThan(250);
    expect(heroBox!.height).toBeGreaterThanOrEqual(150);
    await expect(nearHome.locator("input")).toHaveCount(0);

    // Inline quick-add on variant-less product switches to - 1 + stepper (with no card-footer divider)
    const risolesCard = nearHome.locator('[data-slot="card"]', {
      hasText: "Risoles Mayo",
    });
    await expect(risolesCard.locator('[data-slot="card-footer"]')).toHaveCount(
      0,
    );
    await risolesCard.getByRole("button", { name: "Tambah" }).click();
    await expect(
      risolesCard.getByRole("button", { name: "Tambah Risoles Mayo" }),
    ).toBeVisible();
    await risolesCard
      .getByRole("button", { name: "Tambah Risoles Mayo" })
      .click();
    await expect(
      nearHome.locator('[data-testid="cart-bar"]').getByText("2 Menu"),
    ).toBeVisible();

    // Variant product opens variant dialog on "+ Tambah"
    const coffeeCard = nearHome.locator('[data-slot="card"]', {
      hasText: "Es Kopi T5",
    });
    await coffeeCard.getByRole("button", { name: "Tambah" }).click();
    const variantDialog = nearHome.getByRole("dialog");
    await expect(
      variantDialog.getByRole("radio", { name: /Regular/ }),
    ).toBeChecked();
    await expect(
      variantDialog.getByRole("radio", { name: /Large/ }),
    ).toBeDisabled();
    await variantDialog.getByRole("button", { name: "Tutup" }).click();
    await nearCtx.close();

    // Case B: Outside-radius GPS hides Buildings on Home, shows read-only warning on direct Building/Store URL
    const outsideCtx = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: -6.21, longitude: 106.82 },
    });
    const outsidePage = await outsideCtx.newPage();
    await outsidePage.goto("/");
    await expect(
      outsidePage.getByText("Tidak Ada Lokasi dalam Jangkauan"),
    ).toBeVisible();
    await expect(outsidePage.locator('[data-slot="card"]')).toHaveCount(0);
    await expect(
      outsidePage.getByRole("link", { name: "Lihat Warung" }),
    ).toHaveCount(0);

    await outsidePage.goto(`/b/tower-t5-near/stores/${openStoreId}`);
    await expect(
      outsidePage.getByText("Di Luar Jangkauan Pemesanan (Mode Baca)"),
    ).toBeVisible();
    await expect(
      outsidePage
        .locator('[data-slot="card"]', { hasText: "Risoles Mayo" })
        .getByRole("button", { name: "Tambah" }),
    ).toBeDisabled();
    await outsideCtx.close();

    // Case C: Denied GPS -> Home empty state with Demo simulation buttons, direct QR read-only, category filter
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
    await expect(deniedPage.getByText("Izinkan Akses Lokasi")).toBeVisible();
    await deniedPage
      .getByRole("button", { name: "Simulasi: Tower T5 Dekat" })
      .click();
    await expect(deniedPage.getByText("Tower T5 Dekat")).toBeVisible();

    await deniedPage.goto(`/b/tower-t5-near/stores/${openStoreId}`);
    await expect(
      deniedPage.locator('[data-testid="geofence-in-range-compact"]'),
    ).toBeVisible();
    await deniedPage
      .getByRole("button", { name: "Minuman", exact: true })
      .click();
    await expect(deniedPage.getByText("Es Kopi T5")).toBeVisible();
    await expect(deniedPage.getByText("Risoles Mayo")).toHaveCount(0);

    // Closed Store keeps quick-add disabled even in Demo Mode
    await deniedPage.goto(`/b/tower-t5-near/stores/${closedStoreId}`);
    await expect(deniedPage.getByText("Warung Sedang Tutup")).toBeVisible();
    await expect(
      deniedPage
        .locator('[data-slot="card"]', { hasText: "Nasi T5 Tutup" })
        .getByRole("button", { name: "Tambah" }),
    ).toBeDisabled();

    // Verify global McD theme primary & accent colors on authenticated page (/login)
    await deniedPage.goto("/login");
    const loginTheme = await deniedPage.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        primary: style.getPropertyValue("--primary").trim().toLowerCase(),
        accent: style.getPropertyValue("--accent").trim().toLowerCase(),
      };
    });
    expect(loginTheme.primary).toBe("#da291c");
    expect(loginTheme.accent).toBe("#ffc72c");

    await deniedCtx.close();
    await openApi.dispose();
    await closedApi.dispose();
    await inactiveApi.dispose();
    await adminApi.dispose();
  });
});
