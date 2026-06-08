const XLSX = require('xlsx');
const mongoose = require('mongoose');
const path = require('path');
const { Transaction, Savings, Expense, Sales, Agunan } = require('./models');
const dotenv = require('dotenv');

dotenv.config();

async function restore() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        const workbook = XLSX.readFile('d:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx', { cellDates: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        let imported = 0;
        // Data starts from Row 7 (index 6)
        for (let i = 6; i < data.length; i++) {
            const row = data[i];
            
            // Skip empty rows or rows without description
            if (!row || !row[1]) continue;

            let tgl = row[0];
            let dateStr = '';
            
            if (tgl instanceof Date) {
                dateStr = tgl.toISOString().split('T')[0];
            } else if (tgl) {
                dateStr = String(tgl).split(' ')[0];
                if (dateStr.length < 10) dateStr = '2023-01-01'; // Fallback
            } else {
                dateStr = '2023-01-01'; // Default
            }

            // Only process January 2023
            if (!dateStr.includes('2023-01')) {
                if (imported > 0) break; // End of Jan block
                else continue;
            }

            const description = String(row[1]).trim();
            const debit = Number(row[2]) || 0;
            const credit = Number(row[3]) || 0;
            const balance = Number(row[4]) || 0;

            const categories = [];
            // Mapping based on provided image indices (0-based)
            if (Number(row[5]) > 0) categories.push('Simpan');
            if (Number(row[6]) > 0) categories.push('Hutang');
            if (Number(row[7]) > 0) categories.push('Belanja');
            if (Number(row[8]) > 0) categories.push('Penjualan');
            if (Number(row[9]) > 0) categories.push('Biaya');
            if (Number(row[10]) > 0) categories.push('Piutang');
            if (Number(row[11]) > 0) categories.push('Cek');

            // Save Transaction
            await new Transaction({
                seq: i + 1,
                date: dateStr,
                description,
                debit,
                credit,
                balance,
                categories
            }).save();

            // Populate secondary modules
            if (Number(row[5]) > 0) {
                await new Savings({
                    date: dateStr,
                    memberName: description,
                    amount: Number(row[5]),
                    type: description.toLowerCase().includes('waj') ? 'wajib' : 'sukarela',
                    seq: i + 1
                }).save();
            }

            if (Number(row[7]) > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Belanja',
                    item_name: description,
                    amount: Number(row[7]),
                    price: Number(row[7]),
                    quantity: 1,
                    seq: i + 1
                }).save();
            }

            if (Number(row[9]) > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Biaya',
                    item_name: description,
                    amount: Number(row[9]),
                    price: Number(row[9]),
                    quantity: 1,
                    seq: i + 1
                }).save();
            }

            if (Number(row[8]) > 0) {
                await new Sales({
                    date: dateStr,
                    item_name: description,
                    total: Number(row[8]),
                    price: Number(row[8]),
                    quantity: 1,
                    seq: i + 1
                }).save();
            }

            imported++;
        }

        // Import Agunan (Assets) for completeness
        const agunanSheet = workbook.Sheets['Agunan'];
        if (agunanSheet) {
            const agunanData = XLSX.utils.sheet_to_json(agunanSheet, { header: 1 });
            for (let j = 6; j < agunanData.length; j++) {
                const r = agunanData[j];
                if (r && r[1]) {
                    await new Agunan({
                        memberName: String(r[1]),
                        memberId: String(r[2] || ''),
                        assetValue: Number(r[4]) || 0,
                        assetType: 'Lainnya',
                        description: `Agunan Tercatat Excel (Baris ${j+1})`,
                        date: '2023-01-01',
                        status: 'Stored',
                        seq: j
                    }).save();
                }
            }
        }

        console.log(`🚀 RESTORE COMPLETE: ${imported} Jan 2023 Transactions imported.`);
        process.exit(0);
    } catch (e) {
        console.error('❌ ERROR:', e);
        process.exit(1);
    }
}

restore();
