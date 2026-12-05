# Courier Terikat pada Masing-Masing Store

Setiap **Courier** dimiliki, dibuat akunnya, dan dikelola secara eksklusif oleh **Seller** dari satu **Store**, bukan tergabung dalam pool kurir bersama lintas toko milik platform atau **Building**; **Seller** juga dapat memilih mengantar **Order** sendiri tanpa **Courier**.

## Considered Options

- **Pool kurir bersama per Building/platform**: Ditolak karena membutuhkan mesin dispatch, sistem bagi hasil ongkos kirim, SLA antar-toko, dan manajemen operasional kurir oleh platform.
- **Hybrid (kurir toko + pool platform)**: Ditolak untuk menjaga model operasional tetap sederhana pada jarak pengantaran mikro yang umumnya sudah bisa ditangani penjual sendiri.

## Consequences

- Tidak ada logika dispatch lintas **Store** maupun skema settlement komisi kurir di platform.
- **Store** yang sibuk tidak dapat meminjam **Courier** dari **Store** lain di **Building** yang sama tanpa mendaftarkan akun **Courier** terpisah.
