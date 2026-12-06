# Pengantaran Langsung oleh Seller Tanpa Role Courier dan Tanpa Halaman Tracking

Pengantaran **Order** ditangani langsung oleh **Seller** tanpa peran **Courier** terpisah di dalam sistem, siklus status **Order** di dashboard **Seller** disederhanakan menjadi `Pending` → `Completed` (atau `Cancelled`) dengan status pembayaran terpisah (`Unpaid`/`Paid`), dan halaman pemantauan status pesanan (`/track/[token]`) untuk **Buyer** dihilangkan karena komunikasi pengantaran berlangsung langsung lewat WhatsApp.

## Considered Options

- **Courier terikat per Store dengan antrean & halaman tracking Buyer (pendekatan sebelumnya di ADR-0002)**: Diterapkan sebelumnya lalu dilepas karena menambah friksi operasional di skala warung hiper-lokal — mayoritas **Seller** mengantar sendiri atau langsung berkoordinasi via WhatsApp, sehingga status berlapis (`Preparing` → `Ready` → `Delivering`) dan tautan tracking tidak terpakai dan memperlambat alur checkout.
- **Pool kurir bersama per Building/platform**: Ditolak karena membutuhkan mesin dispatch, sistem bagi hasil ongkos kirim, SLA antar-warung, dan manajemen operasional kurir oleh platform.

## Consequences

- Tabel `store_couriers`, role `COURIER`, kolom `courier_id`, `is_self_delivered`, `tracking_token`, serta seluruh rute `/courier`, `/seller/couriers`, dan `/track/[token]` dihapus dari skema dan kode.
- Dashboard **Order** milik **Seller** tetap menyimpan riwayat pesanan dan status `Paid`/`Unpaid` sebagai rekap penjualan sekaligus sumber data perhitungan 3 menu terlaris per **Store**.
