/**
 * ============================================
 * SMART DATABASE CLEANUP SCRIPT
 * Clears transactional data but PRESERVES ML Knowledge
 * ML learns from patterns - we keep the brain!
 * ============================================
 */

const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

// MongoDB Models
const Transaction = require('./models').Transaction;
const Savings = require('./models').Savings;
const Agunan = require('./models').Agunan;
const MLKnowledge = require('./models_ml').MLKnowledge;

// MySQL Connection
const dbPool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative',
    waitForConnections: true,
    connectionLimit: 10
});

async function cleanupMongoDB() {
    console.log('🗑️  Cleaning MongoDB (Preserving ML Knowledge)...');
    
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart');
        
        // IMPORTANT: Only drop transactional collections
        // DO NOT drop ml_knowledge - it contains learned patterns!
        const collectionsToClean = ['transactions', 'savings', 'agunan'];
        
        for (const collectionName of collectionsToClean) {
            try {
                await mongoose.connection.db.dropCollection(collectionName);
                console.log(`   ✅ Dropped collection: ${collectionName}`);
            } catch (err) {
                if (err.code === 26) {
                    console.log(`   ⚠️  Collection ${collectionName} doesn't exist, skipping...`);
                } else {
                    throw err;
                }
            }
        }
        
        // Check ML Knowledge
        const mlCount = await MLKnowledge.countDocuments();
        console.log(`   🧠 ML Knowledge preserved: ${mlCount} models`);
        
        // Recreate collections with indexes
        console.log('\n📊 Creating fresh collections with indexes...');
        
        // Create indexes for fast search
        await Transaction.createIndexes();
        await Savings.createIndexes();
        await Agunan.createIndexes();
        
        console.log('   ✅ All indexes created successfully');
        
    } catch (err) {
        console.error('❌ MongoDB cleanup error:', err.message);
        throw err;
    }
}

async function cleanupMySQL() {
    console.log('\n🗑️  Cleaning MySQL...');
    
    try {
        // Truncate all tables
        const tables = [
            'anggota',
            'master_jabatan',
            'master_kelompok',
            'master_wilayah',
            'master_tempat_tinggal'
        ];
        
        // Disable foreign key checks
        await dbPool.query('SET FOREIGN_KEY_CHECKS = 0');
        
        for (const table of tables) {
            try {
                await dbPool.query(`TRUNCATE TABLE ${table}`);
                console.log(`   ✅ Truncated table: ${table}`);
            } catch (err) {
                console.log(`   ⚠️  Table ${table} error: ${err.message}`);
            }
        }
        
        // Re-enable foreign key checks
        await dbPool.query('SET FOREIGN_KEY_CHECKS = 1');
        
        console.log('   ✅ All tables cleaned successfully');
        
    } catch (err) {
        console.error('❌ MySQL cleanup error:', err.message);
        throw err;
    }
}

async function setupMasterData() {
    console.log('\n📝 Setting up master data...');
    
    try {
        // Insert default master data
        const masterData = {
            jabatan: [
                { kode: 'A', nama_jabatan: 'Ketua' },
                { kode: 'B', nama_jabatan: 'Sekretaris' },
                { kode: 'C', nama_jabatan: 'Bendahara' },
                { kode: 'D', nama_jabatan: 'Anggota' }
            ],
            kelompok: [
                { kode: '1', nama_kelompok: 'Kelompok 1' },
                { kode: '2', nama_kelompok: 'Kelompok 2' },
                { kode: '3', nama_kelompok: 'Kelompok 3' }
            ],
            wilayah: [
                { kode: 'A', nama_wilayah: 'Jakarta' },
                { kode: 'B', nama_wilayah: 'Bogor' },
                { kode: 'C', nama_wilayah: 'Depok' },
                { kode: 'D', nama_wilayah: 'Tangerang' },
                { kode: 'E', nama_wilayah: 'Bekasi' }
            ],
            tempat_tinggal: [
                { kode: '1', nama_tempat: 'Rumah Sendiri' },
                { kode: '2', nama_tempat: 'Rumah Orang Tua' },
                { kode: '3', nama_tempat: 'Rumah Sewa' },
                { kode: '4', nama_tempat: 'Rumah Dinas' }
            ]
        };
        
        // Insert jabatan
        for (const item of masterData.jabatan) {
            await dbPool.query(
                'INSERT INTO master_jabatan (kode, nama_jabatan) VALUES (?, ?)',
                [item.kode, item.nama_jabatan]
            );
        }
        console.log('   ✅ Master Jabatan inserted');
        
        // Insert kelompok
        for (const item of masterData.kelompok) {
            await dbPool.query(
                'INSERT INTO master_kelompok (kode, nama_kelompok) VALUES (?, ?)',
                [item.kode, item.nama_kelompok]
            );
        }
        console.log('   ✅ Master Kelompok inserted');
        
        // Insert wilayah
        for (const item of masterData.wilayah) {
            await dbPool.query(
                'INSERT INTO master_wilayah (kode, nama_wilayah) VALUES (?, ?)',
                [item.kode, item.nama_wilayah]
            );
        }
        console.log('   ✅ Master Wilayah inserted');
        
        // Insert tempat tinggal
        for (const item of masterData.tempat_tinggal) {
            await dbPool.query(
                'INSERT INTO master_tempat_tinggal (kode, nama_tempat) VALUES (?, ?)',
                [item.kode, item.nama_tempat]
            );
        }
        console.log('   ✅ Master Tempat Tinggal inserted');
        
    } catch (err) {
        console.error('❌ Master data setup error:', err.message);
        throw err;
    }
}

async function main() {
    console.log('╔═══════════════════════════════════════════════════════════╗');
    console.log('║                                                           ║');
    console.log('║   🧹 SMART DATABASE CLEANUP                              ║');
    console.log('║   Clears data but preserves ML Knowledge                 ║');
    console.log('║                                                           ║');
    console.log('╚═══════════════════════════════════════════════════════════╝\n');
    
    console.log('⚠️  WARNING: This will DELETE transactional data!');
    console.log('✅ ML Knowledge will be PRESERVED (brain stays intact)\n');
    
    try {
        // Cleanup
        await cleanupMongoDB();
        await cleanupMySQL();
        
        // Setup fresh master data
        await setupMasterData();
        
        console.log('\n╔═══════════════════════════════════════════════════════════╗');
        console.log('║                                                           ║');
        console.log('║   ✅ CLEANUP COMPLETED SUCCESSFULLY!                     ║');
        console.log('║                                                           ║');
        console.log('║   📊 Transactional data: CLEARED                         ║');
        console.log('║   🧠 ML Knowledge: PRESERVED                             ║');
        console.log('║   📝 Master data: READY                                  ║');
        console.log('║                                                           ║');
        console.log('║   Ready for fresh data import!                           ║');
        console.log('║                                                           ║');
        console.log('╚═══════════════════════════════════════════════════════════╝\n');
        
    } catch (err) {
        console.error('\n❌ Cleanup failed:', err.message);
        process.exit(1);
    } finally {
        await mongoose.disconnect();
        await dbPool.end();
        process.exit(0);
    }
}

// Run cleanup
main();
