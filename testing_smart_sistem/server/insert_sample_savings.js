const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const savingsSchema = new mongoose.Schema({
    seq: Number,
    memberId: String,
    date: String,
    type: String, // 'wajib' or 'sukarela'
    amount: { type: Number, default: 0 }
}, { timestamps: true });

const Savings = mongoose.model('Savings', savingsSchema);

const testData = [
    {
        memberId: '001',
        date: '2023-01-10',
        type: 'wajib',
        amount: 100000
    },
    {
        memberId: '001',
        date: '2023-02-10',
        type: 'wajib',
        amount: 100000
    },
    {
        memberId: '002',
        date: '2023-01-15',
        type: 'wajib',
        amount: 100000
    },
    {
        memberId: '002',
        date: '2023-01-20',
        type: 'sukarela',
        amount: 500000
    },
    {
        memberId: '003',
        date: '2023-02-05',
        type: 'wajib',
        amount: 100000
    }
];

async function insertTestSavings() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ MongoDB Connected');

        // Get last seq number
        const lastSaving = await Savings.findOne().sort({ seq: -1 });
        let currentSeq = (lastSaving?.seq || 0) + 1;

        console.log('\n📝 Inserting 5 test savings data...\n');

        for (const data of testData) {
            data.seq = currentSeq++;
            const saving = new Savings(data);
            await saving.save();
            console.log(`✅ [${data.date}] Member ${data.memberId} - ${data.type.toUpperCase()} - Rp ${data.amount.toLocaleString('id-ID')}`);
        }

        console.log('\n🎉 Successfully inserted 5 savings records!');
        console.log('\n📊 Summary:');
        console.log('   Total SW (Wajib): Rp 400,000');
        console.log('   Total SS (Sukarela): Rp 500,000');
        console.log('   Grand Total: Rp 900,000');
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

insertTestSavings();
