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
    EXPENSE: ['Biaya Listrik', 'Biaya Air', 'Gaji Karyawan', 'ATK', 'Konsumsi Rapat', 'Biaya Transport', 'Biaya Pemeliharaan'],
    SALES: ['Penjualan Sembako', 'Penjualan Pulsa', 'Penjualan Token', 'Jasa Fotocopy'],
    ASSETS: ['Motor', 'Sertifikat Tanah', 'BPKB Mobil', 'Laptop', 'Emas'],
    LOAN_PURPOSE: ['Modal Usaha', 'Biaya Pendidikan', 'Renovasi Rumah', 'Kebutuhan Mendadak']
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
    // Return YYYY-MM-DD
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
        let globalBalance = 0;
        
        // Track member savings balance for logic
        const memberBalances = {}; 
        members.forEach(m => memberBalances[m.id] = 0);

        // Loop January to December 2023
        for (let month = 0; month < 12; month++) {
            const monthName = new Date(2023, month, 1).toLocaleString('id-ID', { month: 'long' });
            console.log(`\n📅 Simulating ${monthName} 2023...`);

            // 1. Generate Expenses (~20)
            for (let i = 0; i < 20; i++) {
                const date = getRandomDate(2023, month);
                const item = randomItem(CATEGORIES.EXPENSE);
                const amount = randomInt(50000, 2000000); // 50k - 2jt
                
                // Expense Record
                await new Expense({
                    seq, date, category: 'Biaya',
                    item_name: item, quantity: 1, price: amount,
                    amount: amount, description: item,
                    categories: ['Biaya']
                }).save();

                // Transaction Record (Credit/Keluar)
                globalBalance -= amount;
                await new Transaction({
                    seq, date, description: item,
                    debit: 0, credit: amount, balance: globalBalance,
                    categories: ['Biaya']
                }).save();
                seq++;
            }

            // 2. Generate Sales (~20)
            for (let i = 0; i < 20; i++) {
                const date = getRandomDate(2023, month);
                const item = randomItem(CATEGORIES.SALES);
                const total = randomInt(10000, 500000); // 10k - 500k
                
                // Sales Record
                await new Sales({
                    seq, date, item_name: item,
                    quantity: 1, price: total, total: total,
                    buyer_name: 'Umum', categories: ['Penjualan']
                }).save();

                // Transaction Record (Debit/Masuk)
                globalBalance += total;
                await new Transaction({
                    seq, date, description: `Penjualan: ${item}`,
                    debit: total, credit: 0, balance: globalBalance,
                    categories: ['Penjualan']
                }).save();
                seq++;
            }

            // 3. Member Transactions
            // Randomly select 40% of members to be active this month
            const activeMembers = members.filter(() => Math.random() > 0.6);
            
            for (const member of activeMembers) {
                const date = getRandomDate(2023, month);
                const mName = member.nama_lengkap || `Member ${member.id}`;
                const mId = String(member.id);

                // A. Simpanan Wajib (Fixed)
                const wajib = 50000;
                let currentSavings = memberBalances[mId] || 0;
                currentSavings += wajib;
                memberBalances[mId] = currentSavings;

                await new Savings({
                    seq, date, memberId: mId, memberName: mName,
                    type: 'wajib', amount: wajib, total_savings: currentSavings
                }).save();

                globalBalance += wajib;
                await new Transaction({
                    seq, date, description: `Simpanan Wajib - ${mName}`,
                    debit: wajib, credit: 0, balance: globalBalance,
                    memberId: mId, categories: ['Simpan']
                }).save();
                seq++;

                // B. Simpanan Sukarela (Random)
                if (Math.random() > 0.3) {
                    const sukarela = randomInt(20000, 500000);
                    currentSavings += sukarela;
                    memberBalances[mId] = currentSavings;

                    await new Savings({
                        seq, date, memberId: mId, memberName: mName,
                        type: 'sukarela', amount: sukarela, total_savings: currentSavings
                    }).save();

                    globalBalance += sukarela;
                    await new Transaction({
                        seq, date, description: `Simpanan Sukarela - ${mName}`,
                        debit: sukarela, credit: 0, balance: globalBalance,
                        memberId: mId, categories: ['Simpan']
                    }).save();
                    seq++;
                }

                // C. Withdrawal (Pengambilan) - Small Chance
                if (Math.random() > 0.9) { // 10% chance
                    // Ensure they have balance or "bisa minus" as requested
                    const withdrawAmount = randomInt(50000, 300000);
                    currentSavings -= withdrawAmount;
                    memberBalances[mId] = currentSavings;

                    await new Savings({
                        seq, date, memberId: mId, memberName: mName,
                        type: 'pengambilan', amount: -withdrawAmount, // Negative to show withdrawal
                        total_savings: currentSavings
                    }).save();

                    globalBalance -= withdrawAmount;
                    await new Transaction({
                        seq, date, description: `Pengambilan Simpanan - ${mName}`,
                        debit: 0, credit: withdrawAmount, balance: globalBalance,
                        memberId: mId, categories: ['Ambil']
                    }).save();
                    seq++;
                }

                // D. Loan/Agunan Application - Very Small Chance
                if (Math.random() > 0.95) { // 5% chance
                    const asset = randomItem(CATEGORIES.ASSETS);
                    const purpose = randomItem(CATEGORIES.LOAN_PURPOSE);
                    const assetVal = randomInt(5000000, 20000000);
                    const loanAmount = Math.floor(assetVal * 0.7);

                    await new Agunan({
                        seq, memberId: mId, memberName: mName,
                        item_name: asset, item_type: 'Barang',
                        assetType: 'Bergerak', assetValue: assetVal,
                        estimated_value: assetVal,
                        status: Math.random() > 0.5 ? 'Active' : 'Approved',
                        received_date: date, date: date, application_date: date,
                        description: purpose, market_value: assetVal
                    }).save();

                    // If approved, create disbursement transaction
                    // Assuming "Active" means running loan ?? Let's assume 'Approved' means money out.
                    // Or let's make a new transaction specifically for Loan Disbursement
                    globalBalance -= loanAmount;
                    await new Transaction({
                        seq, date, description: `Pencairan Pinjaman - ${mName}`,
                        debit: 0, credit: loanAmount, balance: globalBalance,
                        memberId: mId, categories: ['Pinjam']
                    }).save();
                    seq++;
                    
                    // Generate some repayment (cicilan) + interest (Jasa) later in month or just once
                    // To help PHU, let's add an immediate "Biaya Administrasi"
                    const adminFee = randomInt(50000, 150000);
                    globalBalance += adminFee;
                    await new Transaction({
                        seq, date, description: `Admin Pinjaman - ${mName}`,
                        debit: adminFee, credit: 0, balance: globalBalance,
                        memberId: mId, categories: ['Pendapatan', 'Biaya Admin']
                    }).save();
                    seq++;
                }
            }
        }

        console.log('\n✅ Data Simulation Complete!');
        console.log(`   Final Balance: ${globalBalance.toLocaleString()}`);
        console.log(`   Total Transactions: ${seq - 1}`);

    } catch (err) {
        console.error('❌ Simulation Error:', err);
    } finally {
        await mongoose.disconnect();
        await mysqlConn.end();
    }
}

simulateData();
