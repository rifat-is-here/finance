# 🚀 PANDUAN PENGUJIAN OBYEKTIF (TESTING GUIDE) - KPT SMART SISTEM 🚀

Dokumen ini adalah pedoman lengkap langkah-demi-langkah (step-by-step) untuk membedah, mencoba, dan menemukan potensi kelemahan (bug) pada sistem sebelum diresmikan untuk produksi.

---

## 🎯 PERSIAPAN AWAL
1. Pastikan dua terminal Anda tetap menyala (satu menjalankan `npm start` di folder *server*, satu menjalankan `npm run dev` di folder *client*).
2. Buka Browser (Google Chrome / Edge).
3. Masuk ke alamat: **`http://localhost:5173`**

---

## 🛠️ TAHAP PENGUJIAN (Lakukan Berurutan)

### TAHAP 1: Uji Coba Buku Kas (Jantung Data)
1. Pergi ke layar navigasi **Buku Kas**.
2. Klik **Tombol (+) / Transaksi Baru**.
3. **Simulasi:** Masukkan satu transaksi penyetoran tunai (Keterangan: Uji Coba A). Masukkan nominal di Debit: Rp 2.000.000. Pilih Atribut: "Simpan". Centang ID Member Anda (misal A01).
4. Tekan Simpan. 
5. **Observasi Wajib:** 
   - [ ] Apakah baris baru seketika muncul di tabel?
   - [ ] Apakah angka "Saldo Akhir" di pita rekapitulasi terhitung dengan akurat?
   - [ ] Gunakan fitur terbaru: Klik Kanan pada transaksi tersebut. Munculkan opsi Edit/Delete. Cobalah mengedit deskripsinya dan menyimpan ulang. Apakah berhasil?

### TAHAP 2: Uji Coba Lintas-Halaman (Sistem Domino)
Transaksi di tahap 1 tadi memiliki label "Simpan" untuk Member tertentu. 
1. Berpindahlah sesaat ke layar navigasi **Simpanan (Savings)** atau **Dashboard**.
2. **Observasi Wajib:**
   - [ ] Apakah uang tersebut membuat jarum indikator Saldo Total di layar Dashboard menjerit naik sebesar Rp 2.000.000?
   - [ ] Apakah di grafik Simpanan / Daftar Member, jumlah saldonya juga ikut tersuntik?

### TAHAP 3: Uji Coba Ekspor Dokumen (*Bug Risk Area!*)
Area ini sebelumnya memiliki catatan bermasalah, periksa secara sadis.
1. Kembali ke **Buku Kas** atau buka **Rekap Bulanan**.
2. Klik tombol **Cetak PDF / Download Laporan**.
3. **Observasi Wajib:**
   - [ ] Apakah layar *terbuka* memunculkan formulir "Pengaturan Kop Surat"? *(Jika file PDF mem-bypass form dan langsung terunduh secara harfiah, silakan lapor!)*
   - [ ] Segera buka PDF yang berhasil Anda unduh itu di laptop. Apakah layout logonya rusak? Apakah garis tabelnya teratur?

### TAHAP 4: Uji Coba Machine Learning dan AI MAIA
1. Masuk ke menu utama **Dashboard**.
2. Klik tombol **"🤖 Jalankan AI Financial Analysis"**. Tunggu prosesnya.
3. **Observasi Wajib:**
   - [ ] Apakah muncul kotak pop-up berisi analisis berbentuk kalimat bahasa manusia? (Bukan angka *mentahan* kode). Jika proses muter (loading) lebih dari 3 menit/error, ini indikasi kuat kunci OpenAI Anda bermasalah.
4. Pergi ke fitur pencarian di ujung laci kanan / **Buku Kas**.
5. Ketik *typo*/salah pengejaan (misal: "tagiyan ari iniii"). Tekan **Enter** untuk menanyai MAIA.
6. **Observasi Wajib:**
   - [ ] Apakah MAIA mampu mengoreksi kata *tagiyan* dan memahamkan Anda dalam Pop-Up balasannya?

