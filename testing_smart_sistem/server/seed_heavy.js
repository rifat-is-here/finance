const mysql = require('mysql2/promise');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

// CONFIG
const SAVINGS_COUNT_TO_GENERATE = 1000;
const MEMBERS_TO_GENERATE = 50;

// HELPERS
const random = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pad = (n) => String(n).padStart(2, '0');

// DATA DUMMY
const NAMES = [
    "Ahmad", "Budi", "Cahyo", "Dedi", "Eko", "Fajar", "Guntur", "Hendra", "Indra", "Joko",
    "Kartini", "Lestari", "Murni", "Ningsih", "Oki", "Putri", "Qori", "Ratna", "Sari", "Tuti",
    "Umar", "Vina", "Wati", "Xena", "Yanto", "Zainal", "Agus", "Bambang", "Cecep", "Doni"
];
const SURNAMES = [
    "Santoso", "Wijaya", "Saputra", "Hidayat", "Pratama", "Nugroho", "Wibowo", "Kusuma", "Purnomo", "Setiawan",
    "Susanto", "Mulyono", "Suharto", "Rahayu", "Wulandari", "Utami", "Dewi", "Sari", "Lestari", "Anggraini"
];

const MASTER_DATA = {
    jabatan: ['Anggota', 'Sekretaris', 'Bendahara', 'Ketua'],
    kelompok: ['Maju Jaya', 'Berkah Abadi', 'Sinar Harapan', 'Tani Makmur', 'Sumber Rejeki'],
    wilayah: ['Dusun 1', 'Dusun 2', 'Dusun 3', 'Dusun 4', 'Dusun 5'],
    tempat_tinggal: ['RT 01', 'RT 02', 'RW 05', 'RW 03', 'Perumahan']
};

async function seedHeavy() {
    console.log("🚀 STARTING HEAVY SEEDING (1000+ Data)...");

    // 1. CONNECT DB
    const dbPool = mysql.createPool({
        host: 'localhost', user: 'root', password: '', database: 'kpt_cooperative',
        waitForConnections: true, connectionLimit: 10
    });
    
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ DB Connected");

    const Savings = mongoose.model('Savings', new mongoose.Schema({
        memberId: String, memberName: String, date: String, type: String, amount: Number
    }));

    try {
        // 2. MASTER DATA (Ensure Exist)
        const categories = [
            { t: 'master_jabatan', col: 'nama_jabatan', data: MASTER_DATA.jabatan },
            { t: 'master_kelompok', col: 'nama_kelompok', data: MASTER_DATA.kelompok },
            { t: 'master_wilayah', col: 'nama_wilayah', data: MASTER_DATA.wilayah },
            { t: 'master_tempat_tinggal', col: 'nama_tempat', data: MASTER_DATA.tempat_tinggal }
        ];

        let masterCodes = {}; // Store created codes {'jabatan': ['01', '02'], ...}

        for (const cat of categories) {
            masterCodes[cat.t] = [];
            for (const item of cat.data) {
                // Check exist
                const [rows] = await dbPool.query(`SELECT kode FROM ${cat.t} WHERE ${cat.col} = ?`, [item]);
                if (rows.length > 0) {
                    masterCodes[cat.t].push(rows[0].kode);
                } else {
                    // Insert
                    const [res] = await dbPool.query(`INSERT INTO ${cat.t} (${cat.col}) VALUES (?)`, [item]);
                    const newId = res.insertId;
                    const newCode = String(newId).padStart(2, '0');
                    await dbPool.query(`UPDATE ${cat.t} SET kode = ? WHERE id = ?`, [newCode, newId]);
                    masterCodes[cat.t].push(newCode);
                }
            }
        }
        console.log("✅ Master Data Ready");

        // 3. GENERATE 50 MEMBERS
        let memberList = []; // Array of objects {id_string, name}

        for (let i = 0; i < MEMBERS_TO_GENERATE; i++) {
            const j = random(masterCodes['master_jabatan']);
            const k = random(masterCodes['master_kelompok']);
            const w = random(masterCodes['master_wilayah']);
            const t = random(masterCodes['master_tempat_tinggal']);

            // Get Next Sequence
            const [rows] = await dbPool.query(`
                SELECT MAX(nomor_urut) as max_urut FROM anggota 
                WHERE kode_jabatan=? AND kode_kelompok=? AND kode_wilayah=? AND kode_tempat_tinggal=?
            `, [j, k, w, t]);
            const nextSeq = (rows[0].max_urut || 0) + 1;
            
            const fullName = `${random(NAMES)} ${random(SURNAMES)}`;
            const nik = String(Date.now() + i); // Fake NIK
            
            await dbPool.query(`
                INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [j, k, w, t, nextSeq, fullName, nik]);

            const idString = `${j}${k}${w}${t}${String(nextSeq).padStart(3, '0')}`;
            memberList.push({ id: idString, name: fullName });
        }
        console.log(`✅ Created ${MEMBERS_TO_GENERATE} New Members`);

        // 4. GENERATE 1000 SAVINGS TRANSACTIONS (MongoDB)
        // Dapatkan juga member yang sudah ada sebelumnya di DB biar variatif
        // (Optional: Kalau mau strictly yang baru dibuat, pake memberList aja)
        
        let bulkOps = [];
        const TYPES = ['SW', 'SS'];
        
        for (let i = 0; i < SAVINGS_COUNT_TO_GENERATE; i++) {
            const member = random(memberList);
            const year = randomInt(2023, 2026); // 2023 - 2026
            const month = pad(randomInt(1, 12));
            const day = pad(randomInt(1, 28)); // Avoid Feb 30 issues
            
            const type = random(TYPES);
            let amount = 0;
            
            if (type === 'SW') amount = 50000; // Fixed
            else amount = randomInt(1, 50) * 10000; // 10k - 500k
            
            bulkOps.push({
                memberId: member.id,
                memberName: member.name, // Denormalized for easier search
                date: `${year}-${month}-${day}`,
                type: type,
                amount: amount
            });
        }

        await Savings.insertMany(bulkOps);
        console.log(`✅ Generated ${SAVINGS_COUNT_TO_GENERATE} Savings Transactions!`);

    } catch (err) {
        console.error("SEED ERROR:", err);
    } finally {
        await mongoose.connection.close();
        await dbPool.end();
        console.log("🏁 Done.");
    }
}

seedHeavy();
