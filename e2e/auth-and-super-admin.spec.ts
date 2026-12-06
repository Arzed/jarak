import { expect, test } from "@playwright/test";

test.describe("Auth & Super Admin User Management E2E", () => {
  test("invalid login, Super Admin creates Platform Admin, RBAC 403, and instant session revocation", async ({
    browser,
  }) => {
    const superContext = await browser.newContext();
    const superPage = await superContext.newPage();

    // 1. Invalid login shows error alert
    await superPage.goto("/login");
    await superPage.getByLabel("Email atau Nomor HP").fill("admin@jarak.id");
    await superPage.getByLabel("Kata Sandi").fill("salah-banget");
    await superPage.getByRole("button", { name: "Masuk" }).click();
    await expect(
      superPage.getByText("Email/nomor HP atau kata sandi salah"),
    ).toBeVisible();

    // 2. Super Admin logs in with seeded credentials -> lands on /admin/users
    await superPage.getByLabel("Kata Sandi").fill("admin12345");
    await superPage.getByRole("button", { name: "Masuk" }).click();
    await expect(superPage).toHaveURL(/\/admin\/users$/);
    await expect(
      superPage.getByRole("heading", { name: "Manajemen Pengguna" }),
    ).toBeVisible();

    // 3. Super Admin creates a Platform Admin via Dialog form
    await superPage
      .getByRole("button", { name: "Tambah Pengguna" })
      .first()
      .click();
    await expect(
      superPage.getByRole("dialog", { name: "Tambah Pengguna" }),
    ).toBeVisible();
    await superPage.getByLabel("Nama Lengkap").fill("Siti Platform");
    await superPage.getByLabel("Email").fill("siti.ops@jarak.id");
    await superPage.getByLabel("Nomor HP").fill("081299998888");
    await superPage
      .getByLabel("Kata Sandi", { exact: true })
      .fill("platform123");
    await superPage.getByRole("button", { name: "Simpan Pengguna" }).click();

    await expect(
      superPage.getByRole("dialog", { name: "Tambah Pengguna" }),
    ).toBeHidden();
    const usersTable = superPage.getByRole("table");
    await expect(usersTable.getByText("Siti Platform")).toBeVisible();

    // 4. Second browser context logs in as Platform Admin -> lands on /admin/buildings
    const opsContext = await browser.newContext();
    const opsPage = await opsContext.newPage();
    await opsPage.goto("/login");
    await opsPage.getByLabel("Email atau Nomor HP").fill("siti.ops@jarak.id");
    await opsPage.getByLabel("Kata Sandi").fill("platform123");
    await opsPage.getByRole("button", { name: "Masuk" }).click();
    await expect(opsPage).toHaveURL(/\/admin\/buildings$/);
    await expect(
      opsPage.getByRole("heading", { name: "Manajemen Gedung" }),
    ).toBeVisible();

    // Platform Admin visiting /admin/users sees Akses Ditolak (403)
    await opsPage.goto("/admin/users");
    await expect(opsPage.getByText("Akses Ditolak")).toBeVisible();

    // Return to /admin/buildings while session is still active
    await opsPage.goto("/admin/buildings");
    await expect(opsPage).toHaveURL(/\/admin\/buildings$/);

    // 5. Super Admin deactivates Siti Platform -> active session immediately revoked
    const sitiSwitch = usersTable.getByRole("switch", {
      name: "Status aktif Siti Platform",
    });
    await sitiSwitch.click();
    await expect(
      superPage.getByText("Siti Platform dinonaktifkan dan sesinya dicabut"),
    ).toBeVisible();

    // Active Platform Admin browser context immediately redirects to /login on reload
    await opsPage.reload();
    await expect(opsPage).toHaveURL(/\/login$/);

    // Subsequent login attempt is blocked
    await opsPage.getByLabel("Email atau Nomor HP").fill("siti.ops@jarak.id");
    await opsPage.getByLabel("Kata Sandi").fill("platform123");
    await opsPage.getByRole("button", { name: "Masuk" }).click();
    await expect(opsPage.getByText("Akun dinonaktifkan")).toBeVisible();

    // 6. Super Admin logs out via UI button -> redirected to /login
    await superPage.getByRole("button", { name: "Keluar" }).click();
    await expect(superPage).toHaveURL(/\/login$/);

    await superContext.close();
    await opsContext.close();
  });
});
