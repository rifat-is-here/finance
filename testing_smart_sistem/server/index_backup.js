const express = require('express');
const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const cors = require('cors');
const dotenv = require('dotenv');
const { OpenAI } = require('openai');
const { Transaction, Savings } = require('./models'); // Import Models Barru

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// --- MONGODB ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.log('❌ MongoDB Error', err));

// --- MYSQL ---
const dbPool = mysql.createPool({
    host: 'localhost', user: 'root', password: '', database: 'kpt_cooperative',
    waitForConnections: true, connectionLimit: 10
});

// --- MAIA AI ---
const maia = new OpenAI({ apiKey: process.env.MAIA_API_KEY, baseURL: process.env.MAIA_BASE_URL });

// === ROUTES ===

// 1. ANALYZE (AI ONLY HERE)
app.post('/api/analyze', async (req, res) => {
  const { data, context } = req.body;
  try {
    const prompt = `Analyze financial data: ${JSON.stringify(data)}. Context: ${context}`;
    const completion = await maia.chat.completions.create({
      model: 'maia/gemini-2.5-flash', messages: [{ role: 'user', content: prompt }]
    });
    res.json({ analysis: completion.choices[0].message.content });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// 2. KAS HARIAN
app.get('/api/transactions', async (req, res) => { res.json(await Transaction.find()); });
app.post('/api/transactions', async (req, res) => { res.json(await new Transaction(req.body).save()); });

// 3. SAVINGS (SW & SS) - NEW ROUTE
app.get('/api/savings', async (req, res) => {
    try {
        const { memberId } = req.query;
        const query = memberId ? { memberId } : {};
        const savings = await Savings.find(query).sort({ date: -1 });
        res.json(savings);
    } catch (e) { res.status(500).json({error: e.message}); }
});

app.post('/api/savings', async (req, res) => {
    try {
        const newSaving = new Savings(req.body);
        await newSaving.save();
        res.json(newSaving);
    } catch (e) { res.status(500).json({error: e.message}); }
});

// --- SMART SYSTEM LOGIC (DETEKSI ERROR TANPA AI) ---
// Endpoint ini menganalisa transaksi savings untuk mencari anomali sederhana
app.post('/api/smart-check/savings', async (req, res) => {
    const { memberId } = req.body;
    const errors = [];
    
    // 1. Ambil data simpanan member ini
    const savings = await Savings.find({ memberId }).sort({ date: 1 });
    
    // Logic 1: Deteksi Duplikasi Setoran di Tanggal Sama & Tipe Sama
    const checkMap = {};
    for (const s of savings) {
        const key = `${s.date}-${s.type}`;
        if (checkMap[key]) {
            errors.push({ 
                type: 'DUPLICATE', 
                msg: `Duplikasi setoran ${s.type} pada tanggal ${s.date}. Cek ulang input.` 
            });
        }
        checkMap[key] = true;
    }

    // Logic 2: Deteksi nominal tidak wajar (misal SW harusnya fix 50.000, tapi ada input beda)
    // Asumsi SW = 50.000 (Bisa disesuaikan / diambil dari setting)
    const STANDARD_SW = 50000; 
    savings.forEach(s => {
        if (s.type === 'SW' && s.amount !== STANDARD_SW) {
             errors.push({ 
                type: 'ANOMALY', 
                msg: `Nominal SW pada ${s.date} sebesar ${s.amount} berbeda dari standar (${STANDARD_SW}).` 
            });
        }
    });

    res.json({ 
        clean: errors.length === 0, 
        errors, 
        memberId 
    });
});


// 4. MASTER DATA (Tetap)
app.get('/api/master-all', async (req, res) => { /* Code Sblmnya */ 
     try {
        const [jabatan] = await dbPool.query("SELECT * FROM master_jabatan ORDER BY kode ASC");
        const [kelompok] = await dbPool.query("SELECT * FROM master_kelompok ORDER BY kode ASC");
        const [wilayah] = await dbPool.query("SELECT * FROM master_wilayah ORDER BY kode ASC");
        const [tempat] = await dbPool.query("SELECT * FROM master_tempat_tinggal ORDER BY kode ASC");
        res.json({ jabatan, kelompok, wilayah, tempat_tinggal: tempat });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/master-add', async (req, res) => { /* Code Sblmnya */ 
    const { category, nama } = req.body;
    let table = '', nameCol = '';
    switch(category) {
        case 'jabatan': table = 'master_jabatan'; nameCol = 'nama_jabatan'; break;
        case 'kelompok': table = 'master_kelompok'; nameCol = 'nama_kelompok'; break;
        case 'wilayah': table = 'master_wilayah'; nameCol = 'nama_wilayah'; break;
        case 'tempat_tinggal': table = 'master_tempat_tinggal'; nameCol = 'nama_tempat'; break;
        default: return res.status(400).json({ error: 'Invalid category' });
    }
    try {
        const [result] = await dbPool.query(`INSERT INTO ${table} (${nameCol}) VALUES (?)`, [nama]);
        const newId = result.insertId;
        const newCode = String(newId).padStart(2, '0');
        await dbPool.query(`UPDATE ${table} SET kode = ? WHERE id = ?`, [newCode, newId]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});


// 5. MEMBERS (Updated logic search)
app.get('/api/members', async (req, res) => {
    try {
        const query = `
            SELECT a.*, 
                   j.nama_jabatan, k.nama_kelompok, w.nama_wilayah, t.nama_tempat 
            FROM anggota a
            LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
            LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
            LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
            LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
            ORDER BY a.id DESC
        `;
        const [rows] = await dbPool.query(query);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Endpoint baru: Search Member Detail by ID (untuk klik cepat)
app.get('/api/members/:id', async (req, res) => {
    try {
        const { id } = req.params; // ini bisa ID SQL atau string ID Anggota
        // Kita cari by nomor_anggota_string (Generated ID)
        const query = `
            SELECT a.*, 
                   j.nama_jabatan, k.nama_kelompok, w.nama_wilayah, t.nama_tempat 
            FROM anggota a
            LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
            LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
            LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
            LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
            WHERE a.nomor_anggota_string = ?
        `;
        const [rows] = await dbPool.query(query, [id]);
        if(rows.length === 0) return res.status(404).json({error: 'Member not found'});
        res.json(rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/members/check-sequence', async (req, res) => { /* Code Sblmnya */ 
    const { kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal } = req.body;
    try {
        const query = ` SELECT MAX(nomor_urut) as max_urut FROM anggota WHERE kode_jabatan = ? AND kode_kelompok = ? AND kode_wilayah = ? AND kode_tempat_tinggal = ? `;
        const [rows] = await dbPool.query(query, [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal]);
        res.json({ nextSequence: (rows[0].max_urut || 0) + 1 });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/members', async (req, res) => { /* Code Sblmnya */ 
    const { kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nama_lengkap, nik, nomor_telepon } = req.body;
    try {
        const [rows] = await dbPool.query(` SELECT MAX(nomor_urut) as max_urut FROM anggota WHERE kode_jabatan = ? AND kode_kelompok = ? AND kode_wilayah = ? AND kode_tempat_tinggal = ?`, [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal]);
        const nextSeq = (rows[0].max_urut || 0) + 1;
        await dbPool.query(` INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nextSeq, nama_lengkap, nik, nomor_telepon]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.listen(PORT, () => console.log(`Server running on ${PORT}`));
