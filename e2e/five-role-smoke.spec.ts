import { expect, test, type BrowserContext } from "@playwright/test";

test.describe("5-Role End-to-End Platform Smoke Test", () => {
  test("Super Admin -> Platform Admin -> Seller -> Buyer (Demo Mode) -> Courier complete full Order lifecycle", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const contexts: BrowserContext[] = [];
    async function newManagedContext() {
      const ctx = await browser.newContext();
      contexts.push(ctx);
      return ctx;
    }

    try {
      // 1. Super Admin logs in -> creates Platform Admin
      const superCtx = await newManagedContext();
      const superPage = await superCtx.newPage();
      await superPage.goto("/login");
      await superPage.getByLabel("Email atau Nomor HP").fill("admin@jarak.id");
      await superPage.getByLabel("Password").fill("admin12345");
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
        .getByLabel("Password", { exact: true })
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
      await opsPage.getByLabel("Password").fill("password123");
      await opsPage.getByRole("button", { name: "Masuk" }).click();
      await expect(opsPage).toHaveURL(/\/admin\/buildings$/);

      await opsPage
        .getByRole("button", { name: "Tambah Building" })
        .first()
        .click();
      await opsPage.getByLabel("Nama Building").fill("Tower Smoke T9");
      await expect(opsPage.getByLabel("Slug URL")).toHaveValue("tower-smoke-t9");
      await opsPage
        .getByLabel("Alamat Lengkap")
        .fill("Jl. Smoke Test No. 9, Jakarta");
      await opsPage.getByLabel("Latitude").fill("-6.2244");
      await opsPage.getByLabel("Longitude").fill("106.8095");
      await opsPage.getByRole("button", { name: "Simpan Building" }).click();
      await expect(
        opsPage.getByRole("dialog", { name: "Tambah Building" }),
      ).toBeHidden();
      await expect(
        opsPage.getByRole("table").getByText("Tower Smoke T9"),
      ).toBeVisible();

      // 3. Seller registers -> creates Store -> Platform Admin activates Store
      const sellerCtx = await newManagedContext();
      const sellerPage = await sellerCtx.newPage();
      await sellerPage.goto("/register/seller");
      await sellerPage.getByLabel("Nama Lengkap").fill("Seller Smoke T9");
      await sellerPage.getByLabel("Email").fill("seller-smoke-t9@jarak.id");
      await sellerPage.getByLabel("Password").fill("password123");
      await sellerPage
        .getByRole("button", { name: "Daftar & Lanjut Setup Store" })
        .click();
      await expect(sellerPage).toHaveURL(/\/seller$/);

      await sellerPage
        .getByRole("combobox", { name: "Building Tempat Beroperasi" })
        .click();
      await sellerPage
        .getByRole("option", { name: "Tower Smoke T9" })
        .click();
      await sellerPage.getByLabel("Nama Store").fill("Kopi Smoke T9");
      await sellerPage.getByLabel("Nomor WhatsApp").fill("081900000109");
      await sellerPage.getByLabel("Delivery Fee (Rp)").fill("2000");
      await sellerPage.getByRole("button", { name: "Buat Store" }).click();
      await expect(
        sellerPage.getByText("Menunggu Aktivasi Platform Admin", {
          exact: true,
        }),
      ).toBeVisible();

      await opsPage.goto("/admin/stores");
      const storeRow = opsPage
        .getByRole("table")
        .locator("tr", { hasText: "Kopi Smoke T9" });
      await expect(storeRow).toBeVisible();
      await storeRow.getByRole("button", { name: "Kelola" }).click();
      const manageDialog = opsPage.getByRole("dialog", { name: "Kelola Store" });
      await manageDialog.getByRole("switch", { name: "Status Store Aktif" }).click();
      await manageDialog.getByRole("button", { name: "Simpan Perubahan" }).click();
      await expect(manageDialog).toBeHidden();
      await expect(storeRow.getByText("Aktif")).toBeVisible();

      // Seller adds Product in /seller/catalog and Courier in /seller/couriers
      await sellerPage.reload();
      await expect(
        sellerPage.getByText("Store Aktif", { exact: true }),
      ).toBeVisible();

      await sellerPage.getByRole("link", { name: "Katalog", exact: true }).click();
      await expect(sellerPage).toHaveURL(/\/seller\/catalog$/);
      await sellerPage.getByRole("tab", { name: "Product", exact: true }).click();
      await sellerPage
        .getByRole("button", { name: "Tambah Product" })
        .first()
        .click();
      await sellerPage.getByLabel("Nama Product").fill("Es Kopi Smoke T9");
      await sellerPage.getByLabel("Harga Dasar (Rp)").fill("18000");
      await sellerPage
        .getByRole("dialog")
        .getByRole("button", { name: "Tambah Product" })
        .click();
      await expect(
        sellerPage.getByText("Es Kopi Smoke T9", { exact: true }),
      ).toBeVisible();

      await sellerPage.getByRole("link", { name: "Courier", exact: true }).click();
      await expect(sellerPage).toHaveURL(/\/seller\/couriers$/);
      await sellerPage
        .getByRole("button", { name: "Tambah Courier" })
        .first()
        .click();
      const courierDialog = sellerPage.getByRole("dialog", {
        name: "Tambah Akun Courier",
      });
      await courierDialog.getByLabel("Nama Courier").fill("Courier Smoke T9");
      await courierDialog
        .getByLabel("Email (Opsional)")
        .fill("courier-smoke-t9@jarak.id");
      await courierDialog.getByLabel("Password").fill("password123");
      await courierDialog.getByRole("button", { name: "Simpan Courier" }).click();
      await expect(
        sellerPage.getByText("Courier Smoke T9", { exact: true }),
      ).toBeVisible();

      // 4. Buyer discovers Building via /b/tower-smoke-t9 in Demo Mode & places Order
      const buyerCtx = await newManagedContext();
      await buyerCtx.addInitScript(() => {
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
        .getByRole("button", { name: "Simulasikan Lokasi di Building Ini" })
        .click();
      await expect(
        buyerPage.getByText("Dalam Jangkauan Tower Smoke T9"),
      ).toBeVisible();

      await buyerPage
        .locator('[data-slot="card"]', { hasText: "Kopi Smoke T9" })
        .getByRole("link", { name: "Lihat Katalog" })
        .click();
      await buyerPage
        .locator('[data-slot="card"]', { hasText: "Es Kopi Smoke T9" })
        .getByRole("button", { name: "Lihat Detail" })
        .click();
      await buyerPage.getByRole("button", { name: /Tambah ke Keranjang/ }).click();

      await buyerPage.getByRole("button", { name: "Lihat Keranjang" }).click();
      const checkoutDialog = buyerPage.getByRole("dialog", {
        name: "Keranjang & Checkout Order",
      });
      await checkoutDialog.getByLabel("Nama Lengkap").fill("Buyer Smoke T9");
      await checkoutDialog.getByLabel("Nomor WhatsApp").fill("081900000209");
      await checkoutDialog
        .getByLabel("Delivery Point")
        .fill("Lantai 9, Ruang Demo");
      await checkoutDialog.getByRole("button", { name: /Buat Order/ }).click();

      await expect(buyerPage).toHaveURL(/\/track\/.+\?created=1$/);
      const trackPath = new URL(buyerPage.url()).pathname;
      await expect(
        buyerPage.getByText("Menunggu Konfirmasi").first(),
      ).toBeVisible();
      const waHref = await buyerPage
        .getByRole("link", { name: "Kirim Order via WhatsApp" })
        .getAttribute("href");
      expect(waHref).toContain("https://wa.me/6281900000109?text=");

      // Extract generated order code from tracking page for targeted matching
      const orderHeadingText = await buyerPage
        .getByText(/JRK-[A-Z0-9-]+/)
        .first()
        .innerText();
      const orderCodeMatch = orderHeadingText.match(/JRK-[A-Z0-9-]+/);
      expect(orderCodeMatch).toBeTruthy();
      const orderCode = orderCodeMatch![0];

      // 5. Seller moves Order Pending -> Preparing -> Ready
      await sellerPage.goto("/seller/orders");
      const sellerOrderCard = sellerPage.locator('[data-slot="card"]', {
        hasText: orderCode,
      });
      await expect(sellerOrderCard).toBeVisible();
      await sellerOrderCard
        .getByRole("button", { name: "Terima & Siapkan" })
        .click();
      await expect(
        sellerOrderCard.getByText("Sedang Disiapkan", { exact: true }),
      ).toBeVisible();
      await sellerOrderCard
        .getByRole("button", { name: "Tandai Siap Diantar" })
        .click();
      await expect(
        sellerOrderCard.getByText("Siap Diantar", { exact: true }),
      ).toBeVisible();

      // 6. Courier claims Order -> completes delivery with COD Paid -> Buyer sees Completed + Paid
      const courierCtx = await newManagedContext();
      const courierPage = await courierCtx.newPage();
      await courierPage.goto("/login");
      await courierPage
        .getByLabel("Email atau Nomor HP")
        .fill("courier-smoke-t9@jarak.id");
      await courierPage.getByLabel("Password").fill("password123");
      await courierPage.getByRole("button", { name: "Masuk" }).click();
      await expect(courierPage).toHaveURL(/\/courier$/);

      const courierCard = courierPage.locator('[data-slot="card"]', {
        hasText: orderCode,
      });
      await expect(courierCard).toBeVisible();
      await courierCard.getByRole("button", { name: "Ambil Order" }).click();
      await expect(
        courierPage.getByRole("heading", { name: "Tugas Aktif Anda (1)" }),
      ).toBeVisible();

      await courierCard.getByRole("button", { name: "Selesaikan Antar" }).click();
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

      await buyerPage.goto(trackPath);
      await expect(buyerPage.getByText("Paid", { exact: true })).toBeVisible();
      await expect(
        buyerPage.locator('[data-slot="badge"]', { hasText: "Selesai" }),
      ).toBeVisible();
    } finally {
      await Promise.all(contexts.map((ctx) => ctx.close()));
    }
  });
});
