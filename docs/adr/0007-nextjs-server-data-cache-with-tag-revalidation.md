# Server-Side Caching Query Publik Buyer dengan Next.js Data Cache dan Tag Revalidation

Query pembacaan data publik sisi **Buyer** — daftar **Building** aktif, detail **Building** beserta daftar **Store** dan 3 menu terlaris, serta katalog **Store** (**Product Category**, **Product**, **Product Variant**) — di-cache di sisi server menggunakan Next.js Data Cache (`unstable_cache`) dengan invalidasi on-demand via `revalidateTag` setiap terjadi mutasi di sisi **Platform Admin**/**Seller** (dan mutasi **Order** untuk tag menu terlaris) ditambah TTL fallback (5 menit untuk gedung/katalog, 2 menit untuk ranking menu terlaris). Data privat dan sensitif waktu seperti sesi autentikasi, dashboard **Seller**, dan dashboard **Platform Admin**/**Super Admin** tetap dibaca langsung dari database tanpa cache.

## Considered Options

- **Tanpa server-side caching (query langsung ke Neon di setiap request)**: Ditolak karena menyebabkan query database berulang untuk data katalog dan gedung yang jarang berubah, menambah latensi halaman publik dan konsumsi compute Neon.
- **Cache eksternal (Redis / Upstash)**: Ditolak untuk menjaga kesederhanaan arsitektur monolith Vercel (ADR-0004) tanpa biaya layanan tambahan maupun sinkronisasi infrastruktur baru pada skala saat ini.
- **Mengaktifkan `cacheComponents: true` (`"use cache"`) secara menyeluruh**: Ditunda karena memaksa refaktor seluruh rute `force-dynamic` milik **Seller**/**Admin** ke batas `<Suspense>` dan mengubah perilaku test harness; `unstable_cache` + `revalidateTag` memberi manfaat caching yang sama dengan perubahan terisolasi di lapisan query publik.

## Consequences

- Setiap endpoint mutasi **Building**, **Store**, **Product Category**, **Product**, **Product Variant**, dan pembuatan/pembatalan **Order** wajib memanggil helper revalidasi tag yang sesuai agar perubahan segera tercermin di halaman **Buyer**.
- Jika terjadi perubahan data di luar aplikasi (misal seed atau query manual DB), data publik **Buyer** dapat tertinggal paling lama sesuai jendela TTL fallback (2–5 menit).
