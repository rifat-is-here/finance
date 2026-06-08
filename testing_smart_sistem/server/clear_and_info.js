const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales, Agunan } = require('./models');
require('dotenv').config();

async function clearAndShowInfo() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');
        console.log('📊 Database:', process.env.MONGO_URI);
        console.log('\n');

        // Show current counts
        const beforeCounts = {
            transactions: await Transaction.countDocuments(),
            savings: await Savings.countDocuments(),
            expenses: await Expense.countDocuments(),
            sales: await Sales.countDocuments(),
            agunan: await Agunan.countDocuments()
        };

        console.log('📈 JUMLAH DATA SEBELUM DIHAPUS:');
        console.log(`   Transactions: ${beforeCounts.transactions}`);
        console.log(`   Savings: ${beforeCounts.savings}`);
        console.log(`   Expenses: ${beforeCounts.expenses}`);
        console.log(`   Sales: ${beforeCounts.sales}`);
        console.log(`   Agunan: ${beforeCounts.agunan}`);

        // Clear all
        await Transaction.deleteMany({});
        await Savings.deleteMany({});
        await Expense.deleteMany({});
        await Sales.deleteMany({});
        await Agunan.deleteMany({});

        console.log('\n✅ SEMUA DATA BERHASIL DIHAPUS!');
        console.log('\n📝 Sekarang Anda bisa import ulang dengan script yang benar.');
        
        process.exit(0);
    } catch (error) {
        console.error('❌ ERROR:', error);
        process.exit(1);
    }
}

clearAndShowInfo();
