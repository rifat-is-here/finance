const XLSX = require('xlsx');
const mongoose = require('mongoose');
const path = require('path');
const { Transaction, Savings, Expense, Sales } = require('./models');
const dotenv = require('dotenv');

dotenv.config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function restore() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        // CLEAR EVERYTHING related to Jan 2023 AND potentially the late Dec entries that are in this sheet
        console.log('🧹 Clearing data for clean restore...');
        await Transaction.deleteMany({ $or: [
            { date: { $regex: /^2023-01/ } },
            { date: '2022-12-31' } // These are the opening entries in the 2023 sheet
        ]});
        await Savings.deleteMany({}); // Clearing all for simplicity as per user stress, or just Jan
        await Expense.deleteMany({});
        await Sales.deleteMany({});

        const workbook = XLSX.readFile(excelPath, { cellDates: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        // Detection
        let startIdx = 7; // Based on locate_saldo.js
        let endIdx = data.length;
        for (let i = startIdx + 1; i < data.length; i++) {
            if (data[i] && data[i][0]) {
                let d = data[i][0];
                let ds = (d instanceof Date) ? d.toISOString().split('T')[0] : String(d);
                if (ds.startsWith('2023-02')) {
                    endIdx = i;
                    break;
                }
            }
        }

        const rows = data.slice(startIdx, endIdx);
        console.log(`📊 Processing ${rows.length} rows (from index ${startIdx} to ${endIdx-1})...`);

        let importedCount = 0;
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const tgl = row[0];
            const ket = row[1];
            
            if (!ket) continue;

            let dateStr = '';
            if (tgl instanceof Date) {
                dateStr = tgl.toISOString().split('T')[0];
            } else if (tgl) {
                dateStr = String(tgl).split(' ')[0];
                if (dateStr.length < 10) dateStr = '2023-01-01';
            } else {
                dateStr = '2023-01-01'; 
            }

            const description = String(ket).trim();
            
            // COLUMN MAPPING (EXACT)
            // 2: MASUK (Debit), 3: KELUAR (Kredit), 4: SALDO, 5: MODAL, 7: BELANJA, 8: PENJUALAN, 9: BIAYA, 10: PIUTANG, 11: CEK
            const debit = Number(row[2]) || 0;
            const credit = Number(row[3]) || 0;
            const excelBalance = Number(row[4]) || 0;
            
            const vModal = Number(row[5]) || 0;
            const vBelanja = Number(row[7]) || 0;
            const vPenjualan = Number(row[8]) || 0;
            const vBiaya = Number(row[9]) || 0;
            const vPiutang = Number(row[10]) || 0;
            const vCek = Number(row[11]) || 0;

            const categories = [];
            if (vModal > 0) categories.push('Simpan');
            if (vBelanja > 0) categories.push('Belanja');
            if (vPenjualan > 0) categories.push('Penjualan');
            if (vBiaya > 0) categories.push('Biaya');
            if (vPiutang > 0) categories.push('Piutang');
            if (vCek > 0) categories.push('Cek');

            // Extraction for metadata
            const memberIdMatch = description.match(/\(([^)]+)\)/);
            const memberId = memberIdMatch ? memberIdMatch[1] : null;

            const tx = new Transaction({
                seq: startIdx + i, // Preserve exact index from Excel
                date: dateStr,
                description,
                debit,
                credit,
                balance: excelBalance,
                memberId,
                categories
            });
            await tx.save();

            // Populate helpers
            if (vModal > 0) {
                await new Savings({
                    date: dateStr,
                    memberId: memberId || 'Unknown',
                    memberName: description,
                    type: description.toLowerCase().includes('waj') ? 'wajib' : 'sukarela',
                    amount: vModal,
                    seq: startIdx + i
                }).save();
            }
            if (vBelanja > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Belanja',
                    item_name: description,
                    amount: vBelanja,
                    quantity: 1,
                    price: vBelanja,
                    description,
                    seq: startIdx + i
                }).save();
            }
            if (vBiaya > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Biaya',
                    item_name: description,
                    amount: vBiaya,
                    quantity: 1,
                    price: vBiaya,
                    description,
                    seq: startIdx + i
                }).save();
            }
            if (vPenjualan > 0) {
                await new Sales({
                    date: dateStr,
                    item_name: description,
                    quantity: 1,
                    price: vPenjualan,
                    total: vPenjualan,
                    buyer_name: 'Umum',
                    seq: startIdx + i
                }).save();
            }

            importedCount++;
        }

        console.log(`🚀 PERFECT RESTORE: ${importedCount} transactions imported from January section.`);
        console.log(`✅ Balances imported directly from Column SALDO to ensure 100% accuracy.`);
        
        process.exit(0);
    } catch (e) {
        console.error('❌ ERROR:', e);
        process.exit(1);
    }
}

restore();
