import { expect, test } from "@playwright/test";

// Minimal valid 1x1 transparent PNG
const PNG_1X1_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test.describe("Seller Onboarding, Store Setup, & Admin Moderation E2E", () => {
  test("Seller registers, sets up Store with upload, Platform Admin activates & moves Building, and Seller deactivation cascades", async ({
    browser,
    playwright,
  }) => {
    const adminApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });

    // Seed 2 active Buildings and Platform Admin via Super Admin
    const superLogin = await adminApi.post("/api/auth/login", {
      data: { identifier: "admin@jarak.id", password: "admin12345" },
    });
    expect(superLogin.ok()).toBe(true);

    const b1Res = await adminApi.post("/api/admin/buildings", {
      data: {
        name: "Tower Alpha T3",
        slug: "tower-alpha-t3",
        address: "Jl. Alpha No. 1",
        latitude: -6.22,
        longitude: 106.81,
      },
    });
    expect(b1Res.status()).toBe(201);

    const b2Res = await adminApi.post("/api/admin/buildings", {
      data: {
        name: "Tower Beta T3",
        slug: "tower-beta-t3",
        address: "Jl. Beta No. 2",
        latitude: -6.23,
        longitude: 106.82,
      },
    });
    expect(b2Res.status()).toBe(201);

    const pRes = await adminApi.post("/api/admin/users", {
      data: {
        name: "Platform T3",
        email: "platform-t3@jarak.id",
        password: "password123",
        role: "PLATFORM_ADMIN",
      },
    });
    expect(pRes.status()).toBe(201);

    // 1. Seller registers via /register/seller -> lands on /seller setup form
    const sellerContext = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: -6.22, longitude: 106.81 },
    });
    const sellerPage = await sellerContext.newPage();
    await sellerPage.goto("/register/seller");
    await sellerPage.getByLabel("Nama Lengkap").fill("Rina Kopi");
    await sellerPage.getByLabel("Email").fill("seller-t3@jarak.id");
    await sellerPage.getByLabel("Kata Sandi").fill("password123");
    await sellerPage
      .getByRole("button", { name: "Daftar & Lanjut Atur Warung" })
      .click();
    await expect(sellerPage).toHaveURL(/\/seller$/);
    await expect(
      sellerPage.getByText("Lengkapi Profil Warung Anda"),
    ).toBeVisible();

    // 2. Seller fills Store setup form (GPS-filtered checkbox) + uploads logo PNG
    const alphaCheckbox = sellerPage.getByRole("checkbox", {
      name: /Tower Alpha T3/,
    });
    await expect(alphaCheckbox).toBeVisible();
    await expect(
      sellerPage.getByRole("checkbox", { name: /Tower Beta T3/ }),
    ).toHaveCount(0);
    await alphaCheckbox.click();
    await sellerPage.getByLabel("Nama Warung").fill("Kopi Lantai 3");
    await sellerPage.getByLabel("Nomor WhatsApp").fill("081277776666");
    await sellerPage.getByLabel("Ongkir (Rp)").fill("2000");

    await sellerPage.locator("#store-logo-file").setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: PNG_1X1_BUFFER,
    });
    await expect(
      sellerPage.getByText("Foto warung berhasil diunggah"),
    ).toBeVisible();

    await sellerPage.getByRole("button", { name: "Buat Warung" }).click();
    await expect(
      sellerPage.getByText("Menunggu Aktivasi Admin Platform", { exact: true }),
    ).toBeVisible();

    // Toggle Open/Closed & update Delivery Fee
    await sellerPage.getByRole("switch").click();
    await expect(sellerPage.getByText("Tutup", { exact: true })).toBeVisible();
    await sellerPage.getByLabel("Ongkir (Rp)").fill("3000");
    await sellerPage
      .getByRole("button", { name: "Simpan Perubahan Warung" })
      .click();
    await expect(
      sellerPage.getByText("Profil warung berhasil diperbarui"),
    ).toBeVisible();

    // 3. Platform Admin opens /admin/stores, activates & moves Store to Tower Beta T3
    const opsContext = await browser.newContext();
    const opsPage = await opsContext.newPage();
    await opsPage.goto("/login");
    await opsPage.getByLabel("Email atau Nomor HP").fill("platform-t3@jarak.id");
    await opsPage.getByLabel("Kata Sandi").fill("password123");
    await opsPage.getByRole("button", { name: "Masuk" }).click();
    await expect(opsPage).toHaveURL(/\/admin\/buildings$/);

    await opsPage.goto("/admin/stores");
    await expect(
      opsPage.getByRole("heading", { name: "Moderasi Warung" }),
    ).toBeVisible();

    const storesTable = opsPage.getByRole("table");
    const storeRow = storesTable.locator("tr", { hasText: "Kopi Lantai 3" });
    await expect(storeRow).toBeVisible();
    await expect(storeRow.getByText("Tower Alpha T3")).toBeVisible();
    await expect(storeRow.getByText("Nonaktif")).toBeVisible();

    await storeRow.getByRole("button", { name: "Kelola" }).click();
    const dialog = opsPage.getByRole("dialog", { name: "Kelola Warung" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("checkbox", { name: /Tower Alpha T3/ }).uncheck();
    await dialog.getByRole("checkbox", { name: /Tower Beta T3/ }).check();
    await dialog.getByRole("switch", { name: "Status Warung Aktif" }).click();
    await dialog.getByRole("button", { name: "Simpan Perubahan" }).click();
    await expect(dialog).toBeHidden();

    await expect(storeRow.getByText("Tower Beta T3")).toBeVisible();
    await expect(storeRow.getByText("Aktif")).toBeVisible();

    // 4. Seller reloads /seller -> sees Warung Aktif & Tower Beta T3
    await sellerPage.reload();
    await expect(
      sellerPage.getByText("Warung Aktif", { exact: true }),
    ).toBeVisible();
    await expect(
      sellerPage.getByText("Tower Beta T3", { exact: true }),
    ).toBeVisible();

    // 5. Super Admin deactivates Seller -> Seller session revoked & Store Inactive
    const usersRes = await adminApi.get("/api/admin/users?q=seller-t3@jarak.id");
    const usersBody = (await usersRes.json()) as {
      users: Array<{ id: string }>;
    };
    const sellerId = usersBody.users[0].id;
    const deactivateRes = await adminApi.patch(`/api/admin/users/${sellerId}`, {
      data: { isActive: false },
    });
    expect(deactivateRes.ok()).toBe(true);

    await sellerPage.reload();
    await expect(sellerPage).toHaveURL(/\/login$/);

    await opsPage.reload();
    await expect(storeRow.getByText("Nonaktif")).toBeVisible();

    await sellerContext.close();
    await opsContext.close();
    await adminApi.dispose();
  });
});
