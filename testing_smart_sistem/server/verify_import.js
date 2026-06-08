const mongoose = require('mongoose');
const { Transaction } = require('./models');
require('dotenv').config();

async function verifyImport() {
    await mongoose.connect(process.env.MONGO_URI);
    
    console.log('🔍 VERIFIKASI HASIL IMPORT\n');
    console.log('=' * 80);
    
    // Ambil 10 transaksi pertama
    const first10 = await Transaction.find().sort({ seq: 1 }).limit(10);
    
    console.log('\n📋 10 TRANSAKSI PERTAMA:');
    console.log('-'.repeat(120));
    console.log('SEQ  | TANGGAL    | KETERANGAN (40 char)                      | DEBIT        | CREDIT       | SALDO');
    console.log('-'.repeat(120));
    
    for (const tx of first10) {
        const desc = tx.description.substring(0, 40).padEnd(40);
        console.log(
            `${String(tx.seq).padStart(4)} | ${tx.date} | ${desc} | ${String(tx.debit).padStart(12)} | ${String(tx.credit).padStart(12)} | ${tx.balance}`
        );
    }
    
    // Check saldo progression
    console.log('\n\n💰 VALIDASI SALDO (10 transaksi pertama):');
    console.log('-'.repeat(80));
    
    let prevBal = 0;
    for (let i = 0; i < first10.length; i++) {
        const tx = first10[i];
        let calculated;
        
        if (i === 0) {
            calculated = tx.debit - tx.credit;
        } else {
            calculated = prevBal + tx.debit - tx.credit;
        }
        
        const diff = Math.abs(calculated - tx.balance);
        const status = diff < 1 ? '✓' : '✗';
        
        console.log(`Row ${tx.seq}: Excel=${tx.balance.toFixed(2)} | Calc=${calculated.toFixed(2)} | Diff=${diff.toFixed(2)} ${status}`);
        
        prevBal = tx.balance;
    }
    
    // Category distribution
    console.log('\n\n📊 DISTRIBUSI KATEGORI:');
    console.log('-'.repeat(80));
    
    const catCounts = await Transaction.aggregate([
        { $unwind: '$categories' },
        { $group: { _id: '$categories', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
    ]);
    
    for (const cat of catCounts) {
        console.log(`   ${cat._id.padEnd(15)}: ${cat.count} transaksi`);
    }
    
    process.exit(0);
}

verifyImport();
