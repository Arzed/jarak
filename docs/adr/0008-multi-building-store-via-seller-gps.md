# Store Multi-Gedung Berbasis Lokasi GPS Penjual

Setiap **Store** dapat beroperasi di satu atau lebih **Building** terdekat melalui tabel relasi `store_buildings (store_id, building_id)`, dipilih lewat checkbox pada saat pendaftaran warung berdasarkan lokasi GPS **Seller** yang masuk dalam `radiusMeters` masing-masing **Building** tanpa batas jumlah maksimal, sementara katalog **Product**, **Delivery Fee**, status `Open`/`Closed`, dan moderasi `Active`/`Inactive` tetap dikelola bersama di tingkat **Store**.

## Considered Options

- **Relasi satu-ke-banyak `stores.building_id` (pendekatan sebelumnya di ADR-0003)**: Diterapkan sebelumnya untuk isolasi per gedung, lalu dilepas karena usaha fisik yang berlokasi di area perbatasan beberapa gedung yang saling berdekatan harus bisa melayani pembeli di gedung-gedung sekitar tanpa membuat akun **Seller** dan **Store** ganda.
- **Konfigurasi katalog/ongkir terpisah per gedung**: Ditolak agar **Seller** cukup mengelola satu katalog dan satu tarif pengantaran yang berlaku sama di seluruh **Building** cakupannya.

## Consequences

- Saat pendaftaran warung (`POST /api/seller/store`), server memvalidasi koordinat GPS **Seller** terhadap seluruh `buildingIds` yang dipilih; setelah **Store** terbuat, **Seller** tetap bebas mengakses seluruh halaman dasbor dari mana saja tanpa syarat GPS, sementara penambahan atau pemindahan **Building** dilakukan oleh **Platform Admin** tanpa batasan GPS.
- Jika sebagian **Building** dinonaktifkan oleh **Platform Admin**, **Store** tetap aktif dan dapat menerima **Order** di **Building** lain yang masih aktif.
