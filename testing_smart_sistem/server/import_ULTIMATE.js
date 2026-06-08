const XLSX = require('xlsx');
const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales } = require('./models');
require('dotenv').config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

// Function untuk parse nilai dari format "Rp 1.338.909.327" atau number
function parseValue(val) {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    
    // Hilangkan "Rp", spasi, dan titik pemisah ribuan
    const cleaned = String(val)
        .replace(/Rp\s*/g, '')
        .replace(/\./g, '')
        .replace(/,/g, '')
        .replace(/\s/g, '')
        .trim();
    
    return Number(cleaned) || 0;
}

async function importFinalCorrect() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB\n');

        // Baca Excel dengan cellDates: true untuk tanggal, tapi kita akan parse manual
        const workbook = XLSX.readFile(excelPath, { cellDates: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        console.log('📊 IMPORT JANUARI 2023 - FINAL CORRECT\n');

        let imported = 0;
        let seq = 1;
        let currentMonth = null;

        // Data dimulai dari row index 7
        for (let i = 7; i < data.length; i++) {
            const row = data[i];
            
            // Skip jika tidak ada keterangan
            if (!row || !row[1]) continue;

            const description = String(row[1] || '').trim();
            
            // Parse tanggal
            const tgl = row[0];
            let dateStr = '';
            
            if (tgl instanceof Date) {
                const year = tgl.getFullYear();
                const month = tgl.getMonth() + 1;
                const day = tgl.getDate();
                
                // Track bulan
                if (currentMonth === null) {
                    currentMonth = month;
                } else if (month !== currentMonth && month > currentMonth) {
                    console.log(`\n⏹️  Berhenti di row ${i} (bulan ${month})`);
                    break;
                }
                
                // Format tanggal - SEMUA data dengan bulan yang sama dengan data pertama
                dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            } else {
                continue;
            }

            // Parse nilai dengan function khusus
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
        console.log(`   📊 Total: ${imported} transaksi`);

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
        console.log('\n🔍 SAMPLE 3 TRANSAKSI PERTAMA:');
        const first3 = await Transaction.find().sort({ seq: 1 }).limit(3);
        for (const tx of first3) {
            console.log(`\nSeq ${tx.seq}:`);
            console.log(`  Date: ${tx.date}`);
            console.log(`  Desc: ${tx.description.substring(0, 60)}`);
            console.log(`  Debit: Rp ${tx.debit.toLocaleString()}`);
            console.log(`  Credit: Rp ${tx.credit.toLocaleString()}`);
            console.log(`  Balance: Rp ${tx.balance.toLocaleString()}`);
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ ERROR:', error);
        process.exit(1);
    }
}

importFinalCorrect();
