const XLSX = require('xlsx');
const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales } = require('./models');
require('dotenv').config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function importBukuKasJanuari() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');
        console.log('📖 Membaca Excel...\n');

        const workbook = XLSX.readFile(excelPath, { cellDates: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        // VALIDASI STRUKTUR
        console.log('🔍 VALIDASI STRUKTUR EXCEL:');
        console.log('   Row 5 (Header):', data[5].slice(0, 12));
        console.log('   Row 6 (Sub-header):', data[6].slice(0, 12));
        
        console.log('\n📋 SAMPLE DATA ROW 7:');
        const sample = data[7];
        console.log('   [0] Tanggal:', sample[0]);
        console.log('   [1] Keterangan:', sample[1]);
        console.log('   [2] MASUK:', sample[2]);
        console.log('   [3] KELUAR:', sample[3]);
        console.log('   [4] SALDO:', sample[4]);
        console.log('   [5] SIMPANAN:', sample[5]);
        console.log('   [6] HUTANG:', sample[6]);
        console.log('   [7] BELANJA:', sample[7]);
        console.log('   [8] PENJUALAN:', sample[8]);
        console.log('   [9] BIAYA:', sample[9]);
        console.log('   [10] PIUTANG:', sample[10]);
        console.log('   [11] CEK:', sample[11]);

        let imported = 0;
        let prevBalance = 0;

        console.log('\n🚀 MEMULAI IMPORT...\n');

        // Data dimulai dari row 7 (index 7)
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
                if (tglStr.includes('-')) {
                    dateStr = tglStr.split('T')[0];
                }
            }

            // Filter hanya Januari 2023
            if (!dateStr || !dateStr.startsWith('2023-01')) {
                if (imported > 0) {
                    console.log(`⏹️  Berhenti di row ${i} (sudah bukan Januari 2023)`);
                    break;
                }
                continue;
            }

            const description = String(row[1] || '').trim();
            
            // Ambil nilai dari kolom
            const debit = Number(row[2]) || 0;
            const credit = Number(row[3]) || 0;
            const balanceExcel = Number(row[4]) || 0;
            
            // Hitung balance untuk validasi
            let calculatedBalance;
            if (i === 7) {
                // Row pertama
                calculatedBalance = debit - credit;
                prevBalance = balanceExcel;
            } else {
                calculatedBalance = prevBalance + debit - credit;
                prevBalance = balanceExcel;
            }

            // Ambil kategori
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

            // Save Transaction - GUNAKAN SALDO DARI EXCEL
            await new Transaction({
                seq: i,
                date: dateStr,
                description,
                debit,
                credit,
                balance: balanceExcel, // Pakai saldo dari Excel, bukan hasil hitung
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
                    seq: i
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
                    seq: i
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
                    seq: i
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
                    seq: i
                }).save();
            }

            imported++;
            
            if (imported % 50 === 0) {
                console.log(`   ⏳ ${imported} transaksi diimport...`);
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

        // Sample check
        const firstTx = await Transaction.findOne().sort({ seq: 1 });
        const lastTx = await Transaction.findOne().sort({ seq: -1 });
        
        console.log('\n🔍 SAMPLE CHECK:');
        console.log('   First:', firstTx.description.substring(0, 50));
        console.log('   Last:', lastTx.description.substring(0, 50));

        process.exit(0);
    } catch (error) {
        console.error('❌ ERROR:', error);
        process.exit(1);
    }
}

importBukuKasJanuari();
