const XLSX = require('xlsx');
const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales } = require('./models');
require('dotenv').config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function importJanuariBenar() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB\n');

        const workbook = XLSX.readFile(excelPath, { cellDates: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        console.log('📊 MEMULAI IMPORT JANUARI 2023...\n');

        let imported = 0;
        let skippedRows = [];

        // Data dimulai dari row index 7 (setelah header di row 5-6)
        for (let i = 7; i < data.length; i++) {
            const row = data[i];
            
            // Skip jika tidak ada keterangan
            if (!row || !row[1]) {
                skippedRows.push(i);
                continue;
            }

            // Parse tanggal
            const tgl = row[0];
            let dateStr = '';
            
            if (tgl instanceof Date) {
                dateStr = tgl.toISOString().split('T')[0];
            } else if (tgl) {
                const tglStr = String(tgl);
                // Handle format seperti "1-Jan-23"
                if (tglStr.includes('Jan') || tglStr.includes('2023-01')) {
                    if (tgl instanceof Date) {
                        dateStr = tgl.toISOString().split('T')[0];
                    } else {
                        // Coba parse manual
                        dateStr = '2023-01-01'; // Default
                    }
                }
            }

            // Filter HANYA Januari 2023
            if (!dateStr || !dateStr.startsWith('2023-01')) {
                if (imported > 0) {
                    console.log(`\n⏹️  Berhenti di row ${i} (sudah bukan Januari 2023)`);
                    break;
                }
                skippedRows.push(i);
                continue;
            }

            const description = String(row[1] || '').trim();
            
            // Parsing nilai dengan menghilangkan format Rp dan koma
            const parseValue = (val) => {
                if (!val) return 0;
                if (typeof val === 'number') return val;
                // Hilangkan "Rp", spasi, titik pemisah ribuan
                const cleaned = String(val).replace(/Rp\s*/g, '').replace(/\./g, '').replace(/,/g, '').trim();
                return Number(cleaned) || 0;
            };

            const debit = parseValue(row[2]);
            const credit = parseValue(row[3]);
            const balance = parseValue(row[4]);
            
            // Kolom kategori
            const vSimpanan = parseValue(row[5]);
            const vHutang = parseValue(row[6]);
            const vBelanja = parseValue(row[7]);
            const vPenjualan = parseValue(row[8]);
            const vBiaya = parseValue(row[9]);
            const vPiutang = parseValue(row[10]);
            const vCek = parseValue(row[11]);

            // Build categories
            const categories = [];
            if (vSimpanan > 0) categories.push('Simpan');
            if (vHutang > 0) categories.push('Hutang');
            if (vBelanja > 0) categories.push('Belanja');
            if (vPenjualan > 0) categories.push('Penjualan');
            if (vBiaya > 0) categories.push('Biaya');
            if (vPiutang > 0) categories.push('Piutang');
            if (vCek > 0) categories.push('Cek');

            // Extract member ID dari keterangan (format: (123))
            const memberIdMatch = description.match(/\((\d+)\)/);
            const memberId = memberIdMatch ? memberIdMatch[1] : null;

            // Simpan Transaction
            await new Transaction({
                seq: i,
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
                console.log(`   ⏳ ${imported} transaksi...`);
            }
        }

        console.log('\n✅ IMPORT SELESAI!');
        console.log(`   📊 Total: ${imported} transaksi Januari 2023`);
        console.log(`   ⏭️  Skipped: ${skippedRows.length} baris kosong/invalid`);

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

        // Sample check - ambil 5 transaksi pertama
        console.log('\n🔍 SAMPLE 5 TRANSAKSI PERTAMA:');
        const samples = await Transaction.find().sort({ seq: 1 }).limit(5);
        samples.forEach(tx => {
            console.log(`   ${tx.date} | ${tx.description.substring(0, 40)} | Saldo: ${tx.balance.toLocaleString()}`);
        });

        process.exit(0);
    } catch (error) {
        console.error('❌ ERROR:', error);
        process.exit(1);
    }
}

importJanuariBenar();
