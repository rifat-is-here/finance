const mongoose = require('mongoose');
const dotenv = require('dotenv');
const { Transaction, Savings, Agunan, Expense, Sales } = require('./models');

dotenv.config();

async function clear() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        console.log('🧹 Wiping all historical data...');
        await Promise.all([
            Transaction.deleteMany({}),
            Savings.deleteMany({}),
            Agunan.deleteMany({}),
            Expense.deleteMany({}),
            Sales.deleteMany({})
        ]);

        console.log('✨ Data cleared successfully.');
        process.exit(0);
    } catch (e) {
        console.error('❌ Error clearing data:', e);
        process.exit(1);
    }
}

clear();
