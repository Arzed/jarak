# Pencatatan Order di Sistem dengan Deep Link WhatsApp dan Pembayaran di Luar Sistem

Setiap **Order** dicatat terlebih dahulu di sistem `jarak.id` saat checkout sebelum mengarahkan **Buyer** ke tautan `wa.me` milik **Seller** dengan template pesan otomatis, sementara pembayaran dilakukan langsung di luar sistem (COD, transfer, atau QRIS lewat WhatsApp) dan ditandai manual sebagai `Paid`/`Unpaid`.

## Considered Options

- **WhatsApp Business API otomatis dari server**: Ditolak karena biaya per percakapan, proses verifikasi bisnis yang lambat, dan kompleksitas webhook untuk skala awal hiper-lokal.
- **Murni redirect `wa.me` tanpa menyimpan Order**: Ditolak karena **Seller** dan **Courier** tidak dapat mengelola status pesanan maupun melacak riwayat **Order** di dalam sistem.
- **Payment gateway terintegrasi (Midtrans/Xendit)**: Ditolak karena menambah biaya transaksi, kewajiban settlement ke **Seller**, dan friksi pada pesanan bernilai kecil di dalam gedung.

## Consequences

- Muncul potensi *ghost order* ketika **Buyer** menekan checkout namun batal mengirim pesan WhatsApp; **Seller** menanganinya dengan membatalkan **Order** `Pending` secara manual.
- Sistem tidak memverifikasi bukti pembayaran secara otomatis; kebenaran status `Paid` bergantung pada pembaruan manual oleh **Seller** (atau **Courier** saat COD).
