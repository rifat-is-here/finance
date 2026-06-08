const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load env
dotenv.config({ path: path.join(__dirname, '.env') });

// Define Models (Copy from models.js to avoid requiring the whole file if it has side effects)
const transactionSchema = new mongoose.Schema({
    seq: Number,
    date: String,
    description: String,
    debit: { type: Number, default: 0 },
    credit: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    memberId: String, 
    category: String  
}, { timestamps: true });

const savingsSchema = new mongoose.Schema({
    seq: Number,
    memberId: String, 
    date: String,
    type: String, // Pokok, Wajib, Sukarela
    amount: Number
}, { timestamps: true });

const expenseSchema = new mongoose.Schema({
    seq: Number,
    date: String,
    item_name: String,
    category: String, // 'Biaya' or 'Aset'
    amount: Number,
    description: String
}, { timestamps: true });

const salesSchema = new mongoose.Schema({
    seq: Number,
    date: String,
    item_name: String,
    category: String,
    quantity: Number,
    price: Number,
    total: Number,
    buyer_name: String // Optional
}, { timestamps: true });

const agunanSchema = new mongoose.Schema({
    seq: Number,
    memberId: String,
    memberName: String,
    assetType: String,
    description: String,
    date: String, // Received date
    application_date: String, // Added field
    assetValue: Number, // Taksiran
    market_value: Number, // Nilai Pasar
    voluntary_savings_value: Number, // Simpanan Sukarela blocked
    status: { type: String, default: 'Active' },
    imagePath: String
}, { timestamps: true });

const Transaction = mongoose.model('Transaction', transactionSchema);
const Savings = mongoose.model('Savings', savingsSchema);
const Expense = mongoose.model('Expense', expenseSchema);
const Sales = mongoose.model('Sales', salesSchema);
const Agunan = mongoose.model('Agunan', agunanSchema);

