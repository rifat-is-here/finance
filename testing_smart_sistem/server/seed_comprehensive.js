const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const { Transaction, Savings } = require('./models');

// Configuration
const MEMBER_COUNT = 20;
const TRANSACTIONS_JAN = 20;
const TRANSACTIONS_FEB = 20;

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative'
};

const SAMPLE_NAMES = [
    'Budi Santoso', 'Siti Aminah', 'Rudi Hermawan', 'Dewi Lestari', 'Agus Salim',
    'Ratna Sari', 'Eko Prasetyo', 'Sri Wahyuni', 'Joko Widodo', 'Megawati',
    'Susilo Bambang', 'Ani Yudhoyono', 'Abdurrahman Wahid', 'Sinta Nuriyah', 'BJ Habibie',
    'Ainun Habibie', 'Soeharto', 'Tien Soeharto', 'Soekarno', 'Fatmawati'
];

async function seedData() {
    let mongoConn = null;
    let mysqlConn = null;

    try {
        // 1. Connect Databases
        mongoConn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart');
        console.log('✅ MongoDB Connected');

        mysqlConn = await mysql.createConnection(DB_CONFIG);
        console.log('✅ MySQL Connected');

        // 2. Generate Members (MySQL)
        console.log('🌱 Seeding Members...');
        const createdMemberIds = [];

        // Check master data availability (Fallback defaults)
        const [jabatanRows] = await mysqlConn.query('SELECT kode FROM master_jabatan LIMIT 1');
        const [kelompokRows] = await mysqlConn.query('SELECT kode FROM master_kelompok LIMIT 1');
        const [wilayahRows] = await mysqlConn.query('SELECT kode FROM master_wilayah LIMIT 1');
        const [tempatRows] = await mysqlConn.query('SELECT kode FROM master_tempat_tinggal LIMIT 1');

        const k_jab = jabatanRows[0]?.kode || '01';
        const k_kel = kelompokRows[0]?.kode || '01';
        const k_wil = wilayahRows[0]?.kode || '01';
        const k_tempat = tempatRows[0]?.kode || '01';

        for (let i = 0; i < MEMBER_COUNT; i++) {
            const name = SAMPLE_NAMES[i] || `Anggota ${i + 1}`;
            const nik = `18010${Math.floor(1000000000 + Math.random() * 9000000000)}`;
            const phone = `0812${Math.floor(10000000 + Math.random() * 90000000)}`;
            
            // Get next sequence
            const [maxRows] = await mysqlConn.query(
                'SELECT MAX(nomor_urut) as max_urut FROM anggota WHERE kode_jabatan=? AND kode_kelompok=? AND kode_wilayah=? AND kode_tempat_tinggal=?',
                [k_jab, k_kel, k_wil, k_tempat]
            );
            const urut = (maxRows[0].max_urut || 0) + 1;

            await mysqlConn.execute(
                `INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [k_jab, k_kel, k_wil, k_tempat, urut, name, nik, phone]
            );

            // Construct ID String (assuming logic: jab.kel.wil.tempat.urut)
            const urutStr = String(urut).padStart(4, '0');
            const memberId = `${k_jab}.${k_kel}.${k_wil}.${k_tempat}.${urutStr}`;
            createdMemberIds.push({ id: memberId, name });
            console.log(`   + Member: ${name} (${memberId})`);
        }

        // 3. Generate Transactions (MongoDB)
        console.log('\n🌱 Seeding Transactions (Buku Kas)...');
        
        // Get last sequence in Mongo
        const lastTrans = await Transaction.findOne().sort({ seq: -1 });
        let currentSeq = (lastTrans?.seq || 0) + 1;

        const generateTx = async (month, year, count) => {
            for (let i = 0; i < count; i++) {
                const day = Math.floor(Math.random() * 28) + 1;
                const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                
                const isDebit = Math.random() > 0.3; // 70% chance of income (debit)
                const amount = Math.floor(Math.random() * 100) * 10000 + 50000; // Random amount
                
                const member = createdMemberIds[Math.floor(Math.random() * createdMemberIds.length)];
                
                let desc, categories;
                if (isDebit) {
                    desc = `Setoran Simpanan - ${member.name}`;
                    categories = ['Simpan', 'Kas Masuk'];
                } else {
                    desc = `Pembelian Pakan Ternak`;
                    categories = ['Belanja', 'Biaya'];
                }

                await new Transaction({
                    seq: currentSeq++,
                    date,
                    description: desc,
                    debit: isDebit ? amount : 0,
                    credit: isDebit ? 0 : amount,
                    memberId: isDebit ? member.id : null,
                    categories
                }).save();

                // Also save to Savings collection if it's a deposit
                if (isDebit) {
                    await new Savings({
                        seq: currentSeq,
                        memberId: member.id,
                        memberName: member.name,
                        date,
                        type: Math.random() > 0.5 ? 'Wajib' : 'Sukarela',
                        amount: amount,
                        total_savings: amount // Simplified, ideally running balance
                    }).save();
                }
            }
        };

        await generateTx(1, 2023, TRANSACTIONS_JAN); // JAN 2023
        console.log(`   + Generated ${TRANSACTIONS_JAN} transactions for JAN 2023`);

        await generateTx(2, 2023, TRANSACTIONS_FEB); // FEB 2023
        console.log(`   + Generated ${TRANSACTIONS_FEB} transactions for FEB 2023`);

        // Recalculate balances
        console.log('\n🔄 Recalculating Balances...');
        const allTx = await Transaction.find().sort({ date: 1, seq: 1 });
        let runningBalance = 0;
        for (const tx of allTx) {
            runningBalance = runningBalance + (tx.debit || 0) - (tx.credit || 0);
            tx.balance = runningBalance;
            await tx.save();
        }

        console.log(`\n✅ DONE! Total ${MEMBER_COUNT} members and ${TRANSACTIONS_JAN + TRANSACTIONS_FEB} transactions added.`);
        process.exit(0);

    } catch (err) {
        console.error('❌ Error:', err);
        process.exit(1);
    }
}

seedData();
