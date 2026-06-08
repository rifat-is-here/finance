const xlsx = require('xlsx');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');

dotenv.config();

// CONFIGURATION
const EXCEL_FILENAME = 'DATA_KOPERASI.xlsx'; // Ganti dengan nama file Excel kamu
const DB_CONFIG = {
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'kpt_cooperative'
};

/*
    EXPECTED EXCEL STRUCTURE (Sheets):
    1. Sheet "Jabatan" -> Column: nama_jabatan
    2. Sheet "Kelompok" -> Column: nama_kelompok
    3. Sheet "Wilayah" -> Column: nama_wilayah
    4. Sheet "TempatTinggal" -> Column: nama_tempat
*/

async function importFromExcel() {
    const filePath = path.join(__dirname, '..', EXCEL_FILENAME);
    
    if (!fs.existsSync(filePath)) {
        console.error(`❌ File Excel tidak ditemukan: ${filePath}`);
        console.log('Silakan copy file Excel kamu ke folder project ini dan rename jadi "DATA_KOPERASI.xlsx"');
        return;
    }

    console.log('📂 Membaca file Excel...');
    const workbook = xlsx.readFile(filePath);
    const connection = await mysql.createConnection(DB_CONFIG);

    try {
        // MAIAN-STYLE HELPER
        const processSheet = async (sheetName, tableName, colName) => {
            if (workbook.Sheets[sheetName]) {
                const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
                console.log(`Processing ${sheetName}: ${data.length} rows...`);
                
                for (const row of data) {
                    const value = row[colName] || row[Object.keys(row)[0]]; // Use specified col or first col
                    if (value) {
                        try {
                            await connection.execute(`INSERT INTO ${tableName} (${colName}) VALUES (?)`, [value]);
                        } catch (e) {
                            if (e.code !== 'ER_DUP_ENTRY') console.log(`Error inserting ${value}: ${e.message}`);
                        }
                    }
                }
                console.log(`✅ ${sheetName} Done.`);
            } else {
                console.log(`⚠️ Sheet "${sheetName}" tidak ditemukan.`);
            }
        };

        await processSheet('Jabatan', 'master_jabatan', 'nama_jabatan');
        await processSheet('Kelompok', 'master_kelompok', 'nama_kelompok');
        await processSheet('Wilayah', 'master_wilayah', 'nama_wilayah');
        await processSheet('TempatTinggal', 'master_tempat_tinggal', 'nama_tempat');

        console.log('\n🎉 Import Selesai! Master Data sudah terisi.');
        console.log('Kode (01, 02, etc) otomatis digenerate oleh database.');

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await connection.end();
    }
}

importFromExcel();
