# Panduan Penggunaan — Kartika Order Notes (Untuk Pak Gerry / Masakan Kartika)

Panduan singkat dan praktis ini dibuat untuk **Pak Gerry** dan tim dapur **Masakan Kartika**. Aplikasi ini bisa dibuka langsung lewat browser di **HP maupun laptop** untuk menggantikan pencatatan buku manual agar jadwal pesanan (**Pagi, Siang, Malam**) lebih rapi dan tidak tertukar.

---

## Ringkasan Menu Utama

- **Catat Chat (`/orders/new`)** → Menempel teks chat WhatsApp/TikTok untuk dibaca otomatis menjadi formulir pesanan, lalu diperiksa dan disimpan.
- **Daftar Pesanan (`/orders`)** → Melihat seluruh pesanan yang sudah tersimpan, diurutkan otomatis per tanggal dan jadwal makan (**Pagi → Siang → Malam**), lengkap dengan kolom pencarian.
- **Rekap Bulanan (`/recap`)** → Melihat jumlah pesanan, total porsi, dan total nominal per bulan secara otomatis, lalu mengunduh laporannya (PDF, CSV, atau Excel).
- **Panduan (`/guide`)** → Panduan singkat langsung di dalam aplikasi, dipisah per tab (Ringkasan, Catat Chat, Pesanan & Jadwal, Rekap & Laporan, Privasi & FAQ). Tombol **?** di setiap halaman langsung membuka bagian panduan yang sesuai.

> Di HP, menu utama ada di bilah bawah layar: **Pesanan · Catat · Rekap · Panduan**.

---

## Langkah 1: Masuk atau Daftar Akun

1. Buka aplikasi Kartika Order Notes di browser HP atau laptop melalui tautan: https://ghifariezra.github.io/kartika-order-notes/.
2. Jika belum punya akun, pilih **Daftar** lalu isi nama lengkap, email, dan kata sandi (minimal 12 karakter).
3. Jika sudah punya akun, masuk menggunakan email dan kata sandi.
4. Sesi login berlaku 7 hari selama tidak menekan **Keluar dari akun**.
5. Saat pertama kali masuk, aplikasi menampilkan **tutorial singkat 5 langkah** yang menyorot menu utama. Gunakan **Lanjut**, **Sebelumnya**, **Selesai**, atau **Lewati**. Tutorial bisa diputar ulang kapan saja lewat tombol **Ulangi Tutorial** di halaman **Panduan** (atau di bagian bawah menu samping pada laptop).

---

## Langkah 2: Mencatat Pesanan dari Chat WhatsApp / TikTok

1. Buka menu **Catat Chat** (atau tekan tombol **Catat dari Chat** di halaman Daftar Pesanan).
2. Salin (*copy*) teks chat pesanan dari pelanggan di WhatsApp atau TikTok, lalu tempel (*paste*) ke kotak **Teks chat pesanan**.
3. Jika perlu, pilih **Kanal asal pesanan** (`WhatsApp`, `TikTok`, `Langsung`, atau `Lainnya`).
4. Tekan tombol **Baca Chat dengan AI**.
5. Tunggu beberapa detik hingga halaman **Periksa & Koreksi Pesanan** terbuka.
6. **Periksa kolom yang disorot kuning bertanda `Perlu dicek`:**
   - Sistem **tidak mengarang** data yang belum jelas (misalnya alamat pengiriman yang belum disebut, atau jam *"jam 3 sore"* yang perlu dipastikan masuk **Siang** atau **Malam**).
   - Pastikan seluruh kolom wajib terisi dengan benar:
     - **Alamat / lokasi pengiriman**
     - **Tanggal layanan**
     - **Jadwal makan** (`Pagi`, `Siang`, atau `Malam`)
     - **Jumlah porsi**
   - Tambahkan atau ubah rincian menu, harga per porsi, maupun catatan dapur (misalnya *"sambal dipisah"*).
   - Jika ingin mengisi total harga otomatis dari kolom porsi × harga yang masih kosong, tersedia tombol bantu opsional di formulir.
7. Tekan **Simpan Pesanan**. Setelah muncul keterangan **Pesanan Berhasil Disimpan**, pesanan langsung tercatat dan muncul di **Daftar Pesanan** serta **Rekap Bulanan**.

---

## Langkah 3: Jika Layanan AI Sedang Gangguan atau Kuota Habis

