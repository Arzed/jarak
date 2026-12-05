import { expect, test } from "@playwright/test";

// Minimal valid 1x1 transparent PNG
const PNG_1X1_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test.describe("Seller Store Catalog Management E2E", () => {
  test("Seller manages Product Category, Product, and Product Variant with persistence and cross-Store isolation", async ({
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

    const buildingRes = await adminApi.post("/api/admin/buildings", {
      data: {
        name: "Tower T4",
        slug: "tower-t4",
        address: "Jl. Katalog No. 4",
        latitude: -6.21,
        longitude: 106.83,
      },
    });
    expect(buildingRes.status()).toBe(201);
    const buildingId = ((await buildingRes.json()) as { building: { id: string } })
      .building.id;

    // Seed Seller A + Store A
    const sellerAApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    const regA = await sellerAApi.post("/api/auth/register-seller", {
      data: {
        name: "Seller T4 A",
        email: "seller-t4-a@jarak.id",
        password: "password123",
      },
    });
    expect(regA.status()).toBe(201);
    const storeARes = await sellerAApi.post("/api/seller/store", {
      data: {
        buildingId,
        name: "Kopi T4 A",
        whatsappNumber: "081288881111",
        deliveryFee: 2000,
      },
    });
    expect(storeARes.status()).toBe(201);

    // Seed Seller B + Store B
    const sellerBApi = await playwright.request.newContext({
      baseURL: "http://localhost:3100",
    });
    const regB = await sellerBApi.post("/api/auth/register-seller", {
      data: {
        name: "Seller T4 B",
        email: "seller-t4-b@jarak.id",
        password: "password123",
      },
    });
    expect(regB.status()).toBe(201);
    const storeBRes = await sellerBApi.post("/api/seller/store", {
      data: {
        buildingId,
        name: "Warung T4 B",
        whatsappNumber: "081288882222",
        deliveryFee: 3000,
      },
    });
    expect(storeBRes.status()).toBe(201);

    // 1. Seller A logs in and navigates to /seller/catalog via Katalog link
    const sellerAContext = await browser.newContext();
    const pageA = await sellerAContext.newPage();
    await pageA.goto("/login");
    await pageA.getByLabel("Email atau Nomor HP").fill("seller-t4-a@jarak.id");
    await pageA.getByLabel("Password").fill("password123");
    await pageA.getByRole("button", { name: "Masuk" }).click();
    await expect(pageA).toHaveURL(/\/seller$/);

    await pageA.getByRole("link", { name: "Katalog", exact: true }).click();
    await expect(pageA).toHaveURL(/\/seller\/catalog$/);
    await expect(
      pageA.getByRole("heading", { name: "Katalog Kopi T4 A" }),
    ).toBeVisible();

    // 2. Create 2 Product Categories and reorder
    await pageA.getByRole("tab", { name: "Product Category" }).click();
    await pageA
      .getByRole("button", { name: "Tambah Product Category" })
      .click();
    await pageA.getByLabel("Nama Product Category").fill("Minuman");
    await pageA.getByRole("button", { name: "Tambah Kategori" }).click();
    await expect(pageA.getByText("Minuman", { exact: true })).toBeVisible();

    await pageA
      .getByRole("button", { name: "Tambah Product Category" })
      .click();
    await pageA.getByLabel("Nama Product Category").fill("Makanan");
    await pageA.getByRole("button", { name: "Tambah Kategori" }).click();
    await expect(pageA.getByText("Makanan", { exact: true })).toBeVisible();

    await pageA.getByRole("button", { name: "Naikkan Makanan" }).click();
    await expect(
      pageA.getByText("Urutan Product Category diperbarui"),
    ).toBeVisible();

    // Reload and verify category order persisted (Makanan before Minuman)
    await pageA.reload();
    await pageA.getByRole("tab", { name: "Product Category" }).click();
    const categoryOrderText = await pageA.getByRole("tabpanel").innerText();
    expect(categoryOrderText.indexOf("Makanan")).toBeLessThan(
      categoryOrderText.indexOf("Minuman"),
    );

    // 3. Switch to Product tab and create Product with uploaded PNG
    await pageA.getByRole("tab", { name: "Product", exact: true }).click();
    await pageA
      .getByRole("button", { name: "Tambah Product" })
      .first()
      .click();

    await pageA.getByLabel("Nama Product").fill("Es Kopi Susu");
    await pageA.getByRole("combobox", { name: "Product Category" }).click();
    await pageA.getByRole("option", { name: "Minuman" }).click();
    await pageA.getByLabel("Harga Dasar (Rp)").fill("18000");
    await pageA
      .getByLabel("Deskripsi (Opsional)")
      .fill("Espresso dengan susu segar dan gula aren.");

    await pageA.locator("#product-photo-file").setInputFiles({
      name: "es-kopi.png",
      mimeType: "image/png",
      buffer: PNG_1X1_BUFFER,
    });
    await expect(
      pageA.getByText("Foto Product berhasil diunggah"),
    ).toBeVisible();

    await pageA
      .getByRole("dialog")
      .getByRole("button", { name: "Tambah Product" })
      .click();

    await expect(pageA.getByText("Es Kopi Susu", { exact: true })).toBeVisible();
    await expect(pageA.getByText(/Rp\s*18\.000/).first()).toBeVisible();

    const productImg = pageA.locator('img[alt="Es Kopi Susu"]');
    await expect(productImg).toBeVisible();
    await expect
      .poll(async () => {
        return productImg.evaluate(
          (el) =>
            el instanceof HTMLImageElement &&
            el.complete &&
            el.naturalWidth > 0,
        );
      })
      .toBe(true);

    // 4. Manage Product Variants: verify 0-variant notice, add Regular & Large, toggle Large Unavailable
    await pageA.getByRole("button", { name: "Varian (0)" }).click();
    await expect(
      pageA.getByText("Belum Ada Product Variant"),
    ).toBeVisible();

    await pageA.getByLabel("Nama Varian").fill("Regular");
    await pageA.getByLabel("Harga Varian (Rp)").fill("18000");
    await pageA.getByRole("button", { name: "Tambah Varian" }).click();
    await expect(
      pageA.getByRole("dialog").getByText("Regular", { exact: true }),
    ).toBeVisible();

    await pageA.getByLabel("Nama Varian").fill("Large");
    await pageA.getByLabel("Harga Varian (Rp)").fill("24000");
    await pageA.getByRole("button", { name: "Tambah Varian" }).click();
    await expect(
      pageA.getByRole("dialog").getByText("Large", { exact: true }),
    ).toBeVisible();

    const largeSwitch = pageA.getByRole("switch", {
      name: "Ketersediaan varian Large",
    });
    await largeSwitch.click();
    await expect(largeSwitch).not.toBeChecked();
    await pageA.getByRole("button", { name: "Tutup" }).click();

    // Reload and verify variants & toggle state persisted
    await pageA.reload();
    await expect(pageA.getByRole("button", { name: "Varian (2)" })).toBeVisible();
    await pageA.getByRole("button", { name: "Varian (2)" }).click();
    await expect(
      pageA.getByRole("switch", { name: "Ketersediaan varian Large" }),
    ).not.toBeChecked();

    // Delete Large variant
    await pageA.getByRole("button", { name: "Hapus varian Large" }).click();
    await expect(
      pageA.getByRole("switch", { name: "Ketersediaan varian Large" }),
    ).toHaveCount(0);
    await pageA.getByRole("button", { name: "Tutup" }).click();
    await expect(pageA.getByRole("button", { name: "Varian (1)" })).toBeVisible();

    // 5. Toggle Product availability to Unavailable
    const productSwitch = pageA.getByRole("switch", {
      name: "Ketersediaan Es Kopi Susu",
    });
    await productSwitch.click();
    await expect(productSwitch).not.toBeChecked();
    await expect(pageA.getByText("Unavailable", { exact: true })).toBeVisible();

    // 6. Delete category Minuman -> product remains visible as Tanpa Kategori
    await pageA.getByRole("tab", { name: "Product Category" }).click();
    await pageA.getByRole("button", { name: "Hapus Minuman" }).click();
    await pageA
      .getByRole("alertdialog")
      .getByRole("button", { name: "Hapus" })
      .click();
    await expect(
      pageA.getByText("Product Category Minuman dihapus"),
    ).toBeVisible();

    await pageA.getByRole("tab", { name: "Product", exact: true }).click();
    await expect(pageA.getByText("Es Kopi Susu", { exact: true })).toBeVisible();
    await expect(
      pageA.getByText("Tanpa Kategori", { exact: true }),
    ).toBeVisible();

    // Grab Seller A's remaining product & category IDs via API for cross-Store isolation check
    const catsA = (await (
      await sellerAApi.get("/api/seller/categories")
    ).json()) as { categories: Array<{ id: string }> };
    const prodsA = (await (
      await sellerAApi.get("/api/seller/products")
    ).json()) as { products: Array<{ id: string }> };

    // 7. Seller B sees empty own catalog and cannot touch Seller A's resources
    const sellerBContext = await browser.newContext();
    const pageB = await sellerBContext.newPage();
    await pageB.goto("/login");
    await pageB.getByLabel("Email atau Nomor HP").fill("seller-t4-b@jarak.id");
    await pageB.getByLabel("Password").fill("password123");
    await pageB.getByRole("button", { name: "Masuk" }).click();
    await expect(pageB).toHaveURL(/\/seller$/);

    await pageB.goto("/seller/catalog");
    await expect(
      pageB.getByRole("heading", { name: "Katalog Warung T4 B" }),
    ).toBeVisible();
    await expect(pageB.getByText("Belum Ada Product")).toBeVisible();
    await expect(pageB.getByText("Es Kopi Susu")).toHaveCount(0);

    const crossPatchCat = await sellerBApi.patch(
      `/api/seller/categories/${catsA.categories[0].id}`,
      { data: { name: "Hijacked" } },
    );
    expect(crossPatchCat.status()).toBe(404);

    const crossDelProd = await sellerBApi.delete(
      `/api/seller/products/${prodsA.products[0].id}`,
    );
    expect(crossDelProd.status()).toBe(404);

    await sellerAContext.close();
    await sellerBContext.close();
    await sellerAApi.dispose();
    await sellerBApi.dispose();
    await adminApi.dispose();
  });
});
