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

// ID anggota yang benar berdasarkan generated column:
// Format: Jabatan(2) + Kelompok(2) + Wilayah(2) + Tempat(2) + Urut(3)
// Anggota 1: 10 + 01 + 01 + 01 + 001 = 10010101001
// Anggota 2: 10 + 01 + 01 + 01 + 002 = 10010101002
// Anggota 3: 10 + 02 + 01 + 02 + 003 = 10020102003

const testData = [
    {
        memberId: '10010101001', // Budi Santoso
        date: '2023-01-10',
        type: 'wajib',
        amount: 100000
    },
    {
        memberId: '10010101001', // Budi Santoso
        date: '2023-02-10',
        type: 'wajib',
        amount: 100000
    },
    {
        memberId: '10010101002', // Siti Aminah
        date: '2023-01-15',
        type: 'wajib',
        amount: 100000
    },
    {
        memberId: '10010101002', // Siti Aminah
        date: '2023-01-20',
        type: 'sukarela',
        amount: 500000
    },
    {
        memberId: '10020102003', // Ahmad Hidayat
        date: '2023-02-05',
        type: 'wajib',
        amount: 100000
    },
    {
        memberId: '10020102003', // Ahmad Hidayat
        date: '2023-02-15',
        type: 'sukarela',
        amount: 250000
    }
];

async function insertTestSavings() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ MongoDB Connected');

        // Clear existing test data
        await Savings.deleteMany({});
        console.log('🗑️  Cleared existing savings data');

        // Get last seq number
        const lastSaving = await Savings.findOne().sort({ seq: -1 });
        let currentSeq = (lastSaving?.seq || 0) + 1;

        console.log('\n📝 Inserting 6 test savings data with correct member IDs...\n');

        for (const data of testData) {
            data.seq = currentSeq++;
            const saving = new Savings(data);
            await saving.save();
            console.log(`✅ [${data.date}] Member ${data.memberId} - ${data.type.toUpperCase()} - Rp ${data.amount.toLocaleString('id-ID')}`);
        }

        console.log('\n🎉 Successfully inserted 6 savings records!');
        console.log('\n📊 Summary:');
        console.log('   Total SW (Wajib): Rp 400,000');
        console.log('   Total SS (Sukarela): Rp 750,000');
        console.log('   Grand Total: Rp 1,150,000');
        console.log('\n💡 Member IDs used:');
        console.log('   - 10010101001 (Budi Santoso)');
        console.log('   - 10010101002 (Siti Aminah)');
        console.log('   - 10020102003 (Ahmad Hidayat)');
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

insertTestSavings();
