# Pencatatan Order di Sistem dengan Deep Link WhatsApp dan Pembayaran di Luar Sistem

Setiap **Order** dicatat terlebih dahulu di sistem `jarak.id` lalu langsung mengarahkan **Buyer** dalam satu aksi checkout ke tautan `wa.me` milik **Seller** dengan template pesan ringkas berisi rincian pesanan, titik antar, dan kode referensi (`orderCode`) tanpa meminta nomor WhatsApp **Buyer**; pembayaran tetap dilakukan langsung di luar sistem (COD, transfer, atau QRIS lewat WhatsApp) dan ditandai manual sebagai `Paid`/`Unpaid`.

## Considered Options

- **Checkout dua langkah (catat Order → halaman tracking → klik tombol kirim WhatsApp)**: Diterapkan sebelumnya lalu dilepas karena menambah langkah ekstra yang membuat **Buyer** berhenti sebelum mengirim pesan ke **Seller**, dan halaman tracking sudah dihilangkan (ADR-0006).
- **WhatsApp Business API otomatis dari server**: Ditolak karena biaya per percakapan, proses verifikasi bisnis yang lambat, dan kompleksitas webhook untuk skala awal hiper-lokal.
- **Murni redirect `wa.me` tanpa menyimpan Order**: Ditolak karena **Seller** tidak dapat mencatat rekap **Order**, status `Paid`/`Unpaid`, maupun menghitung menu terlaris di dalam sistem.
- **Payment gateway terintegrasi (Midtrans/Xendit)**: Ditolak karena menambah biaya transaksi, kewajiban settlement ke **Seller**, dan friksi pada pesanan bernilai kecil di dalam gedung.

## Consequences

- Muncul potensi *ghost order* ketika **Buyer** menekan tombol pesan namun batal mengirim pesan di aplikasi WhatsApp; **Seller** menanganinya dengan membatalkan **Order** `Pending` secara manual.
- Sistem tidak menyimpan nomor WhatsApp **Buyer** karena **Buyer** mengirim pesan langsung dari nomornya sendiri ke WhatsApp **Seller**; kebenaran status `Paid` tetap bergantung pada pembaruan manual oleh **Seller**.
