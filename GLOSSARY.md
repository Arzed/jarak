# Jarak

Layanan pengantaran hiper-lokal di dalam dan sekitar gedung yang memungkinkan **Store** mengelola **Product**, **Order**, serta pengantaran sendiri atau melalui **Courier** internalnya.

## Language

### Roles

**Buyer**:
Pelanggan tanpa akun terdaftar yang memilih **Building** dan membuat **Order** ke sebuah **Store**.
_Avoid_: Pembeli, Customer, Guest

**Seller**:
Pengguna terdaftar yang memiliki dan mengelola tepat satu **Store**, akun **Courier** internalnya, katalog **Product**, serta **Order** yang masuk, dan dapat mengantar sendiri atau menyerahkan pengantaran ke **Courier**.
_Avoid_: Penjual, Merchant, Vendor

**Courier**:
Pengguna terdaftar yang dibuat dan dikelola oleh **Seller** milik sebuah **Store**, bertugas mengambil **Order** siap antar dari **Store** tersebut lalu mengantarkannya ke **Buyer**.
_Avoid_: Kurir, Driver, Rider

**Platform Admin**:
Pengguna terdaftar dengan cakupan global yang mengelola seluruh **Building** serta mengatur status moderasi **Store**.
_Avoid_: Admin Platform, Admin, Moderator

**Super Admin**:
Pengguna terdaftar dengan kendali penuh atas sistem, termasuk mengelola seluruh akun pengguna seperti **Platform Admin**.
_Avoid_: Admin, Root, Owner

### Core Concepts

**Building**:
Lokasi fisik berupa gedung beserta batas radius sekitarnya yang menjadi zona jangkauan **Order**, tempat **Store** beroperasi dan dipilih oleh **Buyer**.
_Avoid_: Gedung, Location, Zone

**Store**:
Unit usaha milik satu **Seller** yang menjual **Product** dan beroperasi secara eksklusif di satu **Building**; memiliki status moderasi (`Active`/`Inactive` oleh **Platform Admin**) dan status operasional (`Open`/`Closed` oleh **Seller**).
_Avoid_: Toko, Merchant, Shop, Outlet

**Product Category**:
Pengelompokan **Product** yang dibuat dan dikelola bebas oleh masing-masing **Store** (bukan daftar kategori global).
_Avoid_: Global Category, Tag

**Product**:
Barang atau makanan yang ditawarkan oleh sebuah **Store** dalam katalognya (dikelompokkan dalam **Product Category**), beserta harga dasar, ketersediaan (`Available`/`Unavailable`), dan nol atau lebih **Product Variant**.
_Avoid_: Item, Menu, SKU

**Product Variant**:
Pilihan turunan satu tingkat dari sebuah **Product** (seperti ukuran atau porsi) yang memiliki nama, harga, dan ketersediaan (`Available`/`Unavailable`) tersendiri.
_Avoid_: Option, Modifier, Add-on

**Delivery Fee**:
Biaya pengantaran tetap per **Order** yang ditetapkan oleh sebuah **Store** (default nol).
_Avoid_: Ongkir, Shipping Cost

**Delivery Point**:
Keterangan titik antar spesifik di dalam **Building** (seperti lantai, ruangan, atau lobi) yang diisikan oleh **Buyer** pada sebuah **Order**.
_Avoid_: Address, Floor, Room

**Order**:
Permintaan pembelian dari seorang **Buyer** atas satu atau lebih **Product** dari satu **Store** menuju satu **Delivery Point**, mengikuti siklus `Pending` → `Preparing` → `Ready` → `Delivering` → `Completed` (atau `Cancelled`) dengan status pembayaran terpisah (`Unpaid`/`Paid`) yang diselesaikan di luar sistem.
_Avoid_: Pesanan, Transaction, Checkout
