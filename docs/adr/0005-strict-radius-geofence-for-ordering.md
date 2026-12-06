# Validasi Radius Geofence Ketat untuk Pemesanan

Hanya **Buyer** dengan koordinat GPS yang tervalidasi berada di dalam radius **Building** yang diizinkan membuat **Order**, dan jarak tersebut wajib divalidasi ulang di server (Haversine terhadap koordinat dan radius **Building**) saat checkout. Di halaman awal (`/`), **Building** di luar jangkauan tidak ditampilkan agar **Buyer** hanya melihat lokasi yang benar-benar bisa dipesan; namun akses langsung melalui tautan atau QR Code **Building** (`/b/[slug]`) tetap mengizinkan melihat daftar **Store** dan katalog **Product** dalam mode baca (read-only) jika izin lokasi mati atau berada di luar radius.

## Considered Options

- **Menampilkan semua Building di halaman awal termasuk yang di luar jangkauan**: Diterapkan sebelumnya lalu dilepas karena membuat daftar awal penuh oleh gedung yang tidak dapat dipesan oleh **Buyer** di lokasinya saat ini.
- **Peringatan lunak (soft warning) tanpa memblokir checkout**: Ditolak untuk mencegah **Order** masuk dari luar area pengantaran **Building** yang tidak dapat dijangkau pengantaran hiper-lokal **Seller**.
- **Blokir total termasuk akses tautan/QR langsung**: Ditolak agar **Buyer** yang memindai QR atau menerima tautan langsung tetap dapat memeriksa pilihan **Store** dan menu meski izin lokasi belum aktif atau terjadi drift GPS sementara.

## Consequences

- Jika **Buyer** membuka halaman awal saat berada di luar semua radius **Building** atau menolak izin lokasi, yang tampil adalah empty state beserta tombol deteksi ulang lokasi.
- Drift sinyal GPS di dalam gedung bertingkat dapat menyembunyikan **Building** atau menolak checkout jika radius diatur terlalu sempit; **Platform Admin** perlu mengatur radius per **Building** secara realistis (default 200 m).
- Untuk keperluan demo jarak jauh di Vercel, simulasi lokasi gedung tetap disediakan secara opt-in di balik environment flag khusus demo (termasuk tombol simulasi cepat di empty state halaman awal; nonaktif secara default di produksi).
