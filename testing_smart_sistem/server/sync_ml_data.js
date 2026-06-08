const mysql = require('mysql2/promise');
const mongoose = require('mongoose');
const { Transaction } = require('./models');
require('dotenv').config();

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative'
};

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart';

async function syncToMySQL() {
    let mongoConn, mysqlConn;
    try {
        console.log('🔄 Connecting to databases...');
        mongoConn = await mongoose.connect(MONGO_URI);
        mysqlConn = await mysql.createConnection(DB_CONFIG);
        console.log('✅ Connected.');

        // 1. Create Table if not exists
        console.log('🛠️ Creating MySQL table `transaksi_harian`...');
        await mysqlConn.execute(`
            CREATE TABLE IF NOT EXISTS transaksi_harian (
                id INT AUTO_INCREMENT PRIMARY KEY,
                tanggal DATE,
                keterangan TEXT,
                debit DECIMAL(15, 2),
                kredit DECIMAL(15, 2),
                saldo DECIMAL(15, 2),
                id_anggota VARCHAR(50) NULL,
                kategori VARCHAR(50),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX (tanggal),
                INDEX (id_anggota)
            )
        `);
        console.log('✅ Table ready.');

        // 2. Clear old data (optional, but good for full sync)
        await mysqlConn.execute('TRUNCATE TABLE transaksi_harian');
        console.log('🧹 Old MySQL data cleared.');

        // 3. Fetch from MongoDB
        console.log('📥 Fetching Mongo transactions...');
        const docs = await Transaction.find().sort({ seq: 1 });
        console.log(`📊 Found ${docs.length} transactions.`);

        // 4. Insert into MySQL (Batching)
        console.log('📤 Inserting into MySQL...');
        const batchSize = 100;
        for (let i = 0; i < docs.length; i += batchSize) {
            const batch = docs.slice(i, i + batchSize);
            const values = batch.map(d => [
                d.date,
                d.description,
                d.debit || 0,
                d.credit || 0,
                d.balance || 0,
                d.memberId || null,
                d.categories && d.categories.length > 0 ? d.categories[0] : 'Umum'
            ]);

            // Construct query
            const placeholders = values.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(',');
            const flatValues = values.flat();
            
            await mysqlConn.execute(
                `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES ${placeholders}`,
                flatValues
            );
            process.stdout.write(`\r✅ Synced ${Math.min(i + batchSize, docs.length)} / ${docs.length}`);
        }

        console.log('\n✅ Full Synchronization Complete!');

    } catch (err) {
        console.error('❌ Sync Error:', err);
    } finally {
        if (mongoConn) mongoose.disconnect();
        if (mysqlConn) mysqlConn.end();
    }
}

syncToMySQL();
