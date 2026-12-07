import fs from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.describe("Building Management & QR Code E2E", () => {
  test("RBAC 403 for Seller, Platform Admin CRUD Building, QR preview, and PNG/SVG download", async ({
    browser,
    request,
  }) => {
    // Seed actors via Super Admin API
    const superLogin = await request.post("/api/auth/login", {
      data: { identifier: "admin@jarak.id", password: "admin12345" },
    });
    expect(superLogin.ok()).toBe(true);

    const createPlatform = await request.post("/api/admin/users", {
      data: {
        name: "Platform T2",
        email: "platform-t2@jarak.id",
        password: "password123",
        role: "PLATFORM_ADMIN",
      },
    });
    expect(createPlatform.status()).toBe(201);

    const createSeller = await request.post("/api/admin/users", {
      data: {
        name: "Seller T2",
        email: "seller-t2@jarak.id",
        password: "password123",
        role: "SELLER",
      },
    });
    expect(createSeller.status()).toBe(201);

    // 1. Seller visiting /admin/buildings sees Akses Ditolak (403)
    const sellerContext = await browser.newContext();
    const sellerPage = await sellerContext.newPage();
    await sellerPage.goto("/login");
    await sellerPage.getByLabel("Email atau Nomor HP").fill("seller-t2@jarak.id");
    await sellerPage.getByLabel("Kata Sandi").fill("password123");
    await sellerPage.getByRole("button", { name: "Masuk" }).click();
    await expect(sellerPage).toHaveURL(/\/seller$/);

    await sellerPage.goto("/admin/buildings");
    await expect(sellerPage.getByText("Akses Ditolak")).toBeVisible();
    await sellerContext.close();

    // 2. Platform Admin logs in -> lands on /admin/buildings
    const opsContext = await browser.newContext({ acceptDownloads: true });
    const opsPage = await opsContext.newPage();
    await opsPage.goto("/login");
    await opsPage.getByLabel("Email atau Nomor HP").fill("platform-t2@jarak.id");
    await opsPage.getByLabel("Kata Sandi").fill("password123");
    await opsPage.getByRole("button", { name: "Masuk" }).click();
    await expect(opsPage).toHaveURL(/\/admin\/buildings$/);
    await expect(
      opsPage.getByRole("heading", { name: "Manajemen Gedung" }),
    ).toBeVisible();

    // 3. Create Building "Menara Sudirman" with default radius 200 m
    await opsPage.getByRole("button", { name: "Tambah Gedung" }).first().click();
    await expect(
      opsPage.getByRole("dialog", { name: "Tambah Gedung" }),
    ).toBeVisible();
    await opsPage.getByLabel("Nama Gedung").fill("Menara Sudirman");
    await expect(opsPage.getByLabel("Tautan URL")).toHaveValue("menara-sudirman");
    await opsPage
      .getByLabel("Alamat Lengkap")
      .fill("Jl. Jend. Sudirman Kav. 52, Jakarta");
    await opsPage.getByLabel("Garis Lintang").fill("-6.2245");
    await opsPage.getByLabel("Garis Bujur").fill("106.8098");
    await expect(opsPage.getByLabel("Radius GPS (meter)")).toHaveValue("200");
    await opsPage.getByRole("button", { name: "Simpan Gedung" }).click();

    await expect(
      opsPage.getByRole("dialog", { name: "Tambah Gedung" }),
    ).toBeHidden();

    const table = opsPage.getByRole("table");
    const row = table.locator("tr", { hasText: "Menara Sudirman" });
    await expect(row).toBeVisible();
    await expect(row.getByText("/b/menara-sudirman")).toBeVisible();
    await expect(row.getByText("200 m")).toBeVisible();
    await expect(row.getByText("Aktif", { exact: true })).toBeVisible();

    // 4. Edit radius to 250 m & toggle status
    await row.getByRole("button", { name: "Ubah" }).click();
    await expect(
      opsPage.getByRole("dialog", { name: "Ubah Gedung" }),
    ).toBeVisible();
    await opsPage.getByLabel("Radius GPS (meter)").fill("250");
    await opsPage.getByRole("button", { name: "Simpan Perubahan" }).click();
    await expect(row.getByText("250 m")).toBeVisible();

    const statusSwitch = row.getByRole("switch", {
      name: "Status aktif Menara Sudirman",
    });
    await statusSwitch.click();
    await expect(row.getByText("Nonaktif", { exact: true })).toBeVisible();
    await statusSwitch.click();
    await expect(row.getByText("Aktif", { exact: true })).toBeVisible();

    // 5. Open QR Code dialog, verify rendering & PNG/SVG downloads
    await row.getByRole("button", { name: "Kode QR" }).click();
    const qrDialog = opsPage.getByRole("dialog", { name: "Kode QR Gedung" });
    await expect(qrDialog).toBeVisible();
    const qrImg = qrDialog.getByRole("img", {
      name: "Kode QR Menara Sudirman",
    });
    await expect(qrImg).toBeVisible();
    await expect
      .poll(() =>
        qrImg.evaluate(
          (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
        ),
      )
      .toBe(true);

    const [pngDownload] = await Promise.all([
      opsPage.waitForEvent("download"),
      qrDialog.getByRole("link", { name: "Unduh PNG" }).click(),
    ]);
    expect(pngDownload.suggestedFilename()).toBe("menucepat-qr-menara-sudirman.png");
    const pngPath = await pngDownload.path();
    expect(pngPath).toBeTruthy();
    const pngBytes = await fs.readFile(pngPath!);
    expect(Array.from(pngBytes.subarray(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);

    const [svgDownload] = await Promise.all([
      opsPage.waitForEvent("download"),
      qrDialog.getByRole("link", { name: "Unduh SVG" }).click(),
    ]);
    expect(svgDownload.suggestedFilename()).toBe("menucepat-qr-menara-sudirman.svg");
    const svgPath = await svgDownload.path();
    expect(svgPath).toBeTruthy();
    const svgContent = await fs.readFile(svgPath!, "utf8");
    expect(svgContent).toContain("<svg");

    await opsContext.close();
  });
});
