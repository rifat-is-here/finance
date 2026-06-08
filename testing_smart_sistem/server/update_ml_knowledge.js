const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

// Import models
const { SystemKnowledge } = require('./models_ml');

// New knowledge to add
const newKnowledge = [
    {
        category: 'System',
        topic: 'Kartu Anggota Digital',
        content: 'Cetak kartu anggota dengan foto dan QR code. Akses di menu "🎴 Cetak Kartu", pilih anggota, upload foto, dan cetak. Kartu berisi ID, nama, jabatan, kelompok, dan wilayah.',
        keywords: ['kartu', 'member', 'id card', 'cetak', 'foto', 'anggota']
    },
    {
        category: 'System',
        topic: 'Smart Help Assistant',
        content: 'Bantuan AI yang cerdas dapat menjawab pertanyaan kompleks dan mencari data. Perintah: "Cari member ID xxx", "Total biaya", "Carikan transaksi januari". Untuk pertanyaan kompleks, AI akan menjawab otomatis.',
        keywords: ['help', 'bantuan', 'ai', 'assistant', 'search', 'cari']
    },
    {
        category: 'System',
        topic: 'Pencarian Berdasarkan Atribut',
        content: 'Halaman "🔍 Cari Atribut" untuk filter transaksi multi-kategori. Mode OR (salah satu kategori match) dan AND (semua kategori harus match). Bisa filter berdasarkan tanggal dan export ke CSV.',
        keywords: ['atribut', 'kategori', 'filter', 'search', 'csv', 'export']
    },
    {
        category: 'Accounting',
        topic: '7 Kategori Transaksi',
        content: 'Setiap transaksi bisa punya multiple kategori: 1) Simpan (simpanan anggota), 2) Hutang (pinjaman), 3) Belanja (pembelian barang), 4) Penjualan (pendapatan), 5) Biaya (operasional), 6) Piutang (tagihan), 7) Cek (pencatatan cek).',
        keywords: ['kategori', 'category', 'simpan', 'hutang', 'belanja', 'penjualan', 'biaya', 'piutang', 'cek']
    },
    {
        category: 'Accounting',
        topic: 'Debit dan Kredit',
        content: 'Debit (masuk) menambah saldo, Kredit (keluar) mengurangi saldo. Saldo = Saldo sebelumnya + Debit - Kredit. Sistem auto-hitung saldo dari transaksi yang sudah di-sort berdasarkan tanggal.',
        keywords: ['debit', 'kredit', 'saldo', 'balance', 'masuk', 'keluar']
    },
    {
        category: 'System',
        topic: 'PDF Export Buku Kas',
        content: 'Download laporan Buku Kas dalam format PDF A4 landscape. Include semua kolom: tanggal, kategori, keterangan, debit, kredit, saldo. Filter berdasarkan bulan dan tahun. Auto pagination untuk data banyak.',
        keywords: ['pdf', 'export', 'download', 'laporan', 'print', 'cetak']
    },
    {
        category: 'Tutorial',
        topic: 'Cara Edit Data dengan Double-Click',
        content: 'Klik dua kali (double-click) pada baris tabel untuk membuka modal edit. Ubah data yang diperlukan, lalu klik Save. Data akan langsung ter-update di database dan tampilan.',
        keywords: ['edit', 'double click', 'update', 'ubah']
    },
    {
        category: 'Tutorial',
        topic: 'Cara Menggunakan Smart Assistant',
        content: 'Klik tombol "❓ Bantuan AI" di pojok kanan bawah. Ketik perintah seperti: "Cari member ID 001", "Total biaya", "Bagaimana cara hitung SHU?". Sistem akan otomatis pilih non-AI atau AI berdasarkan kompleksitas query.',
        keywords: ['tutorial', 'assistant', 'help', 'cara', 'menggunakan']
    },
    {
        category: 'ML',
        topic: 'Prediksi Risiko Anggota',
        content: 'ML Engine mengevaluasi 5 faktor: payment_history (riwayat bayar), debt_to_income (rasio hutang/pendapatan), savings_trend (tren simpanan), transaction_volume (volume transaksi), collateral_value (nilai agunan). Skor 0-100: <40=High Risk, 40-70=Medium Risk, >70=Low Risk.',
        keywords: ['ml', 'machine learning', 'prediksi', 'risk', 'score', 'analisis']
    },
    {
        category: 'Accounting',
        topic: 'Perhitungan SHU Otomatis',
        content: 'SHU (Sisa Hasil Usaha) dihitung dari: (Modal Simpanan × Persentase Modal) + (Volume Usaha × Persentase Usaha). Data diambil dari transaksi kategori Simpan (modal) dan Penjualan/Belanja (usaha). Update otomatis setiap ada transaksi baru.',
        keywords: ['shu', 'perhitungan', 'modal', 'usaha', 'dividen']
    }
];

async function updateKnowledge() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        // Add new knowledge (avoid duplicates)
        for (const knowledge of newKnowledge) {
            const existing = await SystemKnowledge.findOne({ topic: knowledge.topic });
            if (!existing) {
                await SystemKnowledge.create(knowledge);
                console.log(`✓ Added: ${knowledge.topic}`);
            } else {
                // Update if exists
                await SystemKnowledge.updateOne(
                    { topic: knowledge.topic },
                    { $set: knowledge }
                );
                console.log(`↻ Updated: ${knowledge.topic}`);
            }
        }

        console.log('\n✅ System Knowledge database updated successfully!');
        
        // Show total count
        const total = await SystemKnowledge.countDocuments();
        console.log(`📊 Total knowledge entries: ${total}`);
        
        mongoose.connection.close();
    } catch (error) {
        console.error('❌ Error:', error);
        mongoose.connection.close();
        process.exit(1);
    }
}

updateKnowledge();
