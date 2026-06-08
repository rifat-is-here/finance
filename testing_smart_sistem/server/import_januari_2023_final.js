const XLSX = require('xlsx');
const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales } = require('./models');
require('dotenv').config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function importJanuari2023Final() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB\n');

        const workbook = XLSX.readFile(excelPath, { cellDates: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        console.log('📊 IMPORT JANUARI 2023 - BUKU KAS HARIAN\n');

        let imported = 0;
        let seq = 1;

        // Data dimulai dari row index 7 (row 8 di Excel)
        // Baris pertama: "Saldo Bulan Desember 2022"
        for (let i = 7; i < data.length; i++) {
            const row = data[i];
            
            // Skip jika tidak ada keterangan
            if (!row || !row[1]) continue;

            // Parse tanggal
            const tgl = row[0];
            let dateStr = '';
            
            if (tgl instanceof Date) {
                dateStr = tgl.toISOString().split('T')[0];
            } else if (tgl) {
                const tglStr = String(tgl);
                if (tglStr.includes('2023-01') || tglStr.includes('Jan-23')) {
                    if (tgl instanceof Date) {
                        dateStr = tgl.toISOString().split('T')[0];
                    } else {
                        dateStr = '2023-01-01'; // Default untuk format lain
                    }
                }
            }

            // Filter HANYA Januari 2023
            if (!dateStr || !dateStr.startsWith('2023-01')) {
                if (imported > 0) {
                    console.log(`\n⏹️  Berhenti di row ${i} (sudah bukan Januari 2023)`);
                    break;
                }
                continue;
            }

            const description = String(row[1] || '').trim();
            
            // Parse nilai (row[2] = MASUK, row[3] = KELUAR, row[4] = SALDO)
            const debit = Number(row[2]) || 0;
            const credit = Number(row[3]) || 0;
            const balance = Number(row[4]) || 0;
            
            // Kolom kategori (5-11)
            const vSimpanan = Number(row[5]) || 0;
            const vHutang = Number(row[6]) || 0;
            const vBelanja = Number(row[7]) || 0;
            const vPenjualan = Number(row[8]) || 0;
            const vBiaya = Number(row[9]) || 0;
            const vPiutang = Number(row[10]) || 0;
            const vCek = Number(row[11]) || 0;

            // Build categories
            const categories = [];
            if (vSimpanan > 0) categories.push('Simpan');
            if (vHutang > 0) categories.push('Hutang');
            if (vBelanja > 0) categories.push('Belanja');
            if (vPenjualan > 0) categories.push('Penjualan');
            if (vBiaya > 0) categories.push('Biaya');
            if (vPiutang > 0) categories.push('Piutang');
            if (vCek > 0) categories.push('Cek');

            // Extract member ID
            const memberIdMatch = description.match(/\((\d+)\)/);
            const memberId = memberIdMatch ? memberIdMatch[1] : null;

            // Simpan Transaction dengan seq yang berurutan
            await new Transaction({
                seq: seq,
                date: dateStr,
                description,
                debit,
                credit,
                balance, // Langsung dari Excel
                memberId,
                categories
            }).save();

            // Populate koleksi lain
            if (vSimpanan > 0) {
                await new Savings({
                    date: dateStr,
                    memberId: memberId || 'Unknown',
                    memberName: description,
                    type: description.toLowerCase().includes('wajib') ? 'wajib' : 'sukarela',
                    amount: vSimpanan,
                    seq: seq
                }).save();
            }

            if (vBelanja > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Belanja',
                    item_name: description,
                    amount: vBelanja,
                    price: vBelanja,
                    quantity: 1,
                    description,
                    seq: seq
                }).save();
            }

            if (vBiaya > 0) {
                await new Expense({
                    date: dateStr,
                    category: 'Biaya',
                    item_name: description,
                    amount: vBiaya,
                    price: vBiaya,
                    quantity: 1,
                    description,
                    seq: seq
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
                    seq: seq
                }).save();
            }

            imported++;
            seq++;
            
            if (imported % 50 === 0) {
                console.log(`   ⏳ ${imported} transaksi...`);
            }
        }

        console.log('\n✅ IMPORT SELESAI!');
        console.log(`   📊 Total: ${imported} transaksi Januari 2023`);

        // Verifikasi
        const counts = {
            transactions: await Transaction.countDocuments(),
            savings: await Savings.countDocuments(),
            expenses: await Expense.countDocuments(),
            sales: await Sales.countDocuments()
        };

        console.log('\n📈 VERIFIKASI DATABASE:');
        console.log(`   Transactions: ${counts.transactions}`);
        console.log(`   Savings: ${counts.savings}`);
        console.log(`   Expenses: ${counts.expenses}`);
        console.log(`   Sales: ${counts.sales}`);

        // Sample check - HARUS "Saldo Bulan Desember 2022"
        console.log('\n🔍 VERIFIKASI DATA PERTAMA:');
        const first = await Transaction.findOne().sort({ seq: 1 });
        if (first) {
            console.log(`   Seq: ${first.seq}`);
            console.log(`   Date: ${first.date}`);
            console.log(`   Description: ${first.description}`);
            console.log(`   Debit: ${first.debit.toLocaleString()}`);
            console.log(`   Balance: ${first.balance.toLocaleString()}`);
            
            if (first.description.includes('Saldo Bulan Desember 2022')) {
                console.log('\n   ✅ DATA PERTAMA BENAR!');
            } else {
                console.log('\n   ❌ DATA PERTAMA SALAH!');
            }
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ ERROR:', error);
        process.exit(1);
    }
}

importJanuari2023Final();
