const mongoose = require('mongoose');
const { SystemKnowledge } = require('./models_ml');
const dotenv = require('dotenv');
dotenv.config();

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart')
    .then(async () => {
        console.log('Connected to MongoDB');
        
        await SystemKnowledge.deleteMany({});
        
        const data = [
            {
                topic: 'Cara Menghitung SHU',
                content: 'SHU (Sisa Hasil Usaha) dihitung berdasarkan dua komponen utama: Jasa Modal (dari total simpanan anggota) dan Jasa Usaha (dari total keaktifan transaksi anggota). Rumus: SHU Anggota = (Simpanan Anggota / Total Simpanan Koperasi * Alokasi Jasa Modal) + (Transaksi Anggota / Total Transaksi Koperasi * Alokasi Jasa Usaha).',
                keywords: ['shu', 'hitung', 'rumus', 'pembagian'],
                category: 'Accounting'
            },
            {
                topic: 'Pencatatan Agunan',
                content: 'Agunan adalah barang jaminan yang diserahkan anggota saat meminjam. Pastikan mengisi Nama Barang, Jenis (Sertifikat/BPKB/Emas), dan Estimasi Nilai. Status default adalah "Stored".',
                keywords: ['agunan', 'jaminan', 'pinjaman', 'aset'],
                category: 'Accounting'
            },
            {
                topic: 'Smart Search & Indexing',
                content: 'Sistem menggunakan database indexing pada kolom deskripsi dan ID Anggota untuk memastikan pencarian data sangat cepat meskipun transaksi mencapai ribuan baris.',
                keywords: ['search', 'indexing', 'cepat', 'cari'],
                category: 'System'
            },
            {
                topic: 'Machine Learning Insights',
                content: 'ML Dashboard memberikan prediksi risiko churn (pindah) anggota. Status "High Risk" berarti anggota tersebut sudah jarang menabung atau bertransaksi dalam 3 bulan terakhir.',
                keywords: ['ml', 'prediksi', 'risiko', 'churn'],
                category: 'ML'
            },
            {
                topic: 'Import Data Excel',
                content: 'Gunakan modul Import untuk menarik data dari file Excel resmi koperasi. Sistem akan otomatis memetakan kolom Tanggal, Uraian, Debit, dan Kredit ke database.',
                keywords: ['import', 'excel', 'upload', 'data'],
                category: 'System'
            },
            {
                topic: 'Tutorial: Buku Kas',
                content: 'Gunakan Halaman Buku Kas untuk melihat arus kas harian. Anda bisa memfilter berdasarkan bulan dan tahun, serta mencari transaksi tertentu menggunakan kolom search.',
                keywords: ['tutorial', 'buku kas', 'cara pakai'],
                category: 'Tutorial'
            }
        ];
        
        await SystemKnowledge.insertMany(data);
        console.log('Success: Seeded System Knowledge');
        process.exit();
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
