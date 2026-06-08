const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const { Transaction, Savings, Agunan, Expense, Sales } = require('./models');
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

async function seedData() {
    let mysqlConn, mongoConn;
    try {
        console.log('🌱 Starting Universal Seeder...');
        
        // 1. Connect
        mysqlConn = await mysql.createConnection(DB_CONFIG);
        mongoConn = await mongoose.connect(MONGO_URI);
        console.log('✅ Connected to databases.');

        // 2. Clear MongoDB
        await Transaction.deleteMany({});
        await Savings.deleteMany({});
        await Agunan.deleteMany({});
        await Expense.deleteMany({});
        await Sales.deleteMany({});
        console.log('🧹 MongoDB Collections Cleared.');

        // 3. Clear MySQL ML Table
        await mysqlConn.execute('TRUNCATE TABLE transaksi_harian');
        console.log('🧹 MySQL `transaksi_harian` Cleared.');

        // 4. Get Members from MySQL
        const [members] = await mysqlConn.execute('SELECT nomor_anggota_string, nama_lengkap FROM anggota');
        if (members.length === 0) {
            console.error('❌ No members found in MySQL! Please run MySQL seeder first.');
            return;
        }
        console.log(`👤 Found ${members.length} members.`);

        // 5. Seed Transactions, Savings, Assets (2023 - 2026)
        const years = [2023, 2024, 2025];
        let txnSeq = 1;
        
        const assetsBase = ['Sertifikat Tanah', 'BPKB Honda Scoopy', 'BPKB Toyota Avanza', 'Emas Batangan 5g', 'Laptop Macbook'];
        
        for (const year of years) {
            console.log(`📅 Seeding year ${year}...`);
            
            // Generate monthly transactions
            for (let month = 0; month < 12; month++) {
                // Determine date range for this month
                const startDate = new Date(year, month, 1);
                const endDate = new Date(year, month + 1, 0);

                // A. Random Savings (Simpanan)
                for (let i = 0; i < 20; i++) {
                    const member = members[Math.floor(Math.random() * members.length)];
                    const date = randomDate(startDate, endDate);
                    const amount = 50000 * Math.floor(Math.random() * 10 + 1); // 50k - 500k
                    
                    // Mongo Savings
                    await new Savings({
                        memberId: member.nomor_anggota_string,
                        memberName: member.nama_lengkap,
                        date: date,
                        type: 'Wajib',
                        amount: amount
                    }).save();

                    // Mongo Transaction
                    await new Transaction({
                        seq: txnSeq++,
                        date: date,
                        description: `Setoran Simpanan Wajib - ${member.nama_lengkap}`,
                        debit: amount,
                        credit: 0,
                        balance: 0, // Will act like it updates later
                        memberId: member.nomor_anggota_string,
                        categories: ['Simpanan']
                    }).save();
                }

                // B. Random Sales (Penjualan)
                for (let i = 0; i < 15; i++) {
                    const date = randomDate(startDate, endDate);
                    const total = 100000 * Math.floor(Math.random() * 50 + 1); // 100k - 5jt

                    // Mongo Sales
                    await new Sales({
                        date: date,
                        item_name: `Penjualan Barang Toko #${i}`,
                        total: total,
                        buyer_name: 'Pelanggan Umum'
                    }).save();

                    // Mongo Transaction
                    await new Transaction({
                        seq: txnSeq++,
                        date: date,
                        description: `Penjualan Toko #${i}`,
                        debit: total,
                        credit: 0,
                        categories: ['Pendapatan', 'Penjualan']
                    }).save();
                }

                // C. Random Expenses (Biaya)
                for (let i = 0; i < 5; i++) {
                    const date = randomDate(startDate, endDate);
                    const amount = 500000 * Math.floor(Math.random() * 10 + 1);

                    await new Expense({
                        date: date,
                        item_name: `Biaya Operasional - Item ${i}`,
                        amount: amount,
                        description: 'Belanja rutin bulan ini'
                    }).save();

                    await new Transaction({
                        seq: txnSeq++,
                        date: date,
                        description: `Biaya: Operasional Item ${i}`,
                        debit: 0,
                        credit: amount,
                        categories: ['Biaya']
                    }).save();
                }

                
            }
            // D. Random Assets (Agunan) - Once per year spread
            for (let i = 0; i < 10; i++) {
                const member = members[Math.floor(Math.random() * members.length)];
                const date = randomDate(new Date(year, 0, 1), new Date(year, 11, 31));
                const assetType = i % 2 === 0 ? 'Sertifikat' : 'BPKB';
                
                await new Agunan({
                    memberId: member.nomor_anggota_string,
                    memberName: member.nama_lengkap,
                    assetType: assetType,
                    assetValue: 15000000 * (Math.random() + 0.5), // ~15jt
                    market_value: 20000000 * (Math.random() + 0.5),
                    voluntary_savings_value: 500000,
                    application_date: date,
                    date: date,
                    description: `Jaminan ${assetBase[Math.floor(Math.random() * assetBase.length)]}`,
                    status: Math.random() > 0.8 ? 'Tertebus' : 'Stored'
                }).save();
            }
        }

        console.log('📝 Fixing Ledger Balances...');
        // Recalculate balances seq by seq
        const allTxns = await Transaction.find().sort({ seq: 1 });
        let runningBalance = 0;
        for (const t of allTxns) {
            runningBalance += (t.debit || 0) - (t.credit || 0);
            t.balance = runningBalance;
            await t.save();
        }
        console.log('✅ Ledger Balances Fixed.');

        // 6. Final Sync to MySQL
        console.log('📤 Syncing normalized data to MySQL...');
        const mysqlValues = allTxns.map(t => [
            t.date,
            t.description,
            t.debit || 0,
            t.credit || 0,
            t.balance || 0,
            t.memberId || null,
            t.categories?.[0] || 'Umum'
        ]);
        
        // Batch Insert
        const BATCH = 500;
        for (let i = 0; i < mysqlValues.length; i += BATCH) {
            const chunk = mysqlValues.slice(i, i + BATCH);
            const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(',');
            const flat = chunk.flat();
            await mysqlConn.execute(
                `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES ${placeholders}`,
                flat
            );
        }
        
        console.log('🎉 SEEDING COMPLETE! Everything is populated and synced.');

    } catch (e) {
        console.error('❌ Seeder Error:', e);
    } finally {
        if(mongoConn) mongoose.disconnect();
        if(mysqlConn) mysqlConn.end();
    }
}

seedData();
