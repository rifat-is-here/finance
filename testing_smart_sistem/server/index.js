const express = require('express');
const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const cors = require('cors');
const dotenv = require('dotenv');
const { OpenAI } = require('openai');
const PDFDocument = require('pdfkit');
const mlEngine = require('./ml_engine_enhanced');
// Removed initialization via new keyword because it exports an instance
const { MLKnowledge } = require('./models_ml');
const { Transaction, Savings, Agunan, Expense, Sales, SalesCategory } = require('./models');

const path = require('path');
dotenv.config({ path: path.join(__dirname, '.env') });

const PDFExportService = require('./services/PDFService');
const pdfService = new PDFExportService();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// --- MONGODB ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
      console.log('✅ MongoDB Connected');
      mlEngine.initialize().catch(e => console.error('ML Init Error:', e));
  })
  .catch(err => console.log('❌ MongoDB Error', err));

// --- MYSQL ---
const dbPool = mysql.createPool({
    host: 'localhost', user: 'root', password: '', database: 'kpt_cooperative',
    waitForConnections: true, connectionLimit: 10
});

// --- MAIA AI ---
const maia = new OpenAI({ apiKey: process.env.MAIA_API_KEY, baseURL: process.env.MAIA_BASE_URL });

// === HELPERS ===

const shiftSequence = async (Model, startSeq) => {
    if (!startSeq) return;
    await Model.updateMany({ seq: { $gte: startSeq } }, { $inc: { seq: 1 } });
};

const repairSequence = async (Model) => {
    const all = await Model.find().sort({ seq: 1, date: 1, _id: 1 });
    let correctSeq = 1;
    for (const item of all) {
        if (item.seq !== correctSeq) {
            item.seq = correctSeq;
            await item.save();
        }
        correctSeq++;
    }
};

const syncBalances = async () => {
    const all = await Transaction.find().sort({ seq: 1, date: 1, _id: 1 });
    let current = 0;
    for (const t of all) {
        current = current + (Number(t.debit) || 0) - (Number(t.credit) || 0);
        t.balance = current;
        await t.save();
    }
};

const isDuplicate = async (Model, data, fields, excludeId = null) => {
    const query = {};
    fields.forEach(f => { 
        if (data[f] !== undefined && data[f] !== null && data[f] !== '') {
            query[f] = data[f]; 
        }
    });
    if (excludeId) {
        query._id = { $ne: excludeId };
    }
    const count = await Model.countDocuments(query);
    return count > 0;
};

// === ROUTES ===

// 1. AI ANALYSIS
app.post('/api/analyze', async (req, res) => {
  try {
    const { data, context } = req.body;
    const [totalSavings, totalSales, totalExpense, totalAgunan] = await Promise.all([
        Savings.aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]),
        Sales.aggregate([{ $group: { _id: null, total: { $sum: "$total" } } }]),
        Expense.aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]),
        Agunan.countDocuments({})
    ]);

    const globalSummary = {
        totalSavings: totalSavings[0]?.total || 0,
        totalSales: totalSales[0]?.total || 0,
        totalExpenses: totalExpense[0]?.total || 0,
        totalAgunanCount: totalAgunan || 0,
        currentSurplus: (totalSales[0]?.total || 0) + (totalSavings[0]?.total || 0) - (totalExpense[0]?.total || 0)
    };

    const prompt = `Anda adalah Konsultan Keuangan AI Senior... ${JSON.stringify(data)} ... ${context}`;
    const completion = await maia.chat.completions.create({
      model: 'maia/gemini-2.5-flash', 
      messages: [{ role: 'system', content: 'Auditor Keuangan' }, { role: 'user', content: prompt }]
    });
    res.json({ analysis: completion.choices[0].message.content });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// 1B. MEMBERS (from MySQL)
