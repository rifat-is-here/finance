const xlsx = require('xlsx');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');

dotenv.config();

// CONFIGURATION
const EXCEL_FILENAME = 'DATA_KEUANGAN.xlsx';
const DB_URI = process.env.MONGO_URI;

// SCHEMA MONGODB (Harus sama dengan di index.js)
const TransactionSchema = new mongoose.Schema({
  date: String,
  description: String,
  debit: Number,
  credit: Number,
  balance: Number
});

const Transaction = mongoose.model('Transaction', TransactionSchema);

async function importTransactions() {
    console.log("🚀 Starting Import Transactions...");

    // 1. Baca File Excel
    const filePath = path.join(__dirname, EXCEL_FILENAME);
    if (!fs.existsSync(filePath)) {
        console.error(`❌ File ${EXCEL_FILENAME} tidak ditemukan di folder server.`);
        return;
    }

    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0]; // Ambil Sheet Pertama
    const sheet = workbook.Sheets[sheetName];
    
    // Convert ke JSON
    const rawData = xlsx.utils.sheet_to_json(sheet);
    console.log(`📄 Found ${rawData.length} rows in sheet "${sheetName}"`);

    // 2. Konek MongoDB
    await mongoose.connect(DB_URI);
    console.log("✅ MongoDB Connected");

    // 3. Mapping Data (Cerdas mapping kolom)
    const transactions = rawData.map(row => {
        // Coba cari kolom yang mirip-mirip namanya (Case Insensitive)
        const keys = Object.keys(row);
        const findKey = (name) => keys.find(k => k.toLowerCase().includes(name));

        const date = row[findKey('tgl')] || row[findKey('date')] || new Date().toISOString().split('T')[0];
        const desc = row[findKey('uraian')] || row[findKey('keterangan')] || row[findKey('desc')] || 'Transaksi Import';
        
        let debit = row[findKey('debet')] || row[findKey('debit')] || row[findKey('masuk')] || 0;
        let credit = row[findKey('kredit')] || row[findKey('credit')] || row[findKey('keluar')] || 0;
        let balance = row[findKey('saldo')] || row[findKey('balance')] || 0;

        // Bersihkan format uang (misal "Rp 10.000" jadi 10000)
        const cleanNum = (val) => {
            if (typeof val === 'number') return val;
            if (typeof val === 'string') return parseFloat(val.replace(/[^0-9.-]+/g,"")) || 0;
            return 0;
        };

        return {
            date: String(date),
            description: String(desc),
            debit: cleanNum(debit),
            credit: cleanNum(credit),
            balance: cleanNum(balance)
        };
    });

    // 4. Insert ke Database
    if (transactions.length > 0) {
        // Opsi: Hapus data lama dulu atau tumpuk? (Kita tumpuk/append saja biar aman)
        // await Transaction.deleteMany({}); // Uncomment kalau mau hapus data lama
        
        await Transaction.insertMany(transactions);
        console.log(`🎉 Berhasil import ${transactions.length} transaksi ke MongoDB!`);
    } else {
        console.log("⚠️ Tidak ada data valid yang bisa diimport.");
    }

    mongoose.connection.close();
}

importTransactions();
