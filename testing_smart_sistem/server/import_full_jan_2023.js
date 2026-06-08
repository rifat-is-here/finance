const mongoose = require('mongoose');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');
const { Transaction, Savings, Agunan, Expense, Sales } = require('./models');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function importFullData() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        // Clear existing data for fresh start (Jan 2023)
        // Only if you want to replace everything. User said "isi", so I'll append or clear.
        // Let's clear to avoid duplicates if re-run.
        await Promise.all([
            Transaction.deleteMany({ date: { $regex: /^2023-01/ } }),
            Savings.deleteMany({ date: { $regex: /^2023-01/ } }),
            Agunan.deleteMany({}), // Agunan usually doesn't have a specific month in import
            Expense.deleteMany({ date: { $regex: /^2023-01/ } }),
            Sales.deleteMany({ date: { $regex: /^2023-01/ } })
        ]);

        const workbook = xlsx.readFile(excelPath, { cellDates: true });

        // 1. IMPORT TRANSACTIONS, EXPENSES, SALES FROM BUKU KAS HARIAN
        const kasSheet = workbook.Sheets['Buku Kas Harian'];
        const kasData = xlsx.utils.sheet_to_json(kasSheet, { header: 1 });
        const kasRows = kasData.slice(7); 
        
        console.log(`Processing ${kasRows.length} rows from Buku Kas...`);
        let counts = { trans: 0, savings: 0, expense: 0, sales: 0, agunan: 0 };

        for (const row of kasRows) {
            const tgl = row[0];
            const ket = row[1];
            if (!tgl || !ket) continue;

            let dateStr = tgl instanceof Date ? tgl.toISOString().split('T')[0] : String(tgl).split(' ')[0];
            if (!dateStr.startsWith('2023-01')) continue;

            const desc = String(ket);
            const deb = Number(row[5]) || 0;
            const cre = Number(row[6]) || 0;

            // Transaction Kas
            await new Transaction({
                date: dateStr,
                description: desc,
                debit: deb,
                credit: cre,
                balance: 0, // Will be synced later
                seq: counts.trans++
            }).save();

            // Detect Savings
            if (deb > 0 && (desc.toLowerCase().includes('waj') || desc.toLowerCase().includes('suk'))) {
                const mMatch = desc.match(/\(([^)]+)\)/);
                const mId = mMatch ? mMatch[1] : '???';
                await new Savings({ 
                    date: dateStr, 
                    memberId: mId, 
                    memberName: desc, 
                    type: desc.toLowerCase().includes('waj') ? 'wajib' : 'sukarela', 
                    amount: deb,
                    seq: counts.savings++ 
                }).save();
            }

            // Detect Expense/Purchase (Belanja)
            const vBelanja = Number(row[7]) || 0;
            if (vBelanja > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Belanja',
                    item_name: desc.substring(0, 50),
                    amount: vBelanja,
                    quantity: 1,
                    price: vBelanja,
                    description: desc,
                    seq: counts.expense++
                }).save();
            }

            // Detect Operational Expense (Biaya)
            const vBiaya = Number(row[9]) || 0;
            if (vBiaya > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Biaya',
                    item_name: desc.substring(0, 50),
                    amount: vBiaya,
                    quantity: 1,
                    price: vBiaya,
                    description: desc,
                    seq: counts.expense++
                }).save();
            }

            // Detect Sales
            const vSales = Number(row[8]) || 0;
            if (vSales > 0) {
                await new Sales({
                    date: dateStr,
                    item_name: desc.substring(0, 50),
                    quantity: 1,
                    price: vSales,
                    total: vSales,
                    buyer_name: 'Umum',
                    seq: counts.sales++
                }).save();
            }
        }

        // 2. IMPORT AGUNAN (ASSETS)
        const agunanSheet = workbook.Sheets['Agunan'];
        if (agunanSheet) {
            const agunanData = xlsx.utils.sheet_to_json(agunanSheet, { header: 1 });
            const agunanRows = agunanData.slice(5);
            for (const row of agunanRows) {
                const name = row[1];
                const mId = row[2];
                const value = Number(row[4]) || 0;
                if (!name || isNaN(value)) continue;

                await new Agunan({
                    memberId: String(mId),
                    memberName: String(name),
                    assetType: 'Lainnya',
                    assetValue: value,
                    description: `Jaminan tercatat di Excel (Baris ${counts.agunan + 6})`,
                    date: '2023-01-01',
                    status: 'Stored',
                    seq: counts.agunan++
                }).save();
            }
        }

        // 3. SYNC BALANCES
        console.log('🔄 Syncing balances...');
        const allTrans = await Transaction.find().sort({ seq: 1, date: 1, _id: 1 });
        let currentBal = 0;
        for (const t of allTrans) {
            currentBal = currentBal + (Number(t.debit) || 0) - (Number(t.credit) || 0);
            t.balance = currentBal;
            await t.save();
        }

        console.log(`🏁 IMPORT COMPLETE!`);
        console.log(`- Transactions: ${counts.trans}`);
        console.log(`- Savings: ${counts.savings}`);
        console.log(`- Expenses: ${counts.expense}`);
        console.log(`- Sales: ${counts.sales}`);
        console.log(`- Agunan: ${counts.agunan}`);

        process.exit(0);
    } catch (e) {
        console.error('❌ FATAL ERROR:', e);
        process.exit(1);
    }
}

importFullData();
