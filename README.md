# jarak.id — Platform Pengantaran Hiper-Lokal Dalam Building

Platform pengantaran hiper-lokal untuk penghuni, kantor, dan apartemen berbasis QR Code, geofence GPS, serta koordinasi antar 5 peran: **Buyer** (tanpa login), **Seller**, **Courier** (internal milik Store), **Platform Admin**, dan **Super Admin**.

## Arsitektur & Stack

- **Framework**: Next.js 16 (App Router, React 19, TypeScript)
- **Database & ORM**: Neon PostgreSQL + Drizzle ORM (`pglite://` untuk pengembangan dan pengujian lokal)
- **Penyimpanan Media**: Vercel Blob (`@vercel/blob`) dengan fallback inline data URL saat pengembangan lokal
- **UI**: Tailwind CSS v4 + shadcn/ui + Lucide Icons + `react-hook-form` + Zod
- **Pengujian**: Vitest (integration & domain) + Playwright (E2E)

## Konfigurasi Environment (`.env.example`)

Salin `.env.example` menjadi `.env` dan isi nilai yang diperlukan:

| Variabel | Wajib | Keterangan |
| :--- | :--- | :--- |
| `DATABASE_URL` | Ya | Connection string Neon PostgreSQL (`postgresql://...?sslmode=require`) atau `pglite://.local/dev` untuk lokal. |
| `NEXT_PUBLIC_APP_URL` | Ya | Origin publik aplikasi (contoh `http://localhost:3000` atau `https://jarak.id`) untuk link QR Code `Building`. |
| `BLOB_READ_WRITE_TOKEN` | Opsional | Token Vercel Blob untuk unggahan foto `Store` dan `Product`. Jika kosong saat lokal, unggahan fallback ke inline data URL. |
| `NEXT_PUBLIC_DEMO_MODE` | Opsional | Set `"true"` hanya untuk lingkungan demo remote agar tombol simulasi lokasi `Buyer` di dalam radius `Building` tersedia. Biarkan `"false"` di produksi. |
| `SEED_SUPER_ADMIN_NAME` | Opsional | Nama akun `Super Admin` awal (default: `Super Admin Jarak`). |
| `SEED_SUPER_ADMIN_EMAIL` | Opsional | Email akun `Super Admin` awal (default: `admin@jarak.id`). |
| `SEED_SUPER_ADMIN_PHONE` | Opsional | Nomor HP akun `Super Admin` awal (default: `628110000001`). |
| `SEED_SUPER_ADMIN_PASSWORD` | Opsional | Password akun `Super Admin` awal (default: `admin12345`). |

## Pengembangan Lokal

```bash
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm db:seed:super-admin
pnpm db:seed:demo
pnpm dev
```

Skrip `pnpm db:seed:demo` bersifat **idempoten** (aman dijalankan berulang kali tanpa menduplikasi data). Untuk membuat hanya akun `Super Admin` awal di lingkungan baru, gunakan `pnpm db:seed:super-admin`.

## Akun & URL Demo (`pnpm db:seed:demo`)

Data demo mencakup 3 `Building` (`menara-sudirman`, `apartemen-kuningan`, `wisma-satrio`), 4 `Store` di semua status (`Active`+`Open`, `Active`+`Closed`, dan `Inactive` menunggu moderasi), `Product Category`, `Product`, `Product Variant`, `Courier` internal, serta 5 `Order` di status `Pending`, `Preparing`, `Ready`, `Delivering`, dan `Completed`.

| Peran | Email / Identifikasi | Password | Rute Utama |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@jarak.id` | `admin12345` | `/admin/users` |
| **Platform Admin** | `ops@jarak.id` | `demo12345` | `/admin/buildings`, `/admin/stores` |
| **Seller (Active + Open)** | `seller.kopi@jarak.id` | `demo12345` | `/seller`, `/seller/catalog`, `/seller/orders`, `/seller/couriers` |
| **Seller (Active + Open)** | `seller.dapur@jarak.id` | `demo12345` | `/seller` |
| **Seller (Active + Closed)** | `seller.roti@jarak.id` | `demo12345` | `/seller` |
| **Seller (Inactive)** | `seller.matcha@jarak.id` | `demo12345` | `/seller` |
| **Courier (Kopi Lantai 3)** | `courier.kopi1@jarak.id` | `demo12345` | `/courier` |
| **Courier (Dapur Nusantara)** | `courier.dapur1@jarak.id` | `demo12345` | `/courier` |
| **Buyer (Tanpa Login)** | — | — | `/`, `/b/menara-sudirman`, `/b/apartemen-kuningan` |

Contoh halaman pelacakan `Order` publik hasil seed:

- `/track/demo-track-0001` (`Pending`, `Unpaid`)
- `/track/demo-track-0002` (`Preparing`, `Unpaid`)
- `/track/demo-track-0003` (`Ready`, `Paid`)
- `/track/demo-track-0004` (`Delivering`, `Unpaid`, diantar oleh `Andi Pengantar`)
- `/track/demo-track-0005` (`Completed`, `Paid`, `isSelfDelivered`)

## Checklist Deployment (Vercel + Neon + Vercel Blob)

1. **Buat database Neon PostgreSQL** dan salin connection string pooled ke `DATABASE_URL`.
2. **Aktifkan Vercel Blob Store** pada project Vercel sehingga `BLOB_READ_WRITE_TOKEN` terhubung otomatis.
3. **Set Environment Variables** di Vercel:
   - `DATABASE_URL`
   - `NEXT_PUBLIC_APP_URL` (URL domain Vercel Anda, tanpa trailing slash)
   - `BLOB_READ_WRITE_TOKEN`
   - `NEXT_PUBLIC_DEMO_MODE` (`"false"` untuk produksi, atau `"true"` khusus preview/demo agar simulasi lokasi aktif)
   - `SEED_SUPER_ADMIN_*` (ganti kredensial default sebelum seeding produksi)
4. **Jalankan migrasi & seed** terhadap `DATABASE_URL` target sebelum trafik masuk:
   ```bash
   pnpm db:migrate
   pnpm db:seed:super-admin
   # Opsional khusus lingkungan demo:
   pnpm db:seed:demo
   ```
5. **Deploy ke Vercel** (`vercel --prod` atau push branch terhubung). Aplikasi menggunakan `pnpm build` (`next build`).

## Verifikasi & Pengujian

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```
