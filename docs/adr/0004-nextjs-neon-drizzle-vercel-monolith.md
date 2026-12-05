# Arsitektur Monolith Next.js + Neon PostgreSQL + Drizzle ORM + Vercel

`jarak.id` dibangun sebagai satu aplikasi web full-stack mobile-first menggunakan **Next.js (TypeScript)** yang di-deploy ke **Vercel**, dengan **shadcn/ui** untuk komponen antarmuka reusable, **react-hook-form + zod** untuk formulir dan validasi skema, **Neon (PostgreSQL)** via **Drizzle ORM** sebagai basis data utama, **Vercel Blob** untuk penyimpanan foto **Product**/**Store**, dan sesi login HTTP-only cookie tersimpan di database.

## Considered Options

- **Frontend SPA terpisah + Backend API mandiri (misal Go/Express + React)**: Ditolak karena menambah kompleksitas deployment, duplikasi tipe, dan setup infrastruktur berlebih untuk cakupan produk dan kebutuhan demo cepat.
- **WebSocket persisten untuk pembaruan status Order**: Ditolak karena tidak cocok dengan model serverless Vercel dan tidak esensial saat **Seller** sudah menerima notifikasi langsung lewat WhatsApp **Buyer**; diganti auto-refresh/polling berkala.
- **Layanan auth pihak ketiga / JWT stateless**: Ditolak demi fleksibilitas login email atau nomor HP sekaligus pencabutan sesi instan di database ketika **Super Admin** menonaktifkan akun **Seller** atau **Courier**.

## Consequences

- Pembaruan status **Order** di dashboard **Seller**, antrean **Courier**, dan halaman tracking **Buyer** memiliki jeda sesuai interval polling (bukan sub-detik real-time).
- Upload media bergantung pada **Vercel Blob** karena filesystem serverless Vercel bersifat stateless.