app.get('/api/members', async (req, res) => {
    try {
        const query = `
            SELECT a.*, 
                   j.nama_jabatan, 
                   k.nama_kelompok, 
                   w.nama_wilayah, 
                   t.nama_tempat
            FROM anggota a
            LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
            LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
            LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
            LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
            ORDER BY a.nama_lengkap
        `;
        const [members] = await dbPool.query(query);
        res.json(members);
    } catch (e) {
        console.error('Error fetching members:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/members/:id', async (req, res) => {
    try {
        const query = `
            SELECT a.*, 
                   j.nama_jabatan, 
                   k.nama_kelompok, 
                   w.nama_wilayah, 
                   t.nama_tempat
            FROM anggota a
            LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
            LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
            LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
            LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
            WHERE a.nomor_anggota_string = ?
        `;
        const [result] = await dbPool.query(query, [req.params.id]);
        if (result.length === 0) return res.status(404).json({ error: 'Member not found' });
        res.json(result[0]);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/members', async (req, res) => {
    try {
        const { kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nama_lengkap, nik, nomor_telepon, alamat } = req.body;
        
        // Get next sequence number
        const [existing] = await dbPool.query(
            'SELECT MAX(nomor_urut) as max_urut FROM anggota WHERE kode_jabatan=? AND kode_kelompok=? AND kode_wilayah=? AND kode_tempat_tinggal=?',
            [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal]
        );
        const nomor_urut = (existing[0]?.max_urut || 0) + 1;
        
        await dbPool.query(
            'INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon, alamat) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon, alamat]
        );
        res.json({ success: true });
    } catch (e) {
        console.error('Error adding member:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/members/check-sequence', async (req, res) => {
    try {
        const { kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal } = req.body;
        const [result] = await dbPool.query(
            'SELECT MAX(nomor_urut) as max_urut FROM anggota WHERE kode_jabatan=? AND kode_kelompok=? AND kode_wilayah=? AND kode_tempat_tinggal=?',
            [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal]
        );
        const nextSequence = (result[0]?.max_urut || 0) + 1;
        res.json({ nextSequence });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/master-all', async (req, res) => {
    try {
        const [jabatan] = await dbPool.query('SELECT * FROM master_jabatan');
        const [kelompok] = await dbPool.query('SELECT * FROM master_kelompok');
        const [wilayah] = await dbPool.query('SELECT * FROM master_wilayah');
        const [tempat_tinggal] = await dbPool.query('SELECT * FROM master_tempat_tinggal');
        res.json({ jabatan, kelompok, wilayah, tempat_tinggal });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/master', async (req, res) => {
    try {
        const { category, kode, nama } = req.body;
        const tableName = `master_${category}`;
        const columnName = category === 'jabatan' ? 'nama_jabatan' : 
                          category === 'kelompok' ? 'nama_kelompok' :
                          category === 'wilayah' ? 'nama_wilayah' : 'nama_tempat';
        await dbPool.query(`INSERT INTO ${tableName} (kode, ${columnName}) VALUES (?, ?)`, [kode, nama]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/master', async (req, res) => {
    try {
        const { category, kode, nama } = req.body;
        const tableName = `master_${category}`;
        const columnName = category === 'jabatan' ? 'nama_jabatan' : 
                          category === 'kelompok' ? 'nama_kelompok' :
                          category === 'wilayah' ? 'nama_wilayah' : 'nama_tempat';
        await dbPool.query(`UPDATE ${tableName} SET ${columnName} = ? WHERE kode = ?`, [nama, kode]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.delete('/api/master/:category/:kode', async (req, res) => {
    try {
        const { category, kode } = req.params;
        const tableName = `master_${category}`;
        await dbPool.query(`DELETE FROM ${tableName} WHERE kode = ?`, [kode]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.delete('/api/members/:id', async (req, res) => {
    try {
        await dbPool.query('DELETE FROM anggota WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 2. KAS HARIAN
app.get('/api/transactions', async (req, res) => { res.json(await Transaction.find().sort({ seq: 1 })); });
app.post('/api/transactions', async (req, res) => { 
    try {
        const body = req.body;
        
        // Validasi duplikasi hanya jika semua field penting terisi
        if (body.date && body.description && (body.debit || body.credit)) {
            const duplicate = await isDuplicate(Transaction, body, ['date', 'description', 'debit', 'credit']);
            if (duplicate) {
                return res.status(409).json({ 
                    error: 'TRANSAKSI_DUPLIKAT', 
                    message: 'Data transaksi dengan tanggal, keterangan, dan nominal yang sama sudah ada dalam sistem!' 
                });
            }
        }
        
        if (body.seq) await shiftSequence(Transaction, body.seq);
        else {
            const last = await Transaction.findOne().sort({ seq: -1 });
            body.seq = (last?.seq || 0) + 1;
        }
        const trans = new Transaction(body);
        await trans.save();
        await syncBalances();
        res.json(trans);
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/transactions/:id', async (req, res) => {
    try {
        await Transaction.findByIdAndUpdate(req.params.id, req.body);
        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/transactions/:id', async (req, res) => {
    try {
        await Transaction.findByIdAndDelete(req.params.id);
        await repairSequence(Transaction);
        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 3. SAVINGS (SW & SS)
app.get('/api/savings', async (req, res) => {
    try {
        const { memberId } = req.query;
        const query = memberId ? { memberId } : {};
        res.json(await Savings.find(query).sort({ seq: 1 }));
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post('/api/savings', async (req, res) => {
    try {
        const body = req.body;
        if (await isDuplicate(Savings, body, ['memberId', 'date', 'type', 'amount'])) {
            return res.status(409).json({ error: 'DUPLICATE', message: 'Simpanan sudah terdata.' });
        }
        if (body.seq) await shiftSequence(Savings, body.seq);
        else {
            const last = await Savings.findOne().sort({ seq: -1 });
            body.seq = (last?.seq || 0) + 1;
        }
        const newSaving = new Savings(body);
        await newSaving.save();
        res.json(newSaving);
    } catch (e) { res.status(500).json({error: e.message}); }
});
app.put('/api/savings/:id', async (req, res) => {
    try {
        await Savings.findByIdAndUpdate(req.params.id, req.body);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/savings/:id', async (req, res) => {
    try {
        await Savings.findByIdAndDelete(req.params.id);
        await repairSequence(Savings);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Get all savings with member names from MySQL
app.get('/api/all-savings-report', async (req, res) => {
    try {
        const savings = await Savings.find().sort({ date: -1, seq: 1 });
        
        // Get member names from MySQL (tabel: anggota)
        const [members] = await dbPool.query('SELECT nomor_anggota_string, nama_lengkap FROM anggota');
        const memberMap = {};
        members.forEach(m => {
            memberMap[m.nomor_anggota_string] = m.nama_lengkap;
        });
        
        // Enrich savings data with member names
        const enrichedData = savings.map(s => ({
            _id: s._id,
            seq: s.seq,
            memberId: s.memberId,
            memberName: memberMap[s.memberId] || 'Unknown',
            date: s.date,
            type: s.type,
            amount: s.amount,
            createdAt: s.createdAt,
            updatedAt: s.updatedAt
        }));
        
        res.json(enrichedData);
    } catch (e) { 
        console.error('Error in /all-savings-report:', e);
        res.status(500).json({ error: e.message }); 
    }
});

// 4. AGUNAN
app.get('/api/agunan', async (req, res) => { res.json(await Agunan.find().sort({ seq: 1 })); });
app.post('/api/agunan', async (req, res) => {
    try {
        const body = req.body;
        if (body.seq) await shiftSequence(Agunan, body.seq);
        else {
            const last = await Agunan.findOne().sort({ seq: -1 });
            body.seq = (last?.seq || 0) + 1;
        }
        const item = new Agunan(body);
        await item.save();
        res.json(item);
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/agunan/:id', async (req, res) => {
    try {
        await Agunan.findByIdAndUpdate(req.params.id, req.body);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/agunan/:id', async (req, res) => {
    try {
        await Agunan.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 5. EXPENSES
app.get('/api/expenses', async (req, res) => { res.json(await Expense.find().sort({ seq: 1 })); });
app.post('/api/expenses', async (req, res) => {
    try {
        const body = req.body;
        if (body.seq) await shiftSequence(Expense, body.seq);
        else {
            const last = await Expense.findOne().sort({ seq: -1 });
            body.seq = (last?.seq || 0) + 1;
        }
        const exp = new Expense(body);
        await exp.save();
        res.json(exp);
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/expenses/:id', async (req, res) => {
    try {
        await Expense.findByIdAndUpdate(req.params.id, req.body);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/expenses/:id', async (req, res) => {
    try {
        await Expense.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 6. SALES
app.get('/api/sales', async (req, res) => { res.json(await Sales.find().sort({ seq: 1 })); });
app.post('/api/sales', async (req, res) => {
    try {
        const body = req.body;
        if(!body.total) body.total = (Number(body.quantity) || 0) * (Number(body.price) || 0);
        if (body.seq) await shiftSequence(Sales, body.seq);
        else {
            const last = await Sales.findOne().sort({ seq: -1 });
            body.seq = (last?.seq || 0) + 1;
        }
        const item = new Sales(body);
        await item.save();
        res.json(item);
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/sales/:id', async (req, res) => {
    try {
        const body = req.body;
        if(!body.total) body.total = (Number(body.quantity) || 0) * (Number(body.price) || 0);
        await Sales.findByIdAndUpdate(req.params.id, body);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/sales/:id', async (req, res) => {
    try {
        await Sales.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 7. MASTER DATA & MEMBERS
app.get('/api/master-all', async (req, res) => {
     try {
        const [jabatan] = await dbPool.query("SELECT * FROM master_jabatan ORDER BY kode ASC");
        const [kelompok] = await dbPool.query("SELECT * FROM master_kelompok ORDER BY kode ASC");
        const [wilayah] = await dbPool.query("SELECT * FROM master_wilayah ORDER BY kode ASC");
        const [tempat] = await dbPool.query("SELECT * FROM master_tempat_tinggal ORDER BY kode ASC");
        res.json({ jabatan, kelompok, wilayah, tempat_tinggal: tempat });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/members', async (req, res) => {
    try {
        const query = `
            SELECT a.*, j.nama_jabatan, k.nama_kelompok, w.nama_wilayah, t.nama_tempat 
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

app.get('/api/members/:id', async (req, res) => {
    try {
        const query = `
            SELECT a.*, j.nama_jabatan, k.nama_kelompok, w.nama_wilayah, t.nama_tempat 
            FROM anggota a
            LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
            LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
            LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
            LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
            WHERE a.nomor_anggota_string = ?
        `;
        const [rows] = await dbPool.query(query, [req.params.id]);
        if(rows.length === 0) return res.status(404).json({error: 'Member not found'});
        res.json(rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 8. PHU & SHU
app.get('/api/phu/calculate', async (req, res) => {
    try {
        const { year, month } = req.query;
        let matchStage = {};

        if (year) {
            const regex = month && month !== 'all' 
                ? new RegExp(`^${year}-${month.toString().padStart(2, '0')}`) 
                : new RegExp(`^${year}`);
            matchStage = { date: { $regex: regex } };
        }

        const incomeAgg = await Transaction.aggregate([
            { $match: { 
                ...matchStage, 
                categories: { $in: ['Penjualan', 'Pendapatan'] } 
            }},
            { $group: { 
                _id: null, 
                sales: { 
                    $sum: { 
                        $cond: [{ $in: ['Penjualan', "$categories"] }, "$debit", 0] 
                    }
                },
                others: { 
                    $sum: { 
                        $cond: [{ $in: ['Pendapatan', "$categories"] }, "$debit", 0] 
                    }
                },
                total: { $sum: "$debit" }
            }}
        ]);

        const expenseAgg = await Transaction.aggregate([
            { $match: { 
                ...matchStage, 
                categories: { $in: ['Biaya'] } 
            }},
            { $group: { 
                _id: null, 
                total: { $sum: "$credit" } 
            }}
        ]);

        const salesIncome = incomeAgg[0]?.sales || 0;
        const cashIncome = incomeAgg[0]?.others || 0;
        const totalIncome = salesIncome + cashIncome;
        const totalExpense = expenseAgg[0]?.total || 0;
        const surplus = totalIncome - totalExpense;

        res.json({ 
            salesIncome, 
            cashIncome, 
            income: totalIncome, 
            expense: totalExpense, 
            surplus, 
            status: surplus >= 0 ? 'Surplus' : 'Deficit' 
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/shu/calculate', async (req, res) => {
    try {
        const { totalSHU, percentModal, percentUsaha } = req.body;
        const savingsAgg = await Savings.aggregate([
            { $group: { _id: "$memberId", total: { $sum: "$amount" }, name: { $first: "$memberName" } } }
        ]);
        const transAgg = await Transaction.aggregate([
            { $match: { memberId: { $exists: true, $ne: null } } },
            { $group: { _id: "$memberId", total: { $sum: { $add: ["$debit", "$credit"] } } } }
        ]);
        const totalSavings = savingsAgg.reduce((a, b) => a + b.total, 0);
        const totalTrans = transAgg.reduce((a, b) => a + b.total, 0);
        const results = savingsAgg.map(s => {
            const t = transAgg.find(x => x._id === s._id) || { total: 0 };
            const shuModal = totalSavings > 0 ? (s.total / totalSavings) * (totalSHU * percentModal / 100) : 0;
            const shuUsaha = totalTrans > 0 ? (t.total / totalTrans) * (totalSHU * percentUsaha / 100) : 0;
            return { memberName: s.name, totalSHU: Math.round(shuModal + shuUsaha) };
        });
        res.json({ details: results });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 9. PDF EXPORTS
app.get('/api/pdf/buku-kas', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const pdfBuffer = await pdfService.exportBukuKas(startDate, endDate);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=BukuKas_${startDate}_${endDate}.pdf`);
        res.send(pdfBuffer);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/pdf/rekap-bulanan/:year', async (req, res) => {
    try {
        const pdfBuffer = await pdfService.exportMonthlyRecap(parseInt(req.params.year));
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=RekapBulanan_${req.params.year}.pdf`);
        res.send(pdfBuffer);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/pdf/savings', async (req, res) => {
    try {
        const { year, month } = req.query;
        const pdfBuffer = await pdfService.exportSavingsReport(year, month);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_Simpanan_${year}_${month}.pdf`);
        res.send(pdfBuffer);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// === SALES CATEGORY MANAGEMENT ===
app.get('/api/sales-categories', async (req, res) => {
    try {
        const cats = await SalesCategory.find();
        res.json(cats);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sales-categories', async (req, res) => {
    try {
        const cat = new SalesCategory({ name: req.body.name });
        await cat.save();
        res.json(cat);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sales-categories/:id', async (req, res) => {
    try {
        await SalesCategory.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sales-reset', async (req, res) => {
    try {
        await Sales.deleteMany({});
        res.json({ success: true, message: 'Sales data cleared' });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// === ML ENGINE ROUTES (ENHANCED) ===
app.post('/api/ml/train', async (req, res) => {
    try {
        await mlEngine.trainAllModels();
        const clusters = await mlEngine.performClustering(4);
        res.json({ message: 'Training complete', clusters: clusters.clusters });
    } catch (e) {
        console.error('Training Error:', e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/ml/balance-flow', async (req, res) => {
    try {
        // Since mlEngine doesn't have a specific method for this in the file I read,
        // we'll implement a basic version here using aggregation
        const last6Months = [];
        const today = new Date();
        const past = new Date();
        past.setMonth(today.getMonth() - 5);
        
        const history = await Transaction.aggregate([
            { $match: { date: { $gte: past.toISOString().split('T')[0] } } },
            {
                $group: {
                    _id: { $substr: ["$date", 0, 7] }, // YYYY-MM
                    balance: { $last: "$balance" },
                    debit: { $sum: "$debit" },
                    credit: { $sum: "$credit" }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        const balanceData = history.map(h => h.balance || 0);
        
        // Simple linear forecast
        const avgGrowth = balanceData.length > 1 
            ? (balanceData[balanceData.length-1] - balanceData[0]) / balanceData.length 
            : 0;
            
        const forecast = [
            (balanceData[balanceData.length-1] || 0) + avgGrowth,
            (balanceData[balanceData.length-1] || 0) + avgGrowth * 2,
            (balanceData[balanceData.length-1] || 0) + avgGrowth * 3
        ];
        
        const avgIn = history.reduce((sum, h) => sum + h.debit, 0) / (history.length || 1);
        const avgOut = history.reduce((sum, h) => sum + h.credit, 0) / (history.length || 1);

        res.json({
            history: {
                labels: history.map(h => h._id),
                balance: balanceData
            },
            forecast,
            insights: {
                avgMonthlyIn: avgIn,
                avgMonthlyOut: avgOut,
                volatility: avgIn - avgOut, // Simple metric
                riskStatus: (avgIn > avgOut) ? 'STABLE' : 'RISKY' // Simple logic
            }
        });
    } catch (e) {
        console.error('Balance flow error:', e);
        res.status(500).json({ error: e.message });
    }
});
app.get('/api/calculator/churn/:memberId', async (req, res) => {
    try {
        const result = await mlEngine.predictChurn(req.params.memberId);
        res.json(result);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/calculator/loyalty/:memberId', async (req, res) => {
    try {
        const result = await mlEngine.calculateLoyaltyScore(req.params.memberId);
        res.json(result);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/calculator/recommendations/:memberId', async (req, res) => {
    try {
        const result = await mlEngine.getRecommendations(req.params.memberId);
        res.json(result);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/calculator/fraud-check/:id', async (req, res) => {
    try {
        const txn = await Transaction.findById(req.params.id);
        if(!txn) return res.status(404).json({error: 'Txn not found'});
        const result = await mlEngine.detectFraud(txn);
        res.json(result);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => console.log(`Server running on ${PORT}`));
