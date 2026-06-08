const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkMembers() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'kpt_cooperative'
        });

        const [rows] = await connection.execute('SELECT COUNT(*) as count FROM anggota');
        console.log(`Member count: ${rows[0].count}`);
        
        if (rows[0].count > 0) {
            const [members] = await connection.execute('SELECT * FROM anggota LIMIT 5');
            console.log('Sample members:', members);
        }

        await connection.end();
    } catch (err) {
        console.error('Error:', err.message);
    }
}

checkMembers();
