const XLSX = require('xlsx');
const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const { Savings, Transaction } = require('./models');
require('dotenv').config();

const excelPath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

async function importMembersAndResetSavings() {
    let connection;
    try {
        console.log('🚀 MEMULAI PROSES IMPORT MEMBER & RESET SIMPANAN...');

        // 1. KONEKSI DATA
        await mongoose.connect(process.env.MONGO_URI);
        connection = await mysql.createConnection({
            host: 'localhost', user: 'root', password: '', database: 'kpt_cooperative'
        });
        console.log('✅ Connected to MongoDB & MySQL');

        // 2. CLEAR DATA LAMA
        console.log('\n🧹 Membersihkan data lama...');
        
        // Clear Savings di Mongo
        await Savings.deleteMany({});
        console.log('   ✅ MongoDB: Collection "savings" dikosongkan.');

        // Clear Members di MySQL
        await connection.query('DELETE FROM anggota');
        // Reset Auto Increment id jika perlu
        await connection.query('ALTER TABLE anggota AUTO_INCREMENT = 1');
        console.log('   ✅ MySQL: Tabel "anggota" dikosongkan.');

        // 3. BACA EXCEL
        console.log('\n📖 Membaca Excel Sheet "SW&SS"...');
        const workbook = XLSX.readFile(excelPath);
        const sheet = workbook.Sheets['SW&SS'];
        // Data mulai row 4 (Header), Row 5 (Data) -> Index 4 (Data)
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        // Ambil 20 data pertama (mulai index 4)
        let count = 0;
        let imported = 0;

        for (let i = 4; i < data.length; i++) {
            const row = data[i];
            if (!row || !row[1]) continue; // Skip empty rows

            const noAnggotaRaw = String(row[1]); // Col 1: NO. ANGGOTA (e.g. "001")
            const nama = String(row[2]).trim().toUpperCase(); // Col 2: NAMA
            const simpananPokok = Number(row[3]) || 0; // Col 3
            const simpananWajib = Number(row[4]) || 0; // Col 4
            
            console.log(`   Processing: [${noAnggotaRaw}] ${nama}`);

            // 4. INSERT MEMBER (MySQL)
            // Gunakan default codes
            const k_jab = '01'; // Anggota
            const k_kel = '01'; // Kelompok 01
            const k_wil = '01'; // Wilayah 01
            const k_temp = '01'; // Tempat 01
            const no_urut = count + 1;
            
            // Generate Smart ID: 01.01.01.01.001
            // Atau gunakan No Anggota Excel sebagai override?
            // User minta "Smart System", jadi kita generate Smart ID tapi simpan No Lama di `nik` atau field lain?
            // Tapi user minta "mengikuti excel".
            // Kita akan gunakan format Smart System sebagai Primary ID, tapi No Anggota Excel kita simpan di `nomor_anggota_string` (override).
            
            const smartID = noAnggotaRaw.length < 5 ? noAnggotaRaw : `MEMBER-${noAnggotaRaw}`; 
            // Kita pakai No Anggota Excel saja sebagai ID agar di kartu sama persis.
            
            await connection.query(
                `INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nomor_anggota_string, nama_lengkap, nik, nomor_telepon, alamat) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [k_jab, k_kel, k_wil, k_temp, no_urut, noAnggotaRaw, nama, '-', '-', 'Alamat Default Import']
            );

            // 5. INSERT SAVINGS (MongoDB)
            // Simpanan Pokok
            if (simpananPokok > 0) {
                await new Savings({
                    memberId: noAnggotaRaw,
                    memberName: nama,
                    date: '2023-01-01',
                    type: 'pokok',
                    amount: simpananPokok,
                    seq: 1
                }).save();
            }

            // Simpanan Wajib
            if (simpananWajib > 0) {
                await new Savings({
                    memberId: noAnggotaRaw,
                    memberName: nama,
                    date: '2023-01-01',
                    type: 'wajib',
                    amount: simpananWajib,
                    seq: 2
                }).save();
            }

            count++;
            imported++;
        }

        console.log(`\n✅ SUKSES IMPORT ${imported} MEMBER & SIMPANAN.`);
        
        process.exit(0);

    } catch (e) {
        console.error('❌ ERROR:', e);
        process.exit(1);
    } finally {
        if (connection) await connection.end();
    }
}

importMembersAndResetSavings();
