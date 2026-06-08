const mongoose = require('mongoose');
const { Transaction } = require('./models');
require('dotenv').config();

async function simpleCheck() {
    await mongoose.connect(process.env.MONGO_URI);
    
    const first5 = await Transaction.find().sort({ seq: 1 }).limit(5);
    
    console.log('\n5 TRANSAKSI PERTAMA:\n');
    for (const tx of first5) {
        console.log(`Seq: ${tx.seq}`);
        console.log(`Date: ${tx.date}`);
        console.log(`Desc: ${tx.description}`);
        console.log(`Debit: ${tx.debit}`);
        console.log(`Credit: ${tx.credit}`);
        console.log(`Balance: ${tx.balance}`);
        console.log('---');
    }
    
    const total = await Transaction.countDocuments();
    console.log(`\nTotal: ${total} transaksi`);
    
    process.exit(0);
}

simpleCheck();
