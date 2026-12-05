# Validasi Radius Geofence Ketat untuk Pemesanan

Hanya **Buyer** dengan koordinat GPS yang tervalidasi berada di dalam radius **Building** yang diizinkan membuat **Order**, dan jarak tersebut wajib divalidasi ulang di server (Haversine terhadap koordinat dan radius **Building**) saat checkout; **Buyer** yang menolak izin lokasi atau berada di luar radius tetap dapat melihat daftar **Store** dan katalog **Product** dalam mode baca (read-only).

## Considered Options

- **Peringatan lunak (soft warning) tanpa memblokir checkout**: Ditolak untuk mencegah **Order** masuk dari luar area pengantaran **Building** yang tidak dapat dijangkau pengantaran hiper-lokal **Store**/**Courier**.
- **Blokir total sejak halaman awal (tidak bisa lihat katalog)**: Ditolak agar **Buyer** tetap dapat memeriksa pilihan **Store** dan menu terlebih dahulu meski izin lokasi belum aktif atau berada sedikit di luar radius.

## Consequences

- Drift sinyal GPS di dalam gedung bertingkat dapat menyebabkan penolakan checkout jika radius **Building** diatur terlalu sempit; **Platform Admin** perlu mengatur radius per **Building** secara realistis (default 200 m).
- Untuk keperluan demo jarak jauh di Vercel, simulasi lokasi gedung disediakan secara opt-in di balik environment flag khusus demo (nonaktif secara default di produksi).
