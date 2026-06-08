const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const { Transaction, Savings, Agunan, Expense, Sales, ChatHistory } = require('./models');
const { MLKnowledge } = require('./models_ml');

dotenv.config();

async function clearApplicationData() {
    let mysqlConn;
    try {
        // 1. Clear MongoDB
        console.log('🔄 Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        console.log('🧹 Wiping MongoDB transactional collections...');
        const mongoResults = await Promise.all([
            Transaction.deleteMany({}),
            Savings.deleteMany({}),
            Agunan.deleteMany({}),
            Expense.deleteMany({}),
            Sales.deleteMany({}),
            ChatHistory.deleteMany({}),
            MLKnowledge.deleteMany({})
        ]);

        console.log(`   - Transactions: ${mongoResults[0].deletedCount} deleted`);
        console.log(`   - Savings: ${mongoResults[1].deletedCount} deleted`);
        console.log(`   - Agunan: ${mongoResults[2].deletedCount} deleted`);
        console.log(`   - Expenses: ${mongoResults[3].deletedCount} deleted`);
        console.log(`   - Sales: ${mongoResults[4].deletedCount} deleted`);
        console.log(`   - ChatHistory: ${mongoResults[5].deletedCount} deleted`);
        console.log(`   - MLKnowledge: ${mongoResults[6].deletedCount} deleted`);

        // 2. Clear MySQL
        console.log('\n🔄 Connecting to MySQL...');
        mysqlConn = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'kpt_cooperative'
        });
        console.log('✅ Connected to MySQL');

        console.log('🧹 Clearing MySQL anggota table (preserving master data)...');
        await mysqlConn.query('DELETE FROM anggota');
        await mysqlConn.query('ALTER TABLE anggota AUTO_INCREMENT = 1');
        console.log('✅ Anggota table cleared and AUTO_INCREMENT reset.');

        console.log('\n✨ All application data has been cleared successfully.');
        process.exit(0);

    } catch (error) {
        console.error('\n❌ Error during data clearance:', error);
        process.exit(1);
    } finally {
        if (mysqlConn) await mysqlConn.end();
    }
}

clearApplicationData();
