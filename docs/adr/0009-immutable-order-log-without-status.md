# Log Pesanan Tetap Tanpa Status dan Pembatalan

Pengantaran **Order** ditangani langsung oleh **Seller** dan seluruh koordinasi pasca-checkout berlangsung lewat WhatsApp, sehingga sistem tidak lagi menyimpan kolom `status` (`order_status`), status pembayaran (`payment_status`), maupun aksi pembatalan pada **Order**; halaman `/seller/orders` hanya berfungsi sebagai log riwayat pesanan masuk (*read-only*).

## Considered Options

- **Siklus status disederhanakan `Pending -> Completed / Cancelled` dengan `Paid/Unpaid` dan tombol Batalkan (pendekatan sebelumnya di ADR-0006)**: Diterapkan sebelumnya lalu dilepas karena penyelesaian dan pembatalan transaksi sudah disepakati langsung antara **Buyer** dan **Seller** di WhatsApp, sehingga status di aplikasi hanya menjadi beban administrasi ganda bagi **Seller**.
- **Peran Courier terpisah & halaman tracking publik**: Ditolak karena pengantaran hiper-lokal di dalam/sekitar gedung dilakukan langsung oleh **Seller**.

## Consequences

- Kolom `orders.status`, tipe enum `order_status`, serta endpoint `PATCH /api/seller/orders/[id]` dihapus dari skema dan kode; seluruh **Order** yang tercatat dianggap sah untuk rekap penjualan dan perhitungan 3 menu terlaris per **Store**.
