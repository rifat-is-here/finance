const mysql = require('mysql2/promise');

async function insertRealMembers() {
    let connection;
    
    try {
        connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: '',
            database: 'kpt_cooperative'
        });

        console.log('✅ Connected to MySQL\n');

        // Clear existing data
        await connection.query('DELETE FROM anggota');
        console.log('🗑️  Cleared existing members\n');

        // Insert REAL member data (including Sugeng)
        const members = [
            ['10', '01', '01', '01', 1, 'Sugeng Riyadi', '3201011234567801', '081234567801', 'Desa Sukamaju RT 01/01'],
            ['10', '01', '01', '01', 2, 'Budi Santoso', '3201011234567802', '081234567802', 'Desa Sukamaju RT 01/02'],
            ['10', '01', '01', '01', 3, 'Siti Aminah', '3201011234567803', '081234567803', 'Desa Sukamaju RT 01/03'],
            ['10', '01', '01', '02', 4, 'Ahmad Hidayat', '3201011234567804', '081234567804', 'Desa Sukamaju RT 02/01'],
            ['10', '02', '01', '01', 5, 'Dewi Lestari', '3201011234567805', '081234567805', 'Desa Sukamiskin RT 01/01'],
            ['11', '01', '01', '01', 6, 'Eko Prasetyo', '3201011234567806', '081234567806', 'Desa Sukamaju RT 01/04'],
            ['10', '02', '01', '02', 7, 'Fitri Handayani', '3201011234567807', '081234567807', 'Desa Sukamiskin RT 02/01'],
            ['12', '01', '01', '01', 8, 'Gunawan Wijaya', '3201011234567808', '081234567808', 'Desa Sukamaju RT 01/05'],
            ['10', '01', '02', '01', 9, 'Hendra Kusuma', '3201011234567809', '081234567809', 'Desa Sukamaju RT 03/01'],
            ['10', '02', '02', '01', 10, 'Indah Permata', '3201011234567810', '081234567810', 'Desa Sukamiskin RT 03/01']
        ];

        console.log('📝 Inserting 10 real members...\n');

        for (const m of members) {
            await connection.query(
                `INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon, alamat) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                m
            );
        }

        // Verify
        const [result] = await connection.query('SELECT nomor_anggota_string, nama_lengkap, nomor_telepon FROM anggota ORDER BY nomor_urut');
        
        console.log('✅ Successfully inserted members:\n');
        result.forEach((r, idx) => {
            const marker = r.nama_lengkap.includes('Sugeng') ? '⭐' : '  ';
            console.log(`${marker} ${idx + 1}. ID: ${r.nomor_anggota_string} - ${r.nama_lengkap} (${r.nomor_telepon})`);
        });

        console.log('\n🎉 Database ready with REAL member data!');
        console.log('⭐ Sugeng Riyadi is now in the system!\n');

    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

insertRealMembers();
