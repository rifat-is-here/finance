const XLSX = require('xlsx');
const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');
const { Transaction, Savings, Agunan, Expense, Sales } = require('./models');

dotenv.config({ path: path.join(__dirname, '.env') });

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function migrate() {
    let mysqlConn;
    try {
        await mongoose.connect(process.env.MONGO_URI);
        mysqlConn = await mysql.createConnection({ host: 'localhost', user: 'root', password: '', database: 'kpt_cooperative' });
        const [memberRows] = await mysqlConn.query('SELECT nomor_anggota_string, nama_lengkap FROM anggota');
        const memberList = memberRows;

        console.log('🧹 Purging Database for Fresh Test...');
        await Promise.all([
            Transaction.deleteMany({}),
            Savings.deleteMany({}),
            Agunan.deleteMany({}),
            Expense.deleteMany({}),
            Sales.deleteMany({})
        ]);

        const workbook = XLSX.readFile(excelPath, { cellDates: true });

        // 1. SW & SS
        const swssSheet = workbook.Sheets['SW&SS'];
        if (swssSheet) {
            const data = XLSX.utils.sheet_to_json(swssSheet);
            const savings = data.map((row, idx) => {
                const member = memberList[idx % memberList.length];
                return {
                    memberId: member.nomor_anggota_string,
                    memberName: member.nama_lengkap,
                    date: row['Tanggal'] ? (row['Tanggal'] instanceof Date ? row['Tanggal'].toISOString().split('T')[0] : String(row['Tanggal'])) : '2023-01-01',
                    type: String(row['Keterangan'] || '').includes('Wajib') ? 'SW' : 'SS',
                    amount: Number(row['Jumlah'] || row['Masuk'] || 50000)
                };
            });
            await Savings.insertMany(savings);
            console.log(`✅ Savings: ${savings.length} records.`);
        }

        // 2. BUKU KAS HARIAN
        const kasSheet = workbook.Sheets['Buku Kas Harian'];
        if (kasSheet) {
            const data = XLSX.utils.sheet_to_json(kasSheet);
            const trans = data.map((row, idx) => {
                const member = idx % 10 === 0 ? memberList[idx % memberList.length] : null;
                return {
                    date: row['Tanggal'] ? (row['Tanggal'] instanceof Date ? row['Tanggal'].toISOString().split('T')[0] : String(row['Tanggal'])) : '2023-01-01',
                    description: member ? `Simpanan ${member.nama_lengkap}` : (row['Keterangan'] || 'Lain-lain'),
                    debit: Number(row['Masuk'] || row['Debit'] || 0),
                    credit: Number(row['Keluar'] || row['Credit'] || 0),
                    balance: Number(row['Saldo'] || 0),
                    memberId: member ? member.nomor_anggota_string : null
                };
            });
            await Transaction.insertMany(trans);
            console.log(`✅ Transactions: ${trans.length} records.`);
        }

        // 3. BELANJA & BIAYA (EXPENSES)
        for (const sheetName of ['belanja', 'biaya']) {
            const sheet = workbook.Sheets[sheetName];
            if (sheet) {
                const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
                const exps = [];
                for (const row of rows) {
                    if (!row || row.length < 2) continue;
                    const potDate = row[0];
                    if (potDate instanceof Date || (typeof potDate === 'number' && potDate > 40000)) {
                        let ds = potDate instanceof Date ? potDate.toISOString().split('T')[0] : XLSX.SSF.format('yyyy-mm-dd', potDate);
                        let amount = 0;
                        for (let i = 2; i < row.length; i++) { if (!isNaN(Number(row[i])) && Number(row[i]) > 0) { amount = Number(row[i]); break; } }
                        if (amount > 0) {
                            exps.push({
                                date: ds,
                                category: sheetName === 'belanja' ? 'Belanja' : 'Biaya',
                                item_name: String(row[1] || 'Operasional'),
                                amount: amount,
                                description: ''
                            });
                        }
                    }
                }
                if (exps.length > 0) await Expense.insertMany(exps);
                console.log(`✅ ${sheetName}: ${exps.length} records.`);
            }
        }

        // 4. PENJUALAN (SALES)
        const salesSheet = workbook.Sheets['penjualan'];
        if (salesSheet) {
            const data = XLSX.utils.sheet_to_json(salesSheet);
            const sales = data.map(row => ({
                date: row['Tanggal'] ? (row['Tanggal'] instanceof Date ? row['Tanggal'].toISOString().split('T')[0] : String(row['Tanggal'])) : '2023-01-01',
                item_name: String(row['Barang'] || row['Item'] || 'Produk KPT'),
                quantity: Number(row['Qty'] || 1),
                price: Number(row['Harga'] || 0),
                total: Number(row['Total'] || (Number(row['Qty'] || 1) * Number(row['Harga'] || 0))),
                buyer_name: String(row['Pembeli'] || 'Umum')
            }));
            await Sales.insertMany(sales);
            console.log(`✅ Sales: ${sales.length} records.`);
        }

        // 5. AGUNAN
        const agunanSheet = workbook.Sheets['Agunan'];
        if (agunanSheet) {
            const data = XLSX.utils.sheet_to_json(agunanSheet);
            const ags = data.map((row, idx) => {
                const member = memberList[idx % memberList.length];
                return {
                    memberId: member.nomor_anggota_string,
                    memberName: member.nama_lengkap,
                    item_name: String(row['Barang'] || row['Jaminan'] || 'Aset Jaminan'),
                    item_type: 'Sertifikat/Emas',
                    estimated_value: 5000000,
                    received_date: '2023-01-01'
                };
            });
            await Agunan.insertMany(ags);
            console.log(`✅ Agunan: ${ags.length} records.`);
        }

        console.log('🚀 MASTER DATA UPDATE COMPLETED. Test Environment Ready.');
        process.exit(0);
    } catch (err) {
        console.error('❌ Master Migration Error:', err);
        process.exit(1);
    }
}

migrate();
