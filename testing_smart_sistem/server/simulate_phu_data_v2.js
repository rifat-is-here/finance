const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const { Transaction, Savings, Agunan, Expense, Sales, ChatHistory } = require('./models');
require('dotenv').config();

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative'
};

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart';

const CATEGORIES = {
    EXPENSE: [
        'Biaya Listrik', 'Biaya Air', 'Gaji Pengelola', 'ATK', 'Konsumsi Rapat', 
        'Transportasi', 'Perawatan Aset', 'Biaya Internet', 'Biaya Sewa', 'Tunjangan HR'
    ],
    SALES: [
        'Penjualan Sembako', 'Penjualan Pulsa', 'Penjualan Token', 'Jasa Fotocopy',
        'Penjualan Minuman', 'Penjualan Makanan Ringan'
    ],
    ASSETS: [
        'Motor Honda Beat', 'Sertifikat Tanah 100m', 'BPKB Mobil Avanza', 
        'Laptop Asus', 'Emas Antam 10g', 'SKP PNS'
    ]
};

async function connectDB() {
    await mongoose.connect(MONGO_URI);
    console.log('✅ MongoDB Connected');
    const connection = await mysql.createConnection(DB_CONFIG);
    console.log('✅ MySQL Connected');
    return connection;
}

async function clearOperationalData() {
    console.log('🧹 Clearing Operational Data...');
    await Transaction.deleteMany({});
    await Savings.deleteMany({});
    await Agunan.deleteMany({});
    await Expense.deleteMany({});
    await Sales.deleteMany({});
    await ChatHistory.deleteMany({});
    console.log('✅ Operational Data Cleared');
}

