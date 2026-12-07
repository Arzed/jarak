import { expect, test, type BrowserContext } from "@playwright/test";

test.describe("4-Role End-to-End Platform Smoke Test", () => {
  test("Super Admin -> Platform Admin -> Seller -> Buyer (Demo Mode) -> Seller complete full Order lifecycle", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const contexts: BrowserContext[] = [];
    async function newManagedContext(
      options?: Parameters<typeof browser.newContext>[0],
    ) {
      const ctx = await browser.newContext(options);
      contexts.push(ctx);
      return ctx;
    }

    try {
      // 1. Super Admin logs in -> creates Platform Admin
      const superCtx = await newManagedContext();
      const superPage = await superCtx.newPage();
      await superPage.goto("/login");
      await superPage.getByLabel("Email atau Nomor HP").fill("admin@jarak.id");
      await superPage.getByLabel("Kata Sandi").fill("admin12345");
      await superPage.getByRole("button", { name: "Masuk" }).click();
      await expect(superPage).toHaveURL(/\/admin\/users$/);

      await superPage
        .getByRole("button", { name: "Tambah Pengguna" })
        .first()
        .click();
      await superPage.getByLabel("Nama Lengkap").fill("Ops Smoke T9");
      await superPage.getByLabel("Email").fill("ops-smoke-t9@jarak.id");
      await superPage.getByLabel("Nomor HP").fill("081900000009");
      await superPage
        .getByLabel("Kata Sandi", { exact: true })
        .fill("password123");
      await superPage.getByRole("button", { name: "Simpan Pengguna" }).click();
      await expect(
        superPage.getByRole("dialog", { name: "Tambah Pengguna" }),
      ).toBeHidden();
      await expect(
        superPage.getByRole("table").getByText("Ops Smoke T9"),
      ).toBeVisible();

      // 2. Platform Admin logs in -> creates Building "Tower Smoke T9"
      const opsCtx = await newManagedContext();
      const opsPage = await opsCtx.newPage();
      await opsPage.goto("/login");
      await opsPage
        .getByLabel("Email atau Nomor HP")
        .fill("ops-smoke-t9@jarak.id");
      await opsPage.getByLabel("Kata Sandi").fill("password123");
      await opsPage.getByRole("button", { name: "Masuk" }).click();
      await expect(opsPage).toHaveURL(/\/admin\/buildings$/);

      await opsPage
        .getByRole("button", { name: "Tambah Gedung" })
        .first()
        .click();
      await opsPage.getByLabel("Nama Gedung").fill("Tower Smoke T9");
      await expect(opsPage.getByLabel("Tautan URL")).toHaveValue("tower-smoke-t9");
      await opsPage
        .getByLabel("Alamat Lengkap")
        .fill("Jl. Smoke Test No. 9, Jakarta");
      await opsPage.getByLabel("Garis Lintang").fill("-6.2244");
      await opsPage.getByLabel("Garis Bujur").fill("106.8095");
      await opsPage.getByRole("button", { name: "Simpan Gedung" }).click();
      await expect(
        opsPage.getByRole("dialog", { name: "Tambah Gedung" }),
      ).toBeHidden();
      await expect(
        opsPage.getByRole("table").getByText("Tower Smoke T9"),
      ).toBeVisible();

      // 3. Seller registers (GPS near Tower Smoke T9) -> creates Store -> Platform Admin activates Store
      const sellerCtx = await newManagedContext({
        permissions: ["geolocation"],
        geolocation: { latitude: -6.2244, longitude: 106.8095 },
      });
      const sellerPage = await sellerCtx.newPage();
      await sellerPage.goto("/register/seller");
      await sellerPage.getByLabel("Nama Lengkap").fill("Seller Smoke T9");
      await sellerPage.getByLabel("Email").fill("seller-smoke-t9@jarak.id");
      await sellerPage.getByLabel("Kata Sandi").fill("password123");
      await sellerPage
        .getByRole("button", { name: "Daftar & Lanjut Atur Warung" })
        .click();
      await expect(sellerPage).toHaveURL(/\/seller$/);

      const smokeBuildingCheckbox = sellerPage.getByRole("checkbox", {
        name: /Tower Smoke T9/,
      });
      await expect(smokeBuildingCheckbox).toBeVisible();
      await expect(
        sellerPage.getByRole("button", { name: /Simulasi/ }),
      ).toHaveCount(0);
      await smokeBuildingCheckbox.check();
      await sellerPage.getByLabel("Nama Warung").fill("Kopi Smoke T9");
      await sellerPage.getByLabel("Nomor WhatsApp").fill("081900000109");
      await sellerPage.getByLabel("Ongkir (Rp)").fill("2000");
      await sellerPage.getByRole("button", { name: "Buat Warung" }).click();
      await expect(
        sellerPage.getByText("Menunggu Aktivasi Admin Platform", {
          exact: true,
        }),
      ).toBeVisible();

      await opsPage.goto("/admin/stores");
      const storeRow = opsPage
        .getByRole("table")
        .locator("tr", { hasText: "Kopi Smoke T9" });
      await expect(storeRow).toBeVisible();
      await storeRow.getByRole("button", { name: "Kelola" }).click();
      const manageDialog = opsPage.getByRole("dialog", { name: "Kelola Warung" });
      await manageDialog.getByRole("switch", { name: "Status Warung Aktif" }).click();
      await manageDialog.getByRole("button", { name: "Simpan Perubahan" }).click();
      await expect(manageDialog).toBeHidden();
      await expect(storeRow.getByText("Aktif")).toBeVisible();

      // Seller adds Product in /seller/catalog
      await sellerPage.reload();
      await expect(
        sellerPage.getByText("Warung Aktif", { exact: true }),
      ).toBeVisible();

      await sellerPage.getByRole("link", { name: "Katalog", exact: true }).click();
      await expect(sellerPage).toHaveURL(/\/seller\/catalog$/);
      await sellerPage.getByRole("tab", { name: "Menu", exact: true }).click();
      await sellerPage
        .getByRole("button", { name: "Tambah Menu" })
        .first()
        .click();
      await sellerPage.getByLabel("Nama Menu").fill("Es Kopi Smoke T9");
      await sellerPage.getByLabel("Harga (Rp)").fill("18000");
      await sellerPage
        .getByRole("dialog")
        .getByRole("button", { name: "Tambah Menu" })
        .click();
      await expect(
        sellerPage.getByText("Es Kopi Smoke T9", { exact: true }),
      ).toBeVisible();

      // 4. Buyer discovers Building via /b/tower-smoke-t9 in Demo Mode & places 1-click WA Order
      const buyerCtx = await newManagedContext();
      await buyerCtx.addInitScript(() => {
        window.open = () => ({}) as Window;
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
      const buyerPage = await buyerCtx.newPage();
      await buyerPage.goto("/b/tower-smoke-t9");
      await expect(
        buyerPage.getByText("Lokasi Tidak Aktif (Mode Baca)"),
      ).toBeVisible();
      await buyerPage
        .getByRole("button", { name: "Simulasikan Lokasi di Gedung Ini" })
        .click();
      await expect(
        buyerPage.getByText("Lokasi Tidak Aktif (Mode Baca)"),
      ).toHaveCount(0);

      await buyerPage
        .locator('[data-slot="card"]', { hasText: "Kopi Smoke T9" })
        .getByRole("link", { name: "Lihat Menu" })
        .click();
      await buyerPage
        .locator('[data-slot="card"]', { hasText: "Es Kopi Smoke T9" })
        .getByRole("button", { name: "Tambah" })
        .click();

      await buyerPage.locator('[data-testid="cart-bar"]').getByRole("button").click();
      const checkoutDialog = buyerPage.getByRole("dialog", {
        name: "Keranjang & Pesan via WhatsApp",
      });
      await checkoutDialog.getByLabel("Nama Lengkap").fill("Buyer Smoke T9");
      await checkoutDialog
        .getByLabel("Titik Antar")
        .fill("Lantai 9, Ruang Demo");
      const bgOrderPromise = buyerPage.waitForResponse(
        (res) =>
          res.url().includes("/api/public/orders") &&
          res.request().method() === "POST",
      );
      await checkoutDialog
        .getByRole("button", { name: /Pesan via WhatsApp/ })
        .click();

      const confirmDialog = buyerPage.getByRole("dialog", {
        name: "Pesanan Tercatat",
      });
      await expect(confirmDialog).toBeVisible();
      const waHref = await confirmDialog
        .getByRole("link", { name: "Buka WhatsApp" })
        .getAttribute("href");
      expect(waHref).toContain("https://wa.me/6281900000109?text=");

      const dialogText = await confirmDialog.innerText();
      const orderCodeMatch = dialogText.match(/JRK-[A-Z0-9-]+/);
      expect(orderCodeMatch).toBeTruthy();
      const orderCode = orderCodeMatch![0];

      const bgOrderRes = await bgOrderPromise;
      expect(bgOrderRes.status()).toBe(201);

      // 5. Seller sees read-only Buyer Order on /seller/orders without status or cancel action
      await sellerPage.goto("/seller/orders");
      const sellerOrderCard = sellerPage.locator('[data-slot="card"]', {
        hasText: orderCode,
      });
      await expect(sellerOrderCard).toBeVisible();
      await expect(sellerOrderCard.getByRole("switch")).toHaveCount(0);
      await expect(
        sellerOrderCard.getByRole("button", { name: "Batalkan" }),
      ).toHaveCount(0);
      await expect(
        sellerOrderCard.getByRole("button", { name: "Selesaikan Pesanan" }),
      ).toHaveCount(0);

      await sellerOrderCard.getByRole("button", { name: "Detail" }).click();
      const detailDialog = sellerPage.getByRole("dialog", {
        name: `Pesanan ${orderCode}`,
      });
      await expect(detailDialog.getByText(/Buyer Smoke T9/)).toBeVisible();
      await expect(detailDialog.getByText("Es Kopi Smoke T9 × 1")).toBeVisible();
      await detailDialog.getByRole("button", { name: "Tutup" }).first().click();
    } finally {
      await Promise.all(contexts.map((ctx) => ctx.close()));
    }
  });
});
