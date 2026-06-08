const xlsx = require('xlsx');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function importMembers() {
    const db = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'kpt_cooperative'
    });

    try {
        const workbook = xlsx.readFile(excelPath);
        const sheet = workbook.Sheets['SW&SS'];
        const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

        // Member records start from row 5 (index 4)
        // Col 1: NO ANGGOTA, Col 2: NAMA
        const members = data.slice(5).filter(row => row[1] && row[2]);

        console.log(`Found ${members.length} members in Excel.`);

        for (const row of members) {
            const rawId = String(row[1]).trim(); // e.g. "001"
            const name = String(row[2]).trim();
            const urut = parseInt(rawId) || 0;

            if (!name || name === 'TOTAL') continue;

            // Check if exists
            const [existing] = await db.query('SELECT id FROM anggota WHERE nama_lengkap = ?', [name]);
            if (existing.length > 0) {
                console.log(`Skipping ${name} (already exists)`);
                continue;
            }

            // Insert into MySQL with default classification to generate smart ID
            // Safe values from master tables
            await db.query(
                `INSERT INTO anggota 
                (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, alamat) 
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                ['10', '01', '01', '01', urut, name, 'Alamat dari Excel']
            );
            console.log(`Imported: ${name} (#${urut})`);
        }

        console.log('✅ Member import finished!');
    } catch (err) {
        console.error('Error importing members:', err);
    } finally {
        await db.end();
    }
}

importMembers();