Jika muncul pemberitahuan **"Layanan AI sedang tidak tersedia"** atau **"Kuota layanan AI sedang habis"**, pesanan tetap bisa dicatat tanpa perlu menunggu:

1. Tekan tombol **Isi Formulir Secara Manual** (atau pilih langsung tombol **Isi Manual** di sebelah tombol AI).
2. Teks chat yang tadi ditempel akan tetap tampil sementara di bagian atas formulir (**Referensi Teks Chat (Sementara)**) sebagai contekan saat mengisi, dan dapat disembunyikan/dibuka kapan saja.
3. Lengkapi kolom pesanan, jadwal makan, dan menu secara manual, lalu tekan **Simpan Pesanan**. Data tetap tersimpan ke database utama dengan aman.

---

## Langkah 4: Melihat & Mengelola Daftar Pesanan Dapur

1. Buka menu **Daftar Pesanan**.
2. Di tab **Jadwal Dapur**, setiap jadwal tampil urut berdasarkan **tanggal terdekat** dan urutan **Pagi → Siang → Malam** supaya lauk antar sesi tidak tertukar.
3. Di tab **Per Pesanan**, Anda bisa melihat ringkasan per transaksi pesanan.
4. **Mencari pesanan:** ketik nama acara, nama menu (misalnya *Rendang*), atau alamat di kotak pencarian, lalu tekan **Cari**. Gunakan tombol **Filter** untuk menyaring berdasarkan kanal (`WhatsApp`/`TikTok`/dll.) atau rentang tanggal. Jika kata kunci tidak ada, akan tampil **"Pesanan tidak ditemukan"** dan tombol **Reset pencarian**.
5. Tekan **Kelola jadwal** pada salah satu kartu untuk membuka halaman detail pesanan (`Order #...`), melihat ringkasan alamat/nominal/catatan, serta menambah, mengubah, atau menghapus jadwal makan.

---

## Langkah 5: Melihat Rekap Bulanan

1. Buka menu **Rekap Bulanan**.
2. Pilih bulan melalui tombol cepat bulan aktif atau pemilih bulan di kanan atas.
3. Halaman akan menampilkan:
   - **Jumlah Pesanan**, **Total Porsi**, dan **Total Nominal** pada bulan terpilih *(dihitung berdasarkan tanggal jadwal makan terawal pesanan)*.
   - **Grafik porsi per jadwal makan** (`Pagi`, `Siang`, `Malam`) serta ringkasan **Jenis Penyajian** (`Prasmanan`, `Nasi Kotak`, `Lainnya`, atau `Tidak disebutkan`).
   - **Daftar pesanan** yang masuk pada bulan tersebut.
4. Bulan yang belum memiliki pesanan tetap ditampilkan normal bernilai `0` (bukan error).

### Mengunduh Laporan Bulanan

1. Di halaman **Rekap Bulanan**, pilih bulan yang diinginkan, lalu lihat kotak **Unduh Laporan**.
2. **PDF (disarankan untuk dibagikan/dicetak):** tekan **Lihat & Unduh PDF** untuk membuka pratinjau laporan berkop Masakan Kartika (ringkasan, porsi per jadwal makan, jenis penyajian, kanal, dan tabel pesanan). Tekan **Unduh / Cetak PDF**, lalu pada jendela cetak pilih tujuan **Simpan sebagai PDF**.
   - Di iPhone, tekan ikon bagikan pada pratinjau cetak lalu simpan ke **File**.
3. **CSV** atau **Excel (.xlsx):** untuk mengolah data di spreadsheet (satu baris per jadwal makan, lengkap dengan menu, porsi, dan nominal).
4. Jika bulan tersebut belum ada pesanan, tombol CSV/Excel dinonaktifkan, tetapi laporan PDF bernilai 0 tetap bisa dibuat.

---

## Catatan Privasi & Keamanan Data

- **Teks chat asli pelanggan tidak disimpan ke database.** Teks chat hanya dipakai sementara saat pembacaan/pengisian formulir; sebelum dikirim ke AI, sistem berupaya menyamarkan pola nomor HP dan sapaan/nama kontak tertentu secara otomatis (*best-effort* berbasis pola teks, sehingga tidak menjamin 100% semua variasi nama atau nomor tertangkap).
- Tetap hapus atau hindari menuliskan nomor telepon maupun nama lengkap pribadi pelanggan di teks chat sebelum ditempel, serta di kolom **Label acara** atau catatan jika tidak diperlukan.
