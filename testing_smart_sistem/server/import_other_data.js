const mongoose = require('mongoose');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');
const { Savings, Expense, Sales } = require('./models');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';
const logPath = 'd:/testing_smart_sistem/testing_smart_sistem/server/import_debug.log';

function log(msg) {
    fs.appendFileSync(logPath, msg + '\n');
    console.log(msg);
}

async function importOtherData() {
    try {
        if (fs.existsSync(logPath)) fs.unlinkSync(logPath);
        await mongoose.connect(process.env.MONGO_URI);
        log('✅ Connected to MongoDB');

        const workbook = xlsx.readFile(excelPath, { cellDates: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

        const idx = { tgl: 0, ket: 1, simpanan: 5, belanja: 7, penjualan: 8, biaya: 9 };
        const rows = data.slice(7); 
        log(`Processing ${rows.length} rows...`);

        let counts = { savings: 0, expense: 0, sales: 0 };
        let currentSeq = { 
            savings: (await Savings.countDocuments({})) + 1,
            expense: (await Expense.countDocuments({})) + 1,
            sales: (await Sales.countDocuments({})) + 1
        };

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const tgl = row[idx.tgl];
            const ket = row[idx.ket];
            
            if (!tgl || !ket) continue;

            let dateStr = '';
            if (tgl instanceof Date) {
                dateStr = tgl.toISOString().split('T')[0];
            } else {
                dateStr = String(tgl).split(' ')[0];
            }

            if (!dateStr.startsWith('2023-01')) continue;

            const desc = String(ket);

            // 1. SAVINGS
            const vS = row[idx.simpanan];
            if (vS && Number(vS) > 0) {
                const memberIdMatch = desc.match(/\(([^)]+)\)/);
                const mId = memberIdMatch ? memberIdMatch[1] : 'Unknown';
                const mNameMatch = desc.match(/an\.\s+(.+?)\s+\(/) || desc.match(/an\.\s+(.+)$/);
                const mName = mNameMatch ? mNameMatch[1] : desc;
                await new Savings({ date: dateStr, memberId: mId, memberName: mName, type: desc.toLowerCase().includes('waj') ? 'Wajib' : 'Sukarela', amount: Number(vS), seq: currentSeq.savings++ }).save();
                counts.savings++;
            }

            // 2. BELANJA
            const vB = row[idx.belanja];
            if (vB && Number(vB) > 0) {
                await new Expense({ date: dateStr, category: 'Belanja', item_name: desc.substring(0, 50), amount: Number(vB), quantity: 1, price: Number(vB), description: desc, seq: currentSeq.expense++ }).save();
                counts.expense++;
            }

            // 3. BIAYA
            const vBi = row[idx.biaya];
            if (vBi && Number(vBi) > 0) {
                await new Expense({ date: dateStr, category: 'Operasional', item_name: desc.substring(0, 50), amount: Number(vBi), quantity: 1, price: Number(vBi), description: desc, seq: currentSeq.expense++ }).save();
                counts.expense++;
            }

            // 4. SALES
            const vSl = row[idx.penjualan];
            if (vSl && Number(vSl) > 0) {
                await new Sales({ date: dateStr, item_name: desc.substring(0, 50), quantity: 1, price: Number(vSl), total: Number(vSl), buyer_name: 'Umum', seq: currentSeq.sales++ }).save();
                counts.sales++;
            }
        }

        log(`🏁 Total Imported: Savings=${counts.savings}, Expenses=${counts.expense}, Sales=${counts.sales}`);
        process.exit(0);
    } catch (e) { log('❌ ERROR: ' + e.stack); process.exit(1); }
}
importOtherData();
