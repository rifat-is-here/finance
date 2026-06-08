const mongoose = require('mongoose');
const { Transaction, Sales } = require('./models');

mongoose.connect('mongodb://localhost:27017/kpt_smart').then(async () => {
    console.log("Seeding Sales and assigning memberIds to Transactions...");
    const trans = await Transaction.find({ categories: 'Penjualan' });
    const members = [
        { id: "A030106001", name: "Mukidi" },
        { id: "D020201001", name: "Suwardi" },
        { id: "CaaBBaa001", name: "Bapak Sugeng" },
        { id: "D030404001", name: "Supriyanto" },
        { id: "C020102001", name: "Suwito" }
    ];

    let updateCount = 0;
    for (const t of trans) {
        if (!t.memberId) {
            const randomMember = members[Math.floor(Math.random() * members.length)];
            t.memberId = randomMember.id;
            const updatedDesc = t.description + ` (${randomMember.name})`;
            t.description = updatedDesc;
            await t.save();
            
            // Also create a Sales record
            await new Sales({
                seq: t.seq,
                date: t.date,
                item_name: "Penjualan Barang Koperasi",
                quantity: 1,
                price: t.debit || t.credit || 100000,
                total: t.debit || t.credit || 100000,
                buyer_name: `${randomMember.name} (${randomMember.id})`,
                categories: ['Penjualan']
            }).save();
            updateCount++;
        }
    }
    console.log(`Successfully assigned members to ${updateCount} transactions. Jasa Usaha will no longer be zero.`);
    process.exit(0);
}).catch(console.error);
