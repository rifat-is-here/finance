const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

const NAMES = [
    "Amril", "Suhadi", "Sugeng", "Sukijo", "Tunut", 
    "Sigit Heri Prastowo", "Sumarjono", "Sutan Agus Triendy", 
    "Padmawati", "Paiman", "Jumino", "Tukijan", "Wagiman",
    "Suparman", "Agus Riyanto", "Supardi", "Sumardi", 
    "Siti Fatimah", "Sutrisno", "Purwono", "Sugiono", 
    "Sunadi", "Tugiyo", "Mugiono", "Sulastri", 
    "Saan Sari", "Podo"
];

async function seedMembers() {
    let connection;
    try {
        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'kpt_cooperative'
        });

        console.log('✅ Connected to MySQL');

        // Fetch existing master data
        const [jabatans] = await connection.query('SELECT kode FROM master_jabatan');
        const [kelompoks] = await connection.query('SELECT kode FROM master_kelompok');
        const [wilayahs] = await connection.query('SELECT kode FROM master_wilayah');
        const [tempats] = await connection.query('SELECT kode FROM master_tempat_tinggal');

        if (!jabatans.length || !kelompoks.length || !wilayahs.length || !tempats.length) {
            throw new Error('Master data is incomplete. Please ensure Jabatan, Kelompok, Wilayah, and Tempat have at least one entry.');
        }

        console.log('🧹 Clearing existing anggota data to insert exactly 27 clean members...');
        await connection.query('DELETE FROM anggota');
        await connection.query('ALTER TABLE anggota AUTO_INCREMENT = 1');

        console.log(`👥 Inserting ${NAMES.length} members...`);

        // Helper to get random item from array
        const getRandom = (arr) => arr[Math.floor(Math.random() * arr.length)].kode;

        // Group counters to generate sequential nomor_urut per group combination
        const urutCounters = {};

        for (let i = 0; i < NAMES.length; i++) {
            const nama = NAMES[i];
            
            // For the first 3, let's make them Pengurus/Ketua if possible, otherwise random
            // Let's just be random for simplicity but use the existing master codes
            const kode_jabatan = getRandom(jabatans);
            const kode_kelompok = getRandom(kelompoks);
            const kode_wilayah = getRandom(wilayahs);
            const kode_tempat = getRandom(tempats);

            const counterKey = `${kode_jabatan}-${kode_kelompok}-${kode_wilayah}-${kode_tempat}`;
            if (!urutCounters[counterKey]) urutCounters[counterKey] = 0;
            urutCounters[counterKey]++;
            const nomor_urut = urutCounters[counterKey];

            // Generate NIK (dummy) and Phone (dummy)
            const nik = '18010' + Math.floor(10000000000 + Math.random() * 90000000000).toString();
            const phone = '08' + Math.floor(100000000 + Math.random() * 900000000).toString();
            const alamat = 'Dusun ' + Math.floor(1 + Math.random() * 5) + ', Rt ' + Math.floor(1 + Math.random() * 10) + '/Rw ' + Math.floor(1 + Math.random() * 5);

            await connection.query(
                `INSERT INTO anggota 
                (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon, alamat) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat, nomor_urut, nama, nik, phone, alamat]
            );
        }

        const [results] = await connection.query('SELECT id, nomor_anggota_string, nama_lengkap FROM anggota');
        console.log(`✅ Successfully inserted ${results.length} members.`);
        console.table(results);

    } catch (e) {
        console.error('❌ Error during seeding:', e);
    } finally {
        if (connection) await connection.end();
    }
}

seedMembers();
