const mysql = require('mysql2/promise');
require('dotenv').config();

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative',
    multipleStatements: true
};

async function setupMysqlArchitecture() {
    let conn;
    try {
        console.log('🚧 UPGRADING ARCHITECTURE TO MySQL DRIVER...');
        conn = await mysql.createConnection(DB_CONFIG);

        const schema = `
        -- 1. TRANSAKSI (Main Ledger)
        DROP TABLE IF EXISTS transaksi;
        CREATE TABLE transaksi (
            id INT AUTO_INCREMENT PRIMARY KEY,
            seq INT,
            date DATE,
            description TEXT,
            debit DECIMAL(15, 2) DEFAULT 0,
            credit DECIMAL(15, 2) DEFAULT 0,
            balance DECIMAL(15, 2) DEFAULT 0,
            member_id VARCHAR(50),
            category VARCHAR(100), -- Comma separated or single primary category
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        -- 2. AGUNAN (Assets)
        DROP TABLE IF EXISTS agunan;
        CREATE TABLE agunan (
            id INT AUTO_INCREMENT PRIMARY KEY,
            member_id VARCHAR(50),
            member_name VARCHAR(100),
            asset_type VARCHAR(50),
            description TEXT,
            market_value DECIMAL(15, 2),
            asset_value DECIMAL(15, 2), -- Taksiran Sistem
            voluntary_value DECIMAL(15, 2), -- Simpanan Sukarela
            status VARCHAR(20) DEFAULT 'Stored',
            application_date DATE,
            received_date DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        -- 3. SIMPANAN (Savings Logs)
        DROP TABLE IF EXISTS simpanan;
        CREATE TABLE simpanan (
            id INT AUTO_INCREMENT PRIMARY KEY,
            member_id VARCHAR(50),
            member_name VARCHAR(100),
            date DATE,
            type VARCHAR(50), -- Wajib, Pokok, Sukarela
            amount DECIMAL(15, 2),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        `;

        await conn.query(schema);
        console.log('✅ MySQL Tables Created (transaksi, agunan, simpanan).');

        // --- SEEDING DATA ---
        console.log('🌱 Seeding Data to MySQL...');
        
        const [members] = await conn.query('SELECT nomor_anggota_string, nama_lengkap FROM anggota');
        if(members.length === 0) throw new Error('No members found in anggota table!');

        // Helpers
        const randomDate = (y) => {
            const start = new Date(y, 0, 1);
            const end = new Date(y, 11, 31);
            return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime())).toISOString().split('T')[0];
        };

        // A. Seed Agunan
        const assetTypes = ['Sertifikat Tanah', 'BPKB Mobil', 'BPKB Motor', 'Emas', 'SK PNS'];
        for(let i=0; i<40; i++) {
            const m = members[Math.floor(Math.random() * members.length)];
            const val = 5000000 + Math.random() * 50000000;
            await conn.execute(
                `INSERT INTO agunan (member_id, member_name, asset_type, description, market_value, asset_value, voluntary_value, status, application_date, received_date) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    m.nomor_anggota_string, m.nama_lengkap, 
                    ['Sertifikat', 'BPKB', 'Emas'][Math.floor(Math.random()*3)],
                    `Jaminan ${assetTypes[Math.floor(Math.random()*assetTypes.length)]}`,
                    val * 1.2, val, val * 0.1,
                    Math.random() > 0.8 ? 'Tertebus' : 'Stored',
                    randomDate(2023), randomDate(2023)
                ]
            );
        }

        // B. Seed Transaksi (2023-2025)
        let balance = 0;
        let seq = 1;
        const years = [2023, 2024, 2025];
        
        // Batch arrays
        let txnValues = [];

        for(const y of years) {
            // Generate ~50 transactions per month
            for(let m=1; m<=12; m++) {
                const monthStr = m.toString().padStart(2, '0');
                const daysInMonth = new Date(y, m, 0).getDate();
                
                for(let k=0; k<15; k++) {
                    const day = Math.floor(Math.random() * daysInMonth) + 1;
                    const date = `${y}-${monthStr}-${day.toString().padStart(2, '0')}`;
                    const mem = members[Math.floor(Math.random() * members.length)];
                    
                    // Simpanan
                    const amtIn = 50000 + Math.floor(Math.random() * 50) * 10000;
                    balance += amtIn;
                    txnValues.push([seq++, date, `Setoran Simpanan - ${mem.nama_lengkap}`, amtIn, 0, balance, mem.nomor_anggota_string, 'Simpanan']);
                    
                    // Penjualan (Income)
                    const sales = 100000 + Math.floor(Math.random() * 100) * 5000;
                    balance += sales;
                    txnValues.push([seq++, date, `Penjualan Toko Harian`, sales, 0, balance, null, 'Penjualan']);

                    // Biaya (Expense)
                    if(k % 3 === 0) {
                        const exp = 500000 + Math.floor(Math.random() * 20) * 50000;
                        balance -= exp;
                        txnValues.push([seq++, date, `Biaya Operasional`, 0, exp, balance, null, 'Biaya']);
                    }
                }
            }
        }

        // Insert in batches
        const chunkSize = 1000;
        for (let i = 0; i < txnValues.length; i += chunkSize) {
            const chunk = txnValues.slice(i, i + chunkSize);
            const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(',');
            await conn.query(
                `INSERT INTO transaksi (seq, date, description, debit, credit, balance, member_id, category) VALUES ${placeholders}`,
                chunk.flat()
            );
        }

        console.log(`✅ ${txnValues.length} Transactions Seeded to MySQL.`);
        console.log('🚀 SYSTEM UPGRADED: MySQL is now the primary data driver.');

    } catch (e) {
        console.error('❌ Upgrade Failed:', e);
    } finally {
        if(conn) conn.end();
    }
}

setupMysqlArchitecture();
