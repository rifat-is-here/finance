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
        
        await Expense.deleteMany({});
        const workbook = XLSX.readFile(excelPath, { cellDates: true });

        // ROBUST PARSER FOR BELANJA & BIAYA
        for (const sheetName of ['belanja', 'biaya']) {
            const sheet = workbook.Sheets[sheetName];
            if (sheet) {
                const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
                const exps = [];
                console.log(`Scanning sheet: ${sheetName}...`);
                
                for (const row of rows) {
                    if (!row || row.length < 2) continue;

                    const potentialDate = row[0];
                    const isDate = potentialDate instanceof Date;
                    const isDateStr = typeof potentialDate === 'string' && potentialDate.match(/^\d{4}/); // Start with year
                    const isSerialDate = typeof potentialDate === 'number' && potentialDate > 40000; // Excel Serial

                    if (isDate || isDateStr || isSerialDate) {
                        let dateStr;
                        if (isDate) dateStr = potentialDate.toISOString().split('T')[0];
                        else if (isSerialDate) {
                            const dateObj = XLSX.SSF.parse_date_code(potentialDate);
                            dateStr = `${dateObj.y}-${String(dateObj.m).padStart(2, '0')}-${String(dateObj.d).padStart(2, '0')}`;
                        } else dateStr = String(potentialDate).substring(0, 10);

                        const desc = row[1] || 'Operasional';
                        // Ambil angka pertama yang ketemu setelah kolom keterangan
                        let amount = 0;
                        for (let i = 2; i < row.length; i++) {
                            const val = Number(row[i]);
                            if (!isNaN(val) && val > 0) {
                                amount = val;
                                break;
                            }
                        }

                        if (amount > 0 && String(desc).toLowerCase() !== 'total' && String(desc).toLowerCase() !== 'keterangan') {
                            exps.push({
                                date: dateStr,
                                category: sheetName === 'belanja' ? 'Belanja' : 'Biaya',
                                item_name: String(desc),
                                amount: amount,
                                description: ''
                            });
                        }
                    }
                }

                if (exps.length > 0) {
                    await Expense.insertMany(exps);
                    console.log(`✅ Success: Added ${exps.length} records from ${sheetName}`);
                }
            }
        }

        console.log('🚀 FULL DATA UPDATE COMPLETED');
        const expCount = await Expense.countDocuments({});
        console.log('Final Expense Count in DB:', expCount);
        process.exit(0);
    } catch (err) {
        console.error('❌ Migration Error:', err);
        process.exit(1);
    }
}

migrate();
