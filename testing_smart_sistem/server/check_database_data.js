const mongoose = require('mongoose');
const { Transaction } = require('./models');
require('dotenv').config();

async function checkData() {
    await mongoose.connect(process.env.MONGO_URI);
    
    console.log('🔍 CEK DATA DI DATABASE\n');
    console.log('=' * 80);
    
    // Ambil 10 transaksi pertama
    const first10 = await Transaction.find().sort({ seq: 1 }).limit(10);
    
    console.log('\n📋 10 TRANSAKSI PERTAMA (urut berdasarkan seq):');
    console.log('-'.repeat(150));
    console.log(String('SEQ').padEnd(5) + String('DATE').padEnd(12) + String('DESCRIPTION').padEnd(60) + String('DEBIT').padStart(15) + String('BALANCE').padStart(20));
    console.log('-'.repeat(150));
    
    for (const tx of first10) {
        const desc = tx.description.substring(0, 58).padEnd(60);
        const debit = String(tx.debit).padStart(15);
        const balance = String(Math.round(tx.balance)).padStart(20);
        console.log(String(tx.seq).padEnd(5) + tx.date.padEnd(12) + desc + debit + balance);
    }
    
    console.log('\n\n📊 TOTAL TRANSAKSI:', await Transaction.countDocuments());
    
    // Cek apakah ada yang salah dengan urutan
    console.log('\n\n🔍 CEK URUTAN SEQ:');
    const allTx = await Transaction.find().sort({ seq: 1 });
    let prevSeq = 0;
    let errors = [];
    
    for (const tx of allTx) {
        if (tx.seq !== prevSeq + 1 && prevSeq !== 0) {
            errors.push(`Gap: seq ${prevSeq} -> ${tx.seq}`);
        }
        prevSeq = tx.seq;
    }
    
    if (errors.length > 0) {
        console.log('❌ ADA MASALAH URUTAN:');
        errors.forEach(e => console.log(`   ${e}`));
    } else {
        console.log('✅ Urutan seq sudah benar (1, 2, 3, ...)');
    }
    
    process.exit(0);
}

checkData();
