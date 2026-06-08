const mysql = require('mysql2/promise');

async function checkDB() {
    console.log("Testing MySQL Connection...");
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: '',
            database: 'kpt_cooperative'
        });
        console.log("✅ Connection Successful!");
        
        const [rows] = await connection.execute('SHOW TABLES');
        console.log("📂 Tables found in DB:", rows.map(r => Object.values(r)[0]));

        await connection.end();
    } catch (err) {
        console.error("❌ Connection Failed:", err.message);
        console.log("Hint: Did you import the .sql file? Is XAMPP MySQL running?");
    }
}

checkDB();
