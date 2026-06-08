# 🗃️ PETA LABEL STATUS FILE - KPT SMART SISTEM (VERSI MIKROSKOPIS) 🗃️

Untuk memastikan Anda tidak menekan tombol `Delete` pada sebuah file "kecil" yang dampaknya meruntuhkan satu aplikasi, dokumen ini telah dipertajam. Di sini, status 🟢 **[TERPAKAI / INTI]** dipecah secara mendalam hingga ke level *Sambungan File Opsional (Dependensi)*, konfigurasi tersembunyi, dan file aset gambar.

---

## 💻 1. FOLDER FRONTEND (`client/`)

### 🟢 A. [INTI APLIKASI WEB] - Harga Mati, Tidak Boleh Dihapus!
*   `index.html` (Pintu masuk pertama Browser)
*   `src/main.jsx` (Akar pelaksana React)
*   `src/App.jsx` (Otak Navigasi *Router* Utama)
*   `src/index.css` & `src/App.css` (Gaya dan Tata Letak Kosmetik Website)
*   *Semua Komponen Layar / Halaman di folder `src/`:*
    *   `AssetsPage.jsx`, `BukuKasPage.jsx`, `CategorySearchPage.jsx`, `HeaderSettingsPage.jsx`, `HelpCenter.jsx`, `MasterManagement.jsx`, `MemberCardPage.jsx`, `MemberData.jsx`, `MemberDetail.jsx`, `MLDashboard.jsx`, `MonthlyKasRecap.jsx`, `OperationalExpensePage.jsx`, `PhuListPage.jsx`, `PhuPage.jsx`, `PiutangPage.jsx`, `PurchasePage.jsx`, `SalesPage.jsx`, `ShuListPage.jsx`, `SmartBagiHasil.jsx`, `SwSsPage.jsx` (Halaman Simpanan Wajib & Sukarela), `MemberSavingsMatrix.jsx`.
    *   `PDFExportModal.jsx` (Popup penyetel Kop Surat Cetak)
    *   `SmartTip.jsx` & `CurrencyInput.jsx` (Widget Kotak Bantuan & Format Rupiah)

### 🟢 B. [SISTEM OPSIONAL & PENGATURAN] - Wajib Dipertahankan!
Meski tidak mencetak gambar ke layar, jika ini dihapus, Anda **tidak akan bisa lagi men-start** `npm run dev`:
*   `package.json` & `package-lock.json` (Daftar belanja modul/libraries *React* si *Vite*).
*   `vite.config.js` (Pengatur mesin kompilator *Frontend* Vite).
*   `.eslintrc.cjs` / `.eslintignore` (Penjaga tata bahasa penulisan kode).
*   `public/` atau `src/assets/` (Bila ada gambar logo, grafik vektor, atau *favicon.ico* yang menempel di dalam folder ini, diharamkan untuk dibuang. Karena ini tersambung ke `App.jsx`).

### 🔴 C. [TIDAK TERPAKAI / SAMPAH]
*   Semua folder berawalan **`_legacy_frontend`**. (Sudah dijamin "putus" koneksi sambungannya dari `App.jsx`, sehingga menjadi bangkai aman dihapus).

---

## 🏛️ 2. FOLDER BACKEND (`server/`)

### 🟢 A. [INTI MESIN SERVER] - Harga Mati, Tidak Boleh Dihapus!
Jika satu saja terputus, layar koneksi API *Client* Anda akan memunculkan "Error 500 / Network Error":
*   `.env` (Dokumen sangat rahasi: berisi *Password* database Mongo dan Token AI).
*   `index_enhanced.js` (Pelabuhan perhentian API utama untuk menangani semua lalu lintas dari React).
*   `models.js` (Pencipta bentuk sel di MongoDB untuk transaksi reguler).
*   `models_ml.js` (Penampung ingatan Mongoose khusus untuk AI MLDashboard & Chatbox).
*   `ml_engine_enhanced.js` (Mesin penghitung *Machine Learning* tanpa internet).

### 🟢 B. [SAMBUNGAN OPSIONAL & LAYANAN MIKRO] - Wajib Dipertahankan!
File ini dipanggul (*Import / Require*) oleh `index_enhanced.js` dan tersebar di folder kecil, **jangan sampai terbuang**:
*   **Folder `services/`**:
    *   `services/PDFService.js` (Mesin pabrik pembuat PDF).
    *   `services/CalculatorService.js` (Dosen akuntansi otomatis untuk membagi SHU).
    *   `services/SearchService.js` (Kalkulator Typo pencarian).
    *   `services/LogService.js` (Opsional tapi dipakai untuk mencatat kesalahan di terminal).
*   **Folder `utils/`**:
    *   `utils/pdfExport.js` (Sambungan kecil untuk mendukung *PDFService* saat menarik tinta).
*   `package.json` & `package-lock.json` (Resep modul raksasa Node.JS).

### 🟡 C. [UTILITAS TERMINAL / ALAT BANTU DARURAT]
Sekumpulan pisau bedah milik admin (Hanya bekerja kalau diketik manual dari _Command Prompt_). Walau opsional bagi jalannya Web, tapi jangan dihapus karena ini peluru Anda sewaktu sistem remuk:
*   `clear_data.js` & `clear_and_info.js` (Penghapus transaksi fiktif secara aman).
*   `train_ml.js` (Tombol *Restart Brain* untuk AI Anda).
*   `test_db.js` & `check_db_status.js` & `check_kpt.js` (Pemeriksa konektivitas jaringan ke database).
*   `seed.js` & `seed_heavy.js` & `seed_sales.js` (Injektor transaksi palsu dalam waktu 1 detik).
*   `restore_perfection.js` & `cleanup_database.js` (Dokter bedah darurat).

### 🔴 D. [RONGSOKAN SISA EKSPERIMEN] - AMAN DIHAPUS TOTAL!
Tidak ada sambungan `import` sedikit pun dari file utama ke mereka. Mereka adalah alat pencerna Excel masa purba dari transisi *Project* ini:
*   **File Python:** `analyze_excel.py`, `extract_shu_data.py`, `analyze_shu_formula.py`, `deep_analysis_excel.py`, dll.
*   **Injektor Excel Patah:** Hampir **seluruh** skrip berawalan `import_*.js` (misal: `import_with_saldo_awal.js`, `import_FIXED_FINAL.js`, `import_members_from_excel.js`, `import_text_date.js`, `import_buku_kas_validated.js`, `import_other_data.js`).
*   **Validator Tanggal/Pecahan Lawas:** `check_dates.js`, `check_members.js`, `check_all_dates.js`, `find_saldo_des.js`, `simulate_phu_data.js`, `simulate_phu_data_v2.js`, `analyze_members.js`, `test_dates.js`. 
*   **Sampah Teks/CSV:** `excel_analysis.txt`, `excel_analysis_old.txt`, `indices.csv`.
*   Semua folder bernuansa rongsokan: **`_legacy_backend/`**.

> **📝 ATURAN MAIN:**  Selama yang Anda sentuh dan Anda `Delete` murni hanya kelompok **🔴 Merah** di atas, aplikasi Anda 100% aman beroperasi dan beban harddisk *project* Web Anda akan menyusut menjadi teramat ringan!