async function main() {
    console.log("🚀 Starting Full System Reset & Seed...");

    // 1. Connect MongoDB
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart');
        console.log("✅ MongoDB Connected");
    } catch (err) {
        console.error("❌ MongoDB Connection Error:", err);
        process.exit(1);
    }

    // 2. Connect MySQL (for Members)
    let dbPool;
    try {
        dbPool = mysql.createPool({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'kpt_cooperative'
        });
        console.log("✅ MySQL Connected");
    } catch (err) {
        console.error("❌ MySQL Connection Error:", err);
        process.exit(1);
    }

    // 3. Clear Data (Except Members)
    console.log("🧹 Clearing Database (Transactions, Savings, Expenses, Sales, Agunan)...");
    await Transaction.deleteMany({});
    await Savings.deleteMany({});
    await Expense.deleteMany({});
    await Sales.deleteMany({});
    await Agunan.deleteMany({});
    console.log("✅ Database Cleared.");

    // 4. Fetch Members
    const [members] = await dbPool.query("SELECT nomor_anggota_string, nama_lengkap FROM anggota");
    if (members.length === 0) {
        console.error("❌ No members found in MySQL! Cannot seed data linked to members.");
        process.exit(1);
    }
    console.log(`ℹ️ Found ${members.length} members to link data to.`);

    // 5. Seed Data functions
    const getRandomMember = () => members[Math.floor(Math.random() * members.length)];
    const getRandomDate = (month) => {
        // month is 0 for Jan, 1 for Feb
        const day = Math.floor(Math.random() * 28) + 1;
        const d = new Date(2023, month, day);
        return d.toISOString().split('T')[0];
    };

    // --- SEED SAVINGS ---
    console.log("🌱 Seeding Savings (20 Jan, 20 Feb)...");
    const savingsData = [];
    let seq = 1;
    
    // Jan
    for (let i = 0; i < 20; i++) {
        const m = getRandomMember();
        savingsData.push({
            seq: seq++,
            memberId: m.nomor_anggota_string,
            date: getRandomDate(0), // Jan
            type: Math.random() > 0.5 ? 'Wajib' : 'Sukarela',
            amount: (Math.floor(Math.random() * 10) + 1) * 10000 // 10k - 100k
        });
    }
    // Feb
    for (let i = 0; i < 20; i++) {
        const m = getRandomMember();
        savingsData.push({
            seq: seq++,
            memberId: m.nomor_anggota_string,
            date: getRandomDate(1), // Feb
            type: Math.random() > 0.5 ? 'Wajib' : 'Sukarela',
            amount: (Math.floor(Math.random() * 10) + 1) * 10000
        });
    }
    await Savings.insertMany(savingsData);

    // --- SEED TRANSACTIONS ---
    console.log("🌱 Seeding Transactions (20 Jan, 20 Feb)...");
    const transData = [];
    seq = 1;

    // Use a running balance calculation for realism
    // BUT we will run `syncBalances` logic at the end or let the server handle it? 
    // We'll calculate it roughly here.
    
    const generateTrans = (month) => {
        for (let i = 0; i < 20; i++) {
            const isDebit = Math.random() > 0.4; // 60% chances of income
            const amount = (Math.floor(Math.random() * 50) + 1) * 10000; // 10k - 500k
            transData.push({
                seq: seq++,
                date: getRandomDate(month),
                description: isDebit ? `Pemasukan Operasional #${i}` : `Pengeluaran Rutin #${i}`,
                debit: isDebit ? amount : 0,
                credit: isDebit ? 0 : amount,
                balance: 0, // Will fix later
                category: 'Umum'
            });
        }
    };
    generateTrans(0);
    generateTrans(1);
    
    // Fix balances (sort by date then seq) -- actually just seq since we inserted in order? 
    // No, dates are random. Let's insert first, then use the repair logic.
    await Transaction.insertMany(transData);


    // --- SEED EXPENSES ---
    console.log("🌱 Seeding Expenses (20 Jan, 20 Feb)...");
    const expenseData = [];
    seq = 1;
    const expenseItems = ['Listrik', 'Air', 'ATK', 'Snack Rapat', 'Maintenance', 'Transport'];
    
    const generateExp = (month) => {
        for (let i = 0; i < 20; i++) {
            expenseData.push({
                seq: seq++,
                date: getRandomDate(month),
                item_name: expenseItems[Math.floor(Math.random() * expenseItems.length)],
                category: 'Biaya',
                amount: (Math.floor(Math.random() * 20) + 5) * 10000,
                description: 'Operasional Kantor'
            });
        }
    };
    generateExp(0);
    generateExp(1);
    await Expense.insertMany(expenseData);

    // --- SEED SALES ---
    console.log("🌱 Seeding Sales (20 Jan, 20 Feb)...");
    const salesData = [];
    seq = 1;
    const products = [
        { name: 'Beras 5kg', price: 65000 },
        { name: 'Gula 1kg', price: 15000 },
        { name: 'Minyak 1L', price: 18000 },
        { name: 'Indomie Dus', price: 110000 }
    ];
    
    const generateSales = (month) => {
        for (let i = 0; i < 20; i++) {
            const prod = products[Math.floor(Math.random() * products.length)];
            const qty = Math.floor(Math.random() * 5) + 1;
            salesData.push({
                seq: seq++,
                date: getRandomDate(month),
                item_name: prod.name,
                category: 'Sembako',
                quantity: qty,
                price: prod.price,
                total: qty * prod.price
            });
        }
    };
    generateSales(0);
    generateSales(1);
    await Sales.insertMany(salesData);

    // --- SEED AGUNAN ---
    console.log("🌱 Seeding Agunan (20 Jan, 20 Feb)...");
    const agunanData = [];
    seq = 1;
    const assetTypes = ['Sertifikat Tanah', 'BPKB Motor', 'BPKB Mobil', 'SK PNS', 'Perhiasan Emas'];

    const generateAgunan = (month) => {
        for (let i = 0; i < 20; i++) {
            const m = getRandomMember();
            const date = getRandomDate(month);
            agunanData.push({
                seq: seq++,
                memberId: m.nomor_anggota_string,
                memberName: m.nama_lengkap,
                assetType: assetTypes[Math.floor(Math.random() * assetTypes.length)],
                description: `Jaminan Pinjaman #${i+1}`,
                date: date,
                application_date: date,
                assetValue: (Math.floor(Math.random() * 50) + 10) * 1000000, // 10jt - 60jt
                market_value: (Math.floor(Math.random() * 60) + 10) * 1000000,
                voluntary_savings_value: 0,
                status: 'Active'
            });
        }
    };
    generateAgunan(0);
    generateAgunan(1);
    await Agunan.insertMany(agunanData);

    // --- REPAIR SEQUENCES & BALANCES ---
    console.log("🔧 Repairing Sequences & Calculating Balances...");
    
    // 1. Repair Transaction Sequence & Balance
    const allTrans = await Transaction.find().sort({ date: 1, _id: 1 });
    let currentBal = 0;
    let tSeq = 1;
    for (const t of allTrans) {
        t.seq = tSeq++;
        currentBal = currentBal + t.debit - t.credit;
        t.balance = currentBal;
        await t.save();
    }

    // 2. Repair Savings Sequence
    const allSavings = await Savings.find().sort({ date: 1, _id: 1 });
    let sSeq = 1;
    for (const s of allSavings) {
        s.seq = sSeq++;
        await s.save();
    }

    // 3. Repair Expenses
    const allExp = await Expense.find().sort({ date: 1, _id: 1 });
    let eSeq = 1;
    for (const e of allExp) {
        e.seq = eSeq++;
        await e.save();
    }

    // 4. Repair Sales
    const allSales = await Sales.find().sort({ date: 1, _id: 1 });
    let saSeq = 1;
    for (const s of allSales) {
        s.seq = saSeq++;
        await s.save();
    }

    console.log("✅ Data Seeding & Logic Checks Complete!");
    console.log("✨ Summary:");
    console.log(`- Savings: ${allSavings.length}`);
    console.log(`- Transactions: ${allTrans.length}`);
    console.log(`- Expenses: ${allExp.length}`);
    console.log(`- Sales: ${allSales.length}`);
    
    process.exit(0);
}

main();