### TAHAP 5: Uji Coba Pembagian Cuan (Sisa Hasil Usaha)
1. Arahkan kursor Anda ke menu **Smart Bagi Hasil** / **List SHU**.
2. Sistem akan memuat proporsi hitungan akuntansi akhir tahun.
3. Geser *slider* atau ubah teks hitungan Persentase Jasa Modal vs Jasa Usaha.
4. **Observasi Wajib:**
   - [ ] Apakah tabel langsung mengkalkulasi selisih uang yang diterima para anggota?
   - [ ] *Kritikal:* Telusuri sampai ke ujung bawah layarnya. Apakah ada tabel yang patah (blank putih) gara-gara variabel nilai kosong/tidak terdeteksi?

---

## 🛡️ TAHAP UJIAN KEAMANAN VALIDASI (User Nakal)
Posisi Anda sekarang adalah pengguna yang merusak formulir:
- [ ] Cobalah input transaksi dengan Tanggal dan Deskripsi yang kosong buta. Apakah muncul peringatan huruf merah yang melarang Anda mem-parsing kosong?
- [ ] Cobalah masukan data yang 100% fotokopi persis rincian (teks dan angkanya) dengan transaksi yang barusan satu detik lalu Anda *submit*. Apakah sistem menabrak/mengingatkan *"DATA DUPLIKASI TERDETEKSI!"*?

---

## 🚨 PANDUAN MEMBACA GEJALA ERROR (JIKA MUNCUL)
Selama Anda melakukan testing, sangat mungkin sistem mengalami cegatan eror. Ketahuilah bahwa aplikasi ini **masih memakai Error Handler yang setengah matang**. Jika terjadi kesalahan, Anda akan melihat probabilitas 3 (tiga) gejala visual ini. Catat dan laporkan gejalanya!

1. ⚠️ **Kotak Peringatan Muncul Terang-Terangan (Alert Pop-up / Toast)**
   *   *Apa yang terjadi:* Layar memunculkan tulisan seperti "Data Duplikasi", "Gagal Terhubung Kode 409", "Tanggal harus diisi". 
   *   *Maknanya:* Anda baru saja menyentuh **Error Handler yang Sehat**. Sistem mengenali kesalahan Anda (atau database), berhasil menangkalnya, lalu melapor ke hadapan Anda tanpa merusak berjalannya aplikasi.

2. 🌀 **Loading Berputar Abadi (Silent Sickness)**
   *   *Apa yang terjadi:* Anda mengeklik sebuah tombol (misal: "Hitung Data" atau "Analisis AI"), lantas indikator *loading* terus berputar atau layar diam tidak merespons selama bermenit-menit tanpa peringatan sedikit pun.
   *   *Maknanya:* Anda menyentuh **Error Bisu (Silent Error)**. Perintah Anda gagal / putus ke database (atau token API AI Anda tertolak), tapi aplikasinya hanya mencatat _error-_nya secara diam-diam di *log* Inspect Element tanpa memberitahu Anda lewat _Pop-Up_.

3. ☠️ **Layar Hancur/Putih Kosong Seketika (White Screen of Death / Render Crash)**
   *   *Apa yang terjadi:* Saat Anda berpindah halaman (misal masuk ke layar Tabel `List SHU`), secara ekstrem tabelnya patah dan seluruh *layout/menu* layar Anda tiba-tiba berubah menjadi putih polos / hang total.
   *   *Maknanya:* Anda menyentuh **Fatal Rendering Error tanpa Perisai**. Terdapat data senilai "Kosong/Undefined" di dalam *database* (seperti rumus angka tidak ditemukan) yang dipaksa ditebak dan dilukis oleh React. Karena tidak ada penahan perisai ganda (*Null Fallback/Boundary*), sistem React meledak. **(Ini wajib Anda sampaikan agar kodenya diganti segera!).**

---

