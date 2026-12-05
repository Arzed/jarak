# Satu Store Hanya Beroperasi di Satu Building

Setiap **Store** terikat secara eksklusif ke tepat satu **Building** dan hanya muncul bagi **Buyer** yang memilih **Building** tersebut.

## Considered Options

- **Relasi banyak-ke-banyak (`Store` ↔ `Building`)**: Ditolak agar manajemen katalog, ongkos kirim, **Courier**, dan moderasi **Store** tetap terisolasi bersih per **Building** tanpa konfigurasi berbeda per gedung.

## Consequences

- Usaha fisik yang berlokasi di dekat dua **Building** bersebelahan harus memilih satu **Building** utama atau mendaftarkan akun **Seller** dan **Store** terpisah untuk masing-masing **Building**.
