# 📋 BUKU CEKLIS: EKSEKUSI PENGUJIAN PER SESI (TESTING LOG) 📋

Dokumen ini adalah lembar Ceklis Uji Coba Cepat (Rapid Testing Checklist). Gunakan dokumen ini sebagai instrumen lembar kerja Anda saat bertindak sebagai Pengawas Sistem (Quality Assurance). Beri tanda silang (x) di dalam `[ ]` jika fitur berjalan lulus (Passed), atau diamkan kosong jika gagal/error.

---

### SESI 0: Menghidupkan Ekosistem Dasar
Tindakan: Membuka terminal, menjalankan *Backend* (`npm start`) dan *Frontend* (`npm run dev`).
**Ekspektasi (Sistem Wajib Merespon Mulus):**
- [ ] Terminal Server menampilkan log: *"MongoDB Connected"* tanpa kode warna merah.
- [ ] Terminal Client menampilkan link lokal: `http://localhost:5173`.
- [ ] Di Browser, halaman utama (Dashboard) memuat UI tanpa layar blank putih.

---

### SESI 1: Pengujian Urat Nadi (Buku Kas & Validasi)
Tindakan: Fokuslah memanipulasi *Input* uang di Menu **Buku Kas**.
**Ekspektasi (Sistem Wajib Merespon Mulus):**
- [ ] Mencegat Validasi: Tekan "Simpan Transaksi Baru" dengan sengaja **mengosongkan** Keterangan/Nominal/Atribut. Sistem menolak dengan memunculkan warna merah/tanda blokir.
- [ ] Tabel Real-Time: Tekan "Simpan" pada sebuah transaksi uang wajar (Misal: Rp 1.000.000 kategori "Simpan"). Transaksi muncul otomatis di peringkat tabel layar tersebut tanpa perlu tombol `F5`.
- [ ] Dinamisasi Saldo 1 Arah: Nominal "Total Kasir/Saldo" di halaman Buku Kas otomatis terkoreksi menumpuk senilai besaran penambahan angka Debit tadi.
- [ ] Edit Table: Lakukan "Klik Kanan $\rightarrow$ Ubah" pada transaksi sembarang, ganti deskripsinya, lalu periksa apakah berubah permanen.
- [ ] Delete Table: Lakukan penghapusan baris menggunakan Klik Kanan.

---

### SESI 2: Pengujian Efek Domino (Jembatan Database)
Tindakan: Lanjutkan tes pasca Anda menyimpan uang beratribut "Simpan" untuk Nama Member tertentu *(Misal: Member A01)* di Sesi 1 tadi.
**Ekspektasi (Sistem Wajib Merespon Mulus):**
- [ ] Pindah ke Menu **Simpanan**. Cek apakah Saldo Komulatif milik si "A01" membengkak sesuai pertambahan nilai "Simpan" yang di-input lewat Buku Kas tadi.
- [ ] Pindah ke Menu **Piutang/Hutang**. Cobalah mencatat pembayaran Hutang secara paksa lewat Buku Kas. Kemudian pastikan nilai tagihan Sisa Cicilannya terpotong seketika.
- [ ] Pindah ke Menu **Dashboard**. Semua angka Kas Bruto dan Saldo harus ikutan berganti sesuai modifikasi Buku Kas.

---

### SESI 3: Eksperimen Mesin Produksi (Belanja & Penjualan)
Tindakan: Fokus mempraktikkan proses Logistik Toko. Masukkan data Beli Barang di menu **Purchase/Belanja** dan Jual Barang di **Sales**.
**Ekspektasi (Sistem Wajib Merespon Mulus):**
- [ ] Transaksi berakibat Kas Keluar: Biaya barang dari halaman *Purchase* otomatis menyengat *Buku Kas* mengurangi devisa tabungan Koperasi.
- [ ] Transaksi berakibat Kas Masuk (Profit): Nota "Bayar Lunas" di panel Penjualan (*SalesPage*) akan menembak saldo uangnya kembali masuk ke keranjang Bruto Koperasi (*Buku Kas Debit*).
- [ ] Menambahkan 1 data Pengeluaran Operasional (Beli Listrik di Menu Expense) secara mulus memotong kalkulator laba bersih di aplikasi.

---

### SESI 4: Pengecekan Mesin Cetak (PDF Generator) -> *ZONA KRITIS*
Tindakan: Melakukan aksi "Download / Export" dari dalam sistem aplikasi ke wujud kertas fisik digital.
**Ekspektasi (Sistem Wajib Merespon Mulus):**
- [ ] Ketika tombol `Download PDF` (Di menu Rekapan atau Buku Kas) ditekan, akan muncul **Pop-Up Kotak Perantara** untuk menanyakan "Nomor Agenda Surat". Bukan secara lancang membidik unduh langsung otomatis *(Bypass)*.
- [ ] File berhasil masuk ke folder unduhan Laptop Anda. Saat dibuka (*Open PDF*), logonya tidak patah (bukan kotak kosong silang), garis penggaris tabel rapi, serta judul bulan/tahunnya selaras.

---

### SESI 5: Simulasi Robot Cerdas (Fitur AI: MAIA & Machine Learning)
Tindakan: Bermanuver masuk ke **ML Dashboard** serta kotak pencarian pintar.
**Ekspektasi (Sistem Wajib Merespon Mulus):**
- [ ] Grafik Segmentasi: Terdapat warna/grafik bagan persentase Kasta Anggota (Misal: 2 orang Platinum, 10 orang Bronze).
- [ ] Analisis Risiko: Tabel Churn (Peringatan Bahaya) merekam tulisan/status bagi member-member yang memiliki pola pasif menabung.
- [ ] Tes Nyawa LLM: Mencari teks kotor/Fuzzy Typo di pencarian. Jika diklik, Pop-Up muncul dan berputarlah *Loading*. Diakhir dengan MAIA merespons dalam bahasa rapi (Tidak boleh Loading melingkar selamanya/Crash).

---

### SESI 6: Finalisasi Pembagian Selisih Laba (Smart SHU) -> *ZONA KRITIS*
Tindakan: Masuk layar pamungkas Koperasi (**List SHU / Smart Bagi Hasil**) di periode tutup buku.
**Ekspektasi (Sistem Wajib Merespon Mulus):**
- [ ] Saat mengganti angka desimal / Input Modal Persentase, sistem cepat *(responsive)* merespons perputaran perbedaan nilainya bagi masing-masing orang.
- [ ] *Anti-White Screen:* Anda menggulir *(Scroll)* ke ujung baris daftar nama paling ekstrem, tanpa melihat satupun ada deret tabel yang *Blank*, *Putih Kosong*, layarnya *Crash*, dan tidak ada error `Row undefined` mencemarkan render UI Anda.

> **💡 SARAN AKSI CEPAT:**
> Jika Anda mengalami kebingungan, buka file ini (CEKLIS_SESI_TESTING.md). Cukup laksanakan *Tindakan* di barisan **Sesi 1** dulu. Lalu bandingkan hasil di komputernya dengan *Ekspektasi* poin-poin yang disebutkan. Berikan tanda ceklis `x` yang lulus, lalu maju ke Sesi selanjutnya! Jika ada yang gagal, cukup serahkan ke terminal obrolan ini nama sesinya yang tidak berhasil.