## 📌 BAGAIMANA SETIAP HALAMAN SEHARUSNYA BERJALAN (EKSPEKTASI SISTEM)
Panduan ini menjabarkan aturan wajar *(Behavior Expectation)* yang membuktikan bahwa aliran logika akuntansi saling terhubung dengan benar. Jika Anda melihat pergerakan di luar aturan ini, berarti ada fitur yang cacat.

*   **Buku Kas:** Halaman ini adalah pemicu (*Trigger*). Semua aktivitas Debit atau Kredit di sini SEHARUSNYA memicu perhitungan ulang otomatis ke Dashboard.
*   **Member Data:** Halaman Profil Anggota. Seharusnya pendaftaran anggota baru di sini membuat "ID Anggota Baru" tersebut sah (bisa dipakai) saat transaksi Buku Kas dan tampil di Tabel Simpanan. Apabila Anggota dihapus, transaksi miliknya tidak boleh ikut lenyap (Demi menjaga Laporan Total Buku Kas tetap nyata/Balance).
*   **Agunan & Piutang:** Halaman cicilan. Seharusnya nilai "Sisa Hutang" langsung memendek/berkurang jika Anda mengisi penyetoran bernama cicilan Hutang di _Buku Kas_. 
*   **Penjualan (Sales) & Belanja (Purchase):** Halaman logistik. Uang _margin profit_ Penjualan, dan uang _rugi_ dari Belanja seharusnya langsung terbang menjadi peluru pertambahan di layar _PHU (Bruto)_ dan mengurangi Surplus.
*   **Pengeluaran Operasional (Operational Expense):** Memasukkan Biaya Tinta Printer senilai Rp 50.000 SEHARUSNYA menciptakan catatan Kredit otomatis memotong Saldo Rp 50.000 di _Buku Kas_ (Otomasi 2 arah).
*   **Smart Bagi Hasil / List SHU:** Halaman ini bertugas menerima selisih uang mentah *(Opex - Sales)* lalu memotong kue persentasenya ke setiap Anggota (berdasarkan loyalti). Layar ini SEHARUSNYA bisa diprint/dicetak.
*   **ML Dashboard (Machine Learning):** Seharusnya Grafik Risiko _Churn_ berbunyi peringatan Merah jika sistem menangkap ada seorang Member yang sudah absen transaksi berbulan-bulan.

---

## ⚠️ DAFTAR SUSPEK BUGS (HALAMAN KEMUNGKINAN BERMASALAH)
Berdasarkan Analisa *Codebase* yang dilakukan sistem, layar-layar berikut memiliki indikasi potensi *Cacat/Bug* (entah terputus logikanya atau memicu layar Blank Putih). Berikan kepekaan ganda saat memeriksa menu ini:

1. ❌ **`Buku Kas (Dan Rekap Bulanan)` - Fitur Eksport PDF**
   *   **Alasan Berpotensi:** Tombol Cetak PDF mendadak melewati form input nomor persuratan dan tidak dikaitkan dengan modal pengantar (*Trigger Bypassed*). Tentu ini bisa menyebabkan PDF unduhan kurang rapi. Jika juga disokong logokan *Base64* dari server yang patah/kurang panjang karakter kode uniknya, PDF bisa menjadi fail render.
2. ❌ **`Smart Bagi Hasil (List SHU)` - Tabel Nominal Anggota**
   *   **Alasan Berpotensi:** Variabel kolom "Jasa Usaha Anggota" tidak dibentengi proteksi `|| 0`. Artinya jika suatu hari ada anggota yang kebetulan memiliki hitungan desimal kosong murni (`undefined`), halamannya berpotensi retak atau berubah murni berwarna putih kosong.
3. ❌ **`Agunan (AssetsPage)` - Perhitungan Sinkron**
   *   **Alasan Berpotensi:** Bila struktur kategori atau relasi antara riwayat tagihan dan buku kas lepas koneksi ketika disetorkan. Pengawas harus mengecek bila Anggota A membayar hutang dari Buku Kas, apakah tagihan A lunas di halaman aset. 

*--- Akhir Dari Dokumen Pelacakan ---*
*Simpan dokumen ini untuk kebutuhan Tim Anda!*