async function getMembers(mysqlConn) {
    const [rows] = await mysqlConn.execute('SELECT * FROM anggota');
    console.log(`👥 Found ${rows.length} members in Master Data`);
    return rows;
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function getRandomDate(year, month) {
    // Month is 0-11
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const day = randomInt(1, daysInMonth);
    const date = new Date(year, month, day);
    return date.toISOString().split('T')[0];
}

async function simulateData() {
    const mysqlConn = await connectDB();
    
    try {
        await clearOperationalData();
        const members = await getMembers(mysqlConn);

        if (members.length === 0) {
            console.log('⚠️ No members found in MySQL. Please seed master data first.');
            return;
        }

        let seq = 1;
        let globalBalance = 10000000; // Saldo Awal 10jt
        
        // Initial Capital Injection (Saldo Awal)
        await new Transaction({
            seq: seq++, date: '2023-01-01', description: 'Saldo Awal Tahun 2023',
            debit: 10000000, credit: 0, balance: globalBalance, categories: ['Modal']
        }).save();

        const memberSavings = {};
        members.forEach(m => memberSavings[m.nomor_anggota_string] = 0);

        // Loop January to December 2023
        for (let month = 0; month < 12; month++) {
            const monthName = new Date(2023, month, 1).toLocaleString('id-ID', { month: 'long' });
            console.log(`\n📅 Simulating ${monthName} 2023...`);
            
            // 1. EXPENSES (Biaya Operasional)
            // Make sure June has a "largest expense" for the AI test
            const expenseCount = randomInt(15, 25);
            for (let i = 0; i < expenseCount; i++) {
                const date = getRandomDate(2023, month);
                let item = randomItem(CATEGORIES.EXPENSE);
                let amount = randomInt(100000, 1500000);

                // Specific Scenario: June (Month 5) - Giant Expense
                if (month === 5 && i === 0) {
                    item = 'Renovasi Gedung Koperasi';
                    amount = 15000000; // Big amount
                }

                await new Expense({
                    seq, date, category: 'Biaya',
                    item_name: item, quantity: 1, price: amount,
                    amount: amount, description: item,
                    categories: ['Biaya']
                }).save();

                globalBalance -= amount;
                await new Transaction({
                    seq, date, description: item,
                    debit: 0, credit: amount, balance: globalBalance,
                    categories: ['Biaya']
                }).save();
                seq++;
            }

            // 2. SALES (Penjualan Unit Usaha)
            const salesCount = randomInt(20, 40);
            for (let i = 0; i < salesCount; i++) {
                const date = getRandomDate(2023, month);
                const item = randomItem(CATEGORIES.SALES);
                const total = randomInt(15000, 300000);
                
                await new Sales({
                    seq, date, item_name: item,
                    quantity: 1, price: total, total: total,
                    buyer_name: 'Umum', categories: ['Penjualan']
                }).save();

                globalBalance += total;
                await new Transaction({
                    seq, date, description: `Penjualan: ${item}`,
                    debit: total, credit: 0, balance: globalBalance,
                    categories: ['Penjualan', 'Pendapatan']
                }).save();
                seq++;
            }

            // 3. MEMBER ACTIVITIES (Savings & Loans)
            // Filter inactive members? No, let's make most active
            const activeMembers = members.filter(() => Math.random() > 0.2); // 80% active
            
            for (const member of activeMembers) {
                const date = getRandomDate(2023, month);
                const mName = member.nama_lengkap;
                const mId = member.nomor_anggota_string; // Strictly use string ID

                // A. Simpanan Wajib (Monthly Routine)
                const wajib = 50000;
                memberSavings[mId] += wajib;
                
                await new Savings({
                    seq, date, memberId: mId, memberName: mName,
                    type: 'wajib', amount: wajib,
                    total_savings: memberSavings[mId]
                }).save();

                globalBalance += wajib;
                await new Transaction({
                    seq, date, description: `Setoran Wajib - ${mName}`,
                    debit: wajib, credit: 0, balance: globalBalance,
                    memberId: mId, categories: ['Simpan']
                }).save();
                seq++;

                // B. Simpanan Sukarela (Frequent)
                if (Math.random() > 0.4) {
                    const sukarela = randomInt(20000, 1000000);
                    memberSavings[mId] += sukarela;

                    await new Savings({
                        seq, date, memberId: mId, memberName: mName,
                        type: 'sukarela', amount: sukarela, 
                        total_savings: memberSavings[mId]
                    }).save();

                    globalBalance += sukarela;
                    await new Transaction({
                        seq, date, description: `Setoran Sukarela - ${mName}`,
                        debit: sukarela, credit: 0, balance: globalBalance,
                        memberId: mId, categories: ['Simpan']
                    }).save();
                    seq++;
                }

                // C. Pinjaman/Agunan (High Activity requested)
                if (Math.random() > 0.85) { // 15% chance per month per member
                    const amount = randomInt(2000000, 10000000);
                    const asset = randomItem(CATEGORIES.ASSETS);
                    const adminFee = amount * 0.05; // 5% fee revenue

                    await new Agunan({
                        seq, memberId: mId, memberName: mName,
                        item_name: asset, item_type: 'Barang',
                        assetType: 'Bergerak', assetValue: amount * 1.5,
                        estimated_value: amount * 1.2,
                        status: 'Approved',
                        received_date: date, date: date, application_date: date,
                        description: 'Modal Usaha', market_value: amount * 1.5
                    }).save();

                    // Disbursement (Money OUT)
                    globalBalance -= amount;
                    await new Transaction({
                        seq, date, description: `Pencairan Pinjaman ${mName}`,
                        debit: 0, credit: amount, balance: globalBalance,
                        memberId: mId, categories: ['Pinjam', 'Piutang']
                    }).save();
                    seq++;

                    // Admin Fee Income (Money IN)
                    globalBalance += adminFee;
                    await new Transaction({
                        seq, date, description: `Admin Pinjaman ${mName}`,
                        debit: adminFee, credit: 0, balance: globalBalance,
                        memberId: mId, categories: ['Pendapatan', 'Jasa']
                    }).save();
                    seq++;
                }
            }
        }

        console.log('\n✅ Data Simulation Complete!');
        console.log(`   Final Balance: ${globalBalance.toLocaleString()}`);

    } catch (err) {
        console.error('❌ Simulation Error:', err);
    } finally {
        await mongoose.disconnect();
        await mysqlConn.end();
    }
}

simulateData();
