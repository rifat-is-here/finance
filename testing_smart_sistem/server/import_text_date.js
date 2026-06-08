const XLSX = require('xlsx');
const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales } = require('./models');
require('dotenv').config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function importJanuariCorrect() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB\n');

        // Baca Excel TANPA cellDates agar tanggal tetap sebagai text
        const workbook = XLSX.readFile(excelPath, { cellDates: false, cellText: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false });

        console.log('📊 IMPORT JANUARI 2023 - BUKU KAS HARIAN\n');

        let imported = 0;
        let seq = 1;

        // Data dimulai dari row index 7
        for (let i = 7; i < data.length; i++) {
            const row = data[i];
            
            // Skip jika tidak ada keterangan
            if (!row || !row[1]) continue;

            const description = String(row[1] || '').trim();
            
            // Parse tanggal dari text (format: "1-Jan-23" atau "2-Jan-23")
            const tglText = String(row[0] || '').trim();
            let dateStr = '';
            
            // Convert format "1-Jan-23" ke "2023-01-01"
            if (tglText.includes('Jan-23')) {
                const day = tglText.split('-')[0];
                dateStr = `2023-01-${String(day).padStart(2, '0')}`;
            } else if (tglText.includes('Feb-23')) {
                // Sudah Februari, stop
                console.log(`\n⏹️  Berhenti di row ${i} (Februari 2023)`);
                break;
            } else {
                // Skip jika format tidak dikenali
                continue;
            }

            // Parse nilai
            const debit = Number(row[2]) || 0;
            const credit = Number(row[3]) || 0;
            const balance = Number(row[4]) || 0;
            
            // Kolom kategori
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

            // Simpan Transaction
            await new Transaction({
                seq: seq,
                date: dateStr,
                description,
                debit,
                credit,
                balance,
                memberId,
                categories
            }).save();

            // Populate koleksi lain (skip untuk saldo awal)
            const isSaldoAwal = description.includes('Saldo Bulan Desember 2022');
            
            if (!isSaldoAwal) {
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

        // Sample check
        console.log('\n🔍 SAMPLE 5 TRANSAKSI PERTAMA:');
        const first5 = await Transaction.find().sort({ seq: 1 }).limit(5);
        first5.forEach((tx, idx) => {
            console.log(`   ${idx+1}. ${tx.date} | ${tx.description.substring(0, 50)} | Saldo: Rp ${Math.round(tx.balance).toLocaleString()}`);
        });

        process.exit(0);
    } catch (error) {
        console.error('❌ ERROR:', error);
        process.exit(1);
    }
}

importJanuariCorrect();
