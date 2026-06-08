const XLSX = require('xlsx');
const mongoose = require('mongoose');
const path = require('path');
const { Transaction, Savings, Agunan, Expense, Sales } = require('./models');

require('dotenv').config();

const parseNumber = (val) => {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return val;
    const clean = val.toString().replace(/[Rp.\s,%]/g, '').replace('-', '0');
    return parseFloat(clean) || 0;
};

const parseExcelDate = (val) => {
    if (!val) return null;
    if (val instanceof Date) return val.toISOString().split('T')[0];
    if (typeof val === 'number') {
        const date = new Date(Math.round((val - 25569) * 86400 * 1000));
        return date.toISOString().split('T')[0];
    }
    try {
        const d = new Date(val);
        if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    } catch(e) {}
    return val.toString();
};

function findDataStart(data, keywords) {
    for (let i = 0; i < Math.min(data.length, 50); i++) {
        const row = data[i];
        if (!row) continue;
        const rowString = row.join(' ').toLowerCase();
        if (keywords.some(k => rowString.includes(k.toLowerCase()))) {
            console.log(`   📍 Found header at row ${i}: "${rowString.substring(0, 50)}..."`);
            return i;
        }
    }
    return -1;
}

async function importBukuKas(worksheet) {
    console.log('📖 Importing Buku Kas Harian...');
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    const idx = findDataStart(data, ['tanggal', 'uraian', 'keterangan']);
    if (idx === -1) return 0;

    let imported = 0;
    // Iterate from found header + 1
    for (let i = idx + 1; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length < 2) continue;
        
        // Find columns dynamically if header is complex
        // Usually: [No, Tanggal, Uraian, Debit, Kredit, Saldo]
        const date = parseExcelDate(row[1] || row[0]);
        const desc = row[2] || row[1];
        const debit = parseNumber(row[3] || row[2]);
        const credit = parseNumber(row[4] || row[3]);
        
        if (!date || !desc || desc.toString().trim() === '' || desc.toString().toLowerCase().includes('jumlah')) continue;

        try {
            await new Transaction({
                date,
                description: desc.toString().trim(),
                debit: debit,
                credit: credit,
                source: 'excel_import'
            }).save();
            imported++;
        } catch (e) {}
    }
    console.log(`   ✅ Imported ${imported} transactions`);
    return imported;
}

async function importSimpanan(worksheet) {
    console.log('💰 Importing SW&SS...');
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    const idx = findDataStart(data, ['nama', 'kode', 'anggota']);
    if (idx === -1) return 0;

    let imported = 0;
    for (let i = idx + 1; i < data.length; i++) {
        const row = data[i];
        if (!row || !row[0]) continue;
        
        const memberId = row[0]?.toString().trim();
        const name = row[1]?.toString().trim();
        const amount = parseNumber(row[3] || row[4]);
        const typeStr = row[4]?.toString().toLowerCase() || '';
        
        if (!memberId || isNaN(parseNumber(memberId)) || amount === 0) continue;

        try {
            await new Savings({
                memberId,
                memberName: name,
                date: '2023-12-31', // Default to end of year if date missing
                amount,
                type: typeStr.includes('sukarela') ? 'sukarela' : 'wajib',
                source: 'excel_import'
            }).save();
            imported++;
        } catch (e) {}
    }
    console.log(`   ✅ Imported ${imported} savings`);
    return imported;
}

async function importAgunan(worksheet) {
    console.log('🏠 Importing Agunan...');
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    const idx = findDataStart(data, ['nama', 'barang', 'jaminan']);
    if (idx === -1) return 0;

    let imported = 0;
    for (let i = idx + 1; i < data.length; i++) {
        const row = data[i];
        if (!row || !row[1]) continue;

        try {
            await new Agunan({
                memberId: row[0]?.toString().trim() || 'N/A',
                memberName: row[1]?.toString().trim(),
                item_name: row[2]?.toString().trim() || 'Agunan',
                item_type: 'Lainnya',
                estimated_value: parseNumber(row[3]),
                received_date: '2023-01-01',
                status: 'Stored'
            }).save();
            imported++;
        } catch (e) {}
    }
    console.log(`   ✅ Imported ${imported} agunan`);
    return imported;
}

async function main() {
    console.log('� Smart Excel Import Rebooted...');
    try {
        await mongoose.connect('mongodb://localhost:27017/kpt_smart');
        
        // Wipe collections
        await Transaction.deleteMany({});
        await Savings.deleteMany({});
        await Agunan.deleteMany({});
        await Sales.deleteMany({});
        await Expense.deleteMany({});

        const workbook = XLSX.readFile('d:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx');
        
        if (workbook.SheetNames.includes('Buku Kas Harian')) await importBukuKas(workbook.Sheets['Buku Kas Harian']);
        if (workbook.SheetNames.includes('SW&SS')) await importSimpanan(workbook.Sheets['SW&SS']);
        if (workbook.SheetNames.includes('Agunan')) await importAgunan(workbook.Sheets['Agunan']);

        // Recalculate balances
        console.log('🔄 Finishing up: Recalculating balances...');
        const txs = await Transaction.find().sort({ date: 1 });
        let bal = 0;
        for (const tx of txs) {
            bal += (tx.debit || 0) - (tx.credit || 0);
            tx.balance = bal;
            await tx.save();
        }

        console.log('✅ COMPLETE!');
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

main();
