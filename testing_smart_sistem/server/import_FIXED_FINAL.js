const XLSX = require('xlsx');
const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales } = require('./models');
require('dotenv').config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

function parseValue(val) {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    const cleaned = String(val)
        .replace(/Rp\s*/g, '')
        .replace(/\./g, '')
        .replace(/,/g, '')
        .replace(/\s/g, '')
        .trim();
    return Number(cleaned) || 0;
}

async function importFixedFinal() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB\n');

        // BACA SEBAGAI TEXT AGAR TANGGAL (1-Jan-23) TERBACA BENAR
        // (Karena di Excel aslinya date objectnya 31 Des 2022)
        const workbook = XLSX.readFile(excelPath, { cellDates: false, cellText: true });
        const sheet = workbook.Sheets['Buku Kas Harian'];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false });

        console.log('📊 IMPORT JANUARI 2023 - FIXED FINAL (TEXT DATE & VALUE)\n');

        let imported = 0;
        let seq = 1;

        // Data dimulai dari row index 7
        for (let i = 7; i < data.length; i++) {
            const row = data[i];
            if (!row || !row[1]) continue;

            const description = String(row[1] || '').trim();
            const tglText = String(row[0] || '').trim();
            
            // Parse tanggal: harapkan "1-Jan-23", "2-Jan-23", dst
            let dateStr = '';
            
            if (tglText.includes('Jan-23')) {
                const parts = tglText.split('-');
                const day = parts[0];
                // "1-Jan-23" -> 2023-01-01
                dateStr = `2023-01-${String(day).padStart(2, '0')}`;
            } else if (tglText.includes('Feb-23')) {
                console.log(`\n⏹️  Berhenti di row ${i} (Februari 2023)`);
                break;
            } else {
                continue; // Skip format lain
            }

            // Parse nilai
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

            // Categories
            const categories = [];
            if (vSimpanan > 0) categories.push('Simpan');
            if (vHutang > 0) categories.push('Hutang');
            if (vBelanja > 0) categories.push('Belanja');
            if (vPenjualan > 0) categories.push('Penjualan');
            if (vBiaya > 0) categories.push('Biaya');
            if (vPiutang > 0) categories.push('Piutang');
            if (vCek > 0) categories.push('Cek');

            // Member ID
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

            // Populate koleksi lain (kecuali Saldo Awal)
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
            
            if (imported % 50 === 0) console.log(`   ⏳ ${imported} transaksi...`);
        }

        console.log('\n✅ IMPORT SELESAI!');
        console.log(`   📊 Total: ${imported} transaksi`);

        console.log('\n🔍 SAMPLE CHECK:');
        const first3 = await Transaction.find().sort({ seq: 1 }).limit(3);
        first3.forEach(tx => {
            console.log(`${tx.seq}. [${tx.date}] ${tx.description.substring(0, 40)}... Rp ${tx.balance.toLocaleString()}`);
        });

        process.exit(0);
    } catch (error) {
        console.error('❌ ERROR:', error);
        process.exit(1);
    }
}

importFixedFinal();
