const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const transactionSchema = new mongoose.Schema({
    seq: Number,
    date: String,
    description: String,
    debit: { type: Number, default: 0 },
    credit: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    memberId: String,
    categories: [String]
}, { timestamps: true });

const Transaction = mongoose.model('Transaction', transactionSchema);

const testData = [
    {
        date: '2023-02-05',
        description: 'Setoran Simpanan Wajib - Anggota 001',
        debit: 500000,
        credit: 0,
        memberId: '001',
        categories: ['Simpan']
    },
    {
        date: '2023-02-10',
        description: 'Pembelian ATK Kantor',
        debit: 0,
        credit: 250000,
        categories: ['Belanja', 'Biaya']
    },
    {
        date: '2023-02-15',
        description: 'Penjualan Pupuk ke Anggota',
        debit: 1500000,
        credit: 0,
        categories: ['Penjualan']
    },
    {
        date: '2023-02-20',
        description: 'Bayar Listrik Kantor',
        debit: 0,
        credit: 350000,
        categories: ['Biaya']
    },
    {
        date: '2023-02-25',
        description: 'Setoran Simpanan Sukarela - Anggota 002',
        debit: 1000000,
        credit: 0,
        memberId: '002',
        categories: ['Simpan']
    }
];

async function insertTestData() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ MongoDB Connected');

        // Get last seq number
        const lastTrans = await Transaction.findOne().sort({ seq: -1 });
        let currentSeq = (lastTrans?.seq || 0) + 1;

        console.log('\n📝 Inserting 5 test transactions for February 2023...\n');

        for (const data of testData) {
            data.seq = currentSeq++;
            const trans = new Transaction(data);
            await trans.save();
            console.log(`✅ [${data.date}] ${data.description} - Debit: ${data.debit}, Credit: ${data.credit}`);
        }

        // Recalculate balances
        console.log('\n🔄 Recalculating balances...');
        const all = await Transaction.find().sort({ seq: 1, date: 1, _id: 1 });
        let balance = 0;
        for (const t of all) {
            balance = balance + (Number(t.debit) || 0) - (Number(t.credit) || 0);
            t.balance = balance;
            await t.save();
        }

        console.log('✅ All balances recalculated!');
        console.log('\n🎉 Successfully inserted 5 transactions for February 2023!');
        console.log('\n📊 Summary:');
        console.log('   Total Debit (Masuk): Rp 3,000,000');
        console.log('   Total Credit (Keluar): Rp 600,000');
        console.log('   Net: Rp 2,400,000');
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

insertTestData();
