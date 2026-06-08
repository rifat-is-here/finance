const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const { Transaction, Agunan, Savings, Sales, Expense } = require('./models');
require('dotenv').config();

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative'
};

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart';

function randomDate(start, end) {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime())).toISOString().split('T')[0];
}

async function fixData() {
    let mysqlConn, mongoConn;
    try {
        console.log('🔧 Starting Data Fixer...');
        
        mysqlConn = await mysql.createConnection(DB_CONFIG);
        mongoConn = await mongoose.connect(MONGO_URI);
        
        // 1. Check existing counts
        const agunanCount = await Agunan.countDocuments();
        const txnCount = await Transaction.countDocuments();
        console.log(`Current Status: Agunan=${agunanCount}, Txn=${txnCount}`);

        // 2. Fetch Members
        const [members] = await mysqlConn.execute('SELECT nomor_anggota_string, nama_lengkap FROM anggota');
        
        // 3. Seed Agunan if empty
        if (agunanCount === 0) {
            console.log('🌱 Seeding Agunan...');
            const assetsBase = ['Sertifikat Tanah', 'BPKB Honda Scoopy', 'BPKB Toyota Avanza', 'Emas Batangan 5g', 'Laptop Macbook'];
            for (let i = 0; i < 30; i++) {
                const member = members[Math.floor(Math.random() * members.length)];
                const year = [2023, 2023, 2024][Math.floor(Math.random() * 3)];
                const date = randomDate(new Date(year, 0, 1), new Date(year, 11, 31));
                const assetType = i % 2 === 0 ? 'Sertifikat' : 'BPKB';
                const status = Math.random() > 0.8 ? 'Tertebus' : 'Stored';
                
                await new Agunan({
                    memberId: member.nomor_anggota_string,
                    memberName: member.nama_lengkap,
                    assetType: assetType,
                    assetValue: 15000000 * (Math.random() + 0.5),
                    market_value: 20000000 * (Math.random() + 0.5),
                    voluntary_savings_value: 500000,
                    application_date: date,
                    date: date,
                    description: `Jaminan ${assetsBase[Math.floor(Math.random() * assetsBase.length)]}`,
                    status: status
                }).save();
            }
            console.log('✅ Agunan populated.');
        }

        // 4. Seed 2024-2025 Transactions if missing
        // If we only have ~480, we likely only have 2023.
        if (txnCount < 1000) {
            console.log('🌱 Seeding 2024-2025 Transactions...');
            const years = [2024, 2025];
            let lastTxn = await Transaction.findOne().sort({ seq: -1 });
            let txnSeq = (lastTxn?.seq || 0) + 1;

            for (const year of years) {
                console.log(`Processing Year ${year}...`);
                for (let month = 0; month < 12; month++) {
                    const startDate = new Date(year, month, 1);
                    const endDate = new Date(year, month + 1, 0);

                    // A. Savings
                    for (let i = 0; i < 15; i++) {
                        const member = members[Math.floor(Math.random() * members.length)];
                        const date = randomDate(startDate, endDate);
                        const amount = 50000;
                        
                        await new Savings({ memberId: member.nomor_anggota_string, memberName: member.nama_lengkap, date, type: 'Wajib', amount }).save();
                        await new Transaction({ seq: txnSeq++, date, description: `Setoran Simpanan (Fix) - ${member.nama_lengkap}`, debit: amount, credit: 0, balance: 0, memberId: member.nomor_anggota_string, categories: ['Simpanan'] }).save();
                    }

                    // B. Sales
                    for (let i = 0; i < 10; i++) {
                        const date = randomDate(startDate, endDate);
                        const total = 500000 + Math.floor(Math.random() * 1000000);
                        await new Sales({ date, item_name: `Penjualan Toko (Fix)`, total, buyer_name: 'Umum' }).save();
                        await new Transaction({ seq: txnSeq++, date, description: `Penjualan Barang (Fix)`, debit: total, credit: 0, categories: ['Pendapatan', 'Penjualan'] }).save();
                    }
                }
            }
            console.log('✅ Transactions 2024-2025 populated.');
        }

        // 5. Recalculate Ledger
        console.log('📝 Fixing Ledger Balances...');
        const allTxns = await Transaction.find().sort({ seq: 1 });
        let runningBalance = 0;
        for (const t of allTxns) {
            runningBalance += (t.debit || 0) - (t.credit || 0);
            t.balance = runningBalance;
            await t.save();
        }

        // 6. Sync to MySQL (Append only new ones or Truncate/Load all? Truncate is safer for consistency)
        console.log('📤 Re-Syncing MySQL...');
        await mysqlConn.execute('TRUNCATE TABLE transaksi_harian');
        
        const BATCH = 500;
        const mysqlValues = allTxns.map(t => [
            t.date, t.description, t.debit || 0, t.credit || 0, t.balance || 0, t.memberId || null, t.categories?.[0] || 'Umum'
        ]);

        for (let i = 0; i < mysqlValues.length; i += BATCH) {
            const chunk = mysqlValues.slice(i, i + BATCH);
            const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(',');
            await mysqlConn.execute(
                `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES ${placeholders}`,
                chunk.flat()
            );
        }

        console.log('🎉 Fix Complete!');

    } catch (e) {
        console.error('❌ Error:', e);
    } finally {
        if(mongoConn) mongoose.disconnect();
        if(mysqlConn) mysqlConn.end();
    }
}

fixData();
