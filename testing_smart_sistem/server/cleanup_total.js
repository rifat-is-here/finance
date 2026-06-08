const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const { Savings } = require('./models');
require('dotenv').config();

async function cleanupTotal() {
    let connection;
    try {
        console.log('🧹 MEMBERSIHKAN MEMBER DAN SIMPANAN (TOTAL RESET)...');

        // 1. Mongo (Savings)
        await mongoose.connect(process.env.MONGO_URI);
        const delSavings = await Savings.deleteMany({});
        console.log(`✅ Simpanan Dihapus: ${delSavings.deletedCount} data.`);

        // 2. MySQL (Members)
        connection = await mysql.createConnection({
            host: 'localhost', user: 'root', password: '', database: 'kpt_cooperative'
        });
        
        // Hapus member tapi JANGAN hapus Master Data (Jabatan, Kelompok, dll)
        await connection.query('DELETE FROM anggota');
        await connection.query('ALTER TABLE anggota AUTO_INCREMENT = 1');
        console.log('✅ Anggota Dihapus (Tabel Kosong).');

        console.log('\n✨ Database Bersih. Siap untuk Input Manual/Testing.');
        process.exit(0);

    } catch (e) {
        console.error('❌ Error:', e);
        process.exit(1);
    } finally {
        if (connection) await connection.end();
    }
}

cleanupTotal();
