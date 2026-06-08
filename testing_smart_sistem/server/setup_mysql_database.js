const mysql = require('mysql2/promise');

async function setupDatabase() {
    let connection;
    
    try {
        // Connect to MySQL without selecting database first
        connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: '' // Ganti jika ada password
        });

        console.log('✅ Connected to MySQL');

        // Drop and create database
        console.log('\n🗑️  Dropping old database if exists...');
        await connection.query('DROP DATABASE IF EXISTS kpt_cooperative');
        
        console.log('📦 Creating new database...');
        await connection.query('CREATE DATABASE kpt_cooperative');
        await connection.query('USE kpt_cooperative');

        // Create tables
        console.log('\n📋 Creating tables...');
        
        // 1. Master Jabatan
        await connection.query(`
            CREATE TABLE master_jabatan (
                kode CHAR(2) PRIMARY KEY,
                nama_jabatan VARCHAR(100) NOT NULL
            )
        `);
        console.log('  ✅ Table master_jabatan created');

        // 2. Master Kelompok
        await connection.query(`
            CREATE TABLE master_kelompok (
                kode CHAR(2) PRIMARY KEY,
                nama_kelompok VARCHAR(100) NOT NULL
            )
        `);
        console.log('  ✅ Table master_kelompok created');

        // 3. Master Wilayah
        await connection.query(`
            CREATE TABLE master_wilayah (
                kode CHAR(2) PRIMARY KEY,
                nama_wilayah VARCHAR(100) NOT NULL
            )
        `);
        console.log('  ✅ Table master_wilayah created');

        // 4. Master Tempat Tinggal
        await connection.query(`
            CREATE TABLE master_tempat_tinggal (
                kode CHAR(2) PRIMARY KEY,
                nama_tempat VARCHAR(100) NOT NULL
            )
        `);
        console.log('  ✅ Table master_tempat_tinggal created');

        // 5. Anggota (Main table)
        await connection.query(`
            CREATE TABLE anggota (
                id INT AUTO_INCREMENT PRIMARY KEY,
                kode_jabatan CHAR(2),
                kode_kelompok CHAR(2),
                kode_wilayah CHAR(2),
                kode_tempat_tinggal CHAR(2),
                nomor_urut INT(3) UNSIGNED ZEROFILL NOT NULL,
                nomor_anggota_string CHAR(11) GENERATED ALWAYS AS (
                    CONCAT(
                        IFNULL(kode_jabatan, '00'),
                        IFNULL(kode_kelompok, '00'),
                        IFNULL(kode_wilayah, '00'),
                        IFNULL(kode_tempat_tinggal, '00'),
                        LPAD(nomor_urut, 3, '0')
                    )
                ) STORED,
                nama_lengkap VARCHAR(255) NOT NULL,
                nik VARCHAR(16),
                nomor_telepon VARCHAR(15),
                alamat TEXT,
                tanggal_input TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (kode_jabatan) REFERENCES master_jabatan(kode),
                FOREIGN KEY (kode_kelompok) REFERENCES master_kelompok(kode),
                FOREIGN KEY (kode_wilayah) REFERENCES master_wilayah(kode),
                FOREIGN KEY (kode_tempat_tinggal) REFERENCES master_tempat_tinggal(kode)
            )
        `);
        console.log('  ✅ Table anggota created');

        // Insert seed data
        console.log('\n🌱 Inserting seed data...');
        
        await connection.query(`
            INSERT INTO master_jabatan (kode, nama_jabatan) VALUES 
            ('10', 'Anggota Biasa'),
            ('11', 'Pengurus'),
            ('12', 'Ketua Kelompok')
        `);
        console.log('  ✅ Master jabatan seeded');

        await connection.query(`
            INSERT INTO master_kelompok (kode, nama_kelompok) VALUES 
            ('01', 'Kelompok Makmur 1'),
            ('02', 'Kelompok Sejahtera 2')
        `);
        console.log('  ✅ Master kelompok seeded');

        await connection.query(`
            INSERT INTO master_wilayah (kode, nama_wilayah) VALUES 
            ('01', 'Desa Sukamaju'),
            ('02', 'Desa Sukamiskin')
        `);
        console.log('  ✅ Master wilayah seeded');

        await connection.query(`
            INSERT INTO master_tempat_tinggal (kode, nama_tempat) VALUES 
            ('01', 'Dusun Utara'),
            ('02', 'Dusun Selatan')
        `);
        console.log('  ✅ Master tempat tinggal seeded');

        // Insert sample anggota
        console.log('\n👥 Inserting sample anggota...');
        await connection.query(`
            INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon, alamat) 
            VALUES 
            ('10', '01', '01', '01', 1, 'Budi Santoso', '3201012345678901', '081234567890', 'Jl. Mawar No. 1'),
            ('10', '01', '01', '01', 2, 'Siti Aminah', '3201012345678902', '081234567891', 'Jl. Melati No. 2'),
            ('10', '02', '01', '02', 3, 'Ahmad Hidayat', '3201012345678903', '081234567892', 'Jl. Kenanga No. 3')
        `);

        // Verify inserted data
        const [rows] = await connection.query('SELECT nomor_anggota_string, nama_lengkap, nomor_telepon FROM anggota');
        
        console.log('\n📊 Sample anggota inserted:');
        rows.forEach(row => {
            console.log(`  ✅ ID: ${row.nomor_anggota_string} - ${row.nama_lengkap} (${row.nomor_telepon})`);
        });

        console.log('\n🎉 Database setup completed successfully!');
        console.log('\n📝 Summary:');
        console.log('  - Database: kpt_cooperative');
        console.log('  - Tables: 5 (master_jabatan, master_kelompok, master_wilayah, master_tempat_tinggal, anggota)');
        console.log('  - Sample Members: 3');
        console.log('\n💡 Next step: Restart your server with "node index.js"');

    } catch (error) {
        console.error('\n❌ Error:', error.message);
        console.error('\n💡 Tips:');
        console.error('  - Pastikan XAMPP MySQL sudah running');
        console.error('  - Cek username/password MySQL di script ini (line 7-8)');
        console.error('  - Pastikan port MySQL 3306 tidak diblokir');
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

setupDatabase();
