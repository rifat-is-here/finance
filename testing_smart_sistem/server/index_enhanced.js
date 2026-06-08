/**
 * 🚀 KPT SMART SYSTEM - ENHANCED SERVER
 * Integrated with Smart Search, Auto Calculator, PDF Export, and Enhanced AI
 */

const express = require('express');
const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const cors = require('cors');
const dotenv = require('dotenv');
const { OpenAI } = require('openai');
const path = require('path');
const fs = require('fs');

const logPath = path.join(__dirname, 'startup_debug.log');
fs.writeFileSync(logPath, `--- STARTUP LOG ${new Date().toISOString()} ---\n`);
const log = (msg) => {
    console.log(msg);
    fs.appendFileSync(logPath, msg + '\n');
};
log('🚀 Process started');

// Services
const SmartSearchService = require('./services/SearchService');
const AutoCalculatorService = require('./services/CalculatorService');
const PDFExportService = require('./services/PDFService');

// Models
const { runMLEngine } = require('./ml_engine');
const { MLKnowledge } = require('./models_ml');
const { Transaction, Savings, Agunan, Expense, Sales, ChatHistory, SalesCategory, PurchaseCategory, OpExpenseCategory, SystemSettings } = require('./models');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// --- MONGODB ---
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart')
  .then(() => log('✅ MongoDB Connected'))
  .catch(err => log('❌ MongoDB Connection Error: ' + err.message));
log('📡 Connecting to MySQL...');

// --- MYSQL ---
const dbPool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative',
    waitForConnections: true,
    connectionLimit: 10
});
log('✅ MySQL Pool Created');

// --- MAIA AI ---
const maia = new OpenAI({
    apiKey: process.env.MAIA_API_KEY,
    baseURL: process.env.MAIA_BASE_URL || 'https://api.maiarouter.ai/v1'
});

// --- INITIALIZE SERVICES ---
const searchService = new SmartSearchService(dbPool);
const calculatorService = new AutoCalculatorService();
const pdfService = new PDFExportService();
console.log('📝 Services Initialized');
const mlEngine = require('./ml_engine_enhanced');

// Initialize ML Engine
console.log('🚀 Starting ML Engine initialization...');
mlEngine.initialize().then(() => {
    log('✅ ML Engine initialization completed (async)');
}).catch(err => {
    log('❌ ML Engine initialization failed (async): ' + err.message);
});
log('⏩ Proceeding to server startup...');

// ============================================================================
// �️ HELPER FUNCTIONS
// ============================================================================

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

// ============================================================================
// �🔍 SMART SEARCH ROUTES
// ============================================================================

// Global search across all entities
app.get('/api/search/global', async (req, res) => {
    try {
        const { q, limit } = req.query;
        const results = await searchService.globalSearch(q, { limit: parseInt(limit) || 10 });
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Search members with fuzzy matching
app.get('/api/search/members', async (req, res) => {
    try {
        const { q, limit, fuzzy } = req.query;
        const results = await searchService.searchMembers(q, {
            limit: parseInt(limit) || 20,
            fuzzyThreshold: parseFloat(fuzzy) || 0.6
        });
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Search transactions
app.get('/api/search/transactions', async (req, res) => {
    try {
        const { q, limit, startDate, endDate } = req.query;
        const results = await searchService.searchTransactions(q, {
            limit: parseInt(limit) || 50,
            startDate,
            endDate
        });
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Autocomplete suggestions
app.get('/api/search/suggestions', async (req, res) => {
    try {
        const { q, type } = req.query;
        const suggestions = await searchService.getSuggestions(q, type);
        res.json(suggestions);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================================================================
// 🧮 AUTO CALCULATOR ROUTES
// ============================================================================

// Calculate member savings summary
app.get('/api/calculator/member-savings/:memberId', async (req, res) => {
    try {
        const { memberId } = req.params;
        const result = await calculatorService.calculateMemberSavings(memberId);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Calculate SHU for a year
app.get('/api/calculator/shu/:year', async (req, res) => {
    try {
        const { year } = req.params;
        const result = await calculatorService.calculateSHU(parseInt(year));
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Calculate financial ratios
app.get('/api/calculator/ratios', async (req, res) => {
    try {
        const result = await calculatorService.calculateFinancialRatios();
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Calculate member metrics (loyalty, churn, savings)
app.get('/api/calculator/member-metrics/:memberId', async (req, res) => {
    try {
        const { memberId } = req.params;
        const result = await calculatorService.calculateMemberMetrics(memberId);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Calculate loyalty score (Enhanced ML)
app.get('/api/calculator/loyalty/:memberId', async (req, res) => {
    try {
        const { memberId } = req.params;
        const result = await mlEngine.calculateLoyaltyScore(memberId);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Calculate churn risk (Enhanced ML)
app.get('/api/calculator/churn/:memberId', async (req, res) => {
    try {
        const { memberId } = req.params;
        const result = await mlEngine.predictChurn(memberId);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get member recommendations (Enhanced ML)
app.get('/api/calculator/recommendations/:memberId', async (req, res) => {
    try {
        const { memberId } = req.params;
        const result = await mlEngine.getRecommendations(memberId);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Detect fraud in transaction (Enhanced ML)
app.post('/api/calculator/detect-fraud', async (req, res) => {
    try {
        const transaction = req.body;
        const result = await mlEngine.detectFraud(transaction);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================================================================
// 📊 PHU CALCULATION ROUTES
// ============================================================================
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

// ============================================================================
// 📄 PDF EXPORT ROUTES (ONE-CLICK DOWNLOAD)
// ============================================================================

// Export Buku Kas as PDF
app.get('/api/pdf/buku-kas', async (req, res) => {
    try {
        const { startDate, endDate, letterData } = req.query;
        let parsedLetterData = null;
        if (letterData) {
            try { parsedLetterData = JSON.parse(letterData); } catch (e) { console.error('Error parsing letterData'); }
        }
        const pdfBuffer = await pdfService.exportBukuKas(startDate, endDate, parsedLetterData);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=BukuKas_${startDate}_${endDate}.pdf`);
        res.send(pdfBuffer);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Export Rekap Bulanan as PDF
app.get('/api/pdf/rekap-bulanan/:year', async (req, res) => {
    try {
        const { year } = req.params;
        const { letterData } = req.query;
        let parsedLetterData = null;
        if (letterData) {
            try { parsedLetterData = JSON.parse(letterData); } catch (e) { console.error('Error parsing letterData'); }
        }
        const pdfBuffer = await pdfService.exportMonthlyRecap(parseInt(year), parsedLetterData);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=RekapBulanan_${year}.pdf`);
        res.send(pdfBuffer);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Export SHU as PDF
app.get('/api/pdf/shu/:year', async (req, res) => {
    try {
        const { year } = req.params;
        const { letterData } = req.query;
        let parsedLetterData = null;
        if (letterData) {
            try { parsedLetterData = JSON.parse(letterData); } catch (e) { console.error('Error parsing letterData'); }
        }
        const pdfBuffer = await pdfService.exportSHU(parseInt(year), parsedLetterData);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_SHU_${year}.pdf`);
        res.send(pdfBuffer);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Export Savings Report as PDF
app.get('/api/pdf/savings', async (req, res) => {
    try {
        const { year, month, letterData } = req.query;
        let parsedLetterData = null;
        if (letterData) {
            try { parsedLetterData = JSON.parse(letterData); } catch (e) { console.error('Error parsing letterData'); }
        }
        const pdfBuffer = await pdfService.exportSavingsReport(year, month, parsedLetterData);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_Simpanan_${year}_${month}.pdf`);
        res.send(pdfBuffer);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Export Assets Report as PDF
app.get('/api/pdf/assets', async (req, res) => {
    try {
        const { year, month, letterData } = req.query;
        let parsedLetterData = null;
        if (letterData) {
            try { parsedLetterData = JSON.parse(letterData); } catch (e) { console.error('Error parsing letterData'); }
        }
        const pdfBuffer = await pdfService.exportAssetsReport(year, month, parsedLetterData);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_Agunan_${year||'All'}_${month||'All'}.pdf`);
        res.send(pdfBuffer);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Export Member Report as PDF
app.get('/api/pdf/member/:memberId', async (req, res) => {
    try {
        const { memberId } = req.params;
        
        // Get member data
        const query = `
            SELECT a.*, 
                   j.nama_jabatan, k.nama_kelompok, 
                   w.nama_wilayah, t.nama_tempat 
            FROM anggota a
            LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
            LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
            LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
            LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
            WHERE a.nomor_anggota_string = ?
        `;
        const [rows] = await dbPool.query(query, [memberId]);
        
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Member not found' });
        }
        
        const { letterData } = req.query;
        let parsedLetterData = null;
        if (letterData) {
            try { parsedLetterData = JSON.parse(letterData); } catch (e) { console.error('Error parsing letterData'); }
        }
        
        const pdfBuffer = await pdfService.exportMemberReport(memberId, rows[0], parsedLetterData);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_${memberId}.pdf`);
        res.send(pdfBuffer);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================================================================
// 🤖 ENHANCED AI ROUTES (MAIA)
// ============================================================================

// Calculate Smart SHU Distribution
app.post('/api/calculator/smart-shu-dist', async (req, res) => {
    try {
        const { totalSHU, jasaModalPercent, jasaUsahaPercent, startDate, endDate } = req.body;
        const result = await calculatorService.calculateSmartSHUDistribution(totalSHU, jasaModalPercent, jasaUsahaPercent, startDate, endDate);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Powerful AI Analysis with context
app.post('/api/ai/analyze', async (req, res) => {
    try {
        const { data, context } = req.body;
        
        // Get global financial context
        const ratios = await calculatorService.calculateFinancialRatios();
        
        // Detect if data is specific to a member to include ML insights
        let mlInsights = null;
        const targetMemberId = (data && data.memberId) || (data && data[0]?.memberId);
        if (targetMemberId) {
            mlInsights = await mlEngine.getMemberMLInsights(targetMemberId);
        }

        const prompt = `
Anda adalah Konsultan Keuangan AI Senior untuk Koperasi KPT Maju Sejahtera.

KONTEKS KESEHATAN KEUANGAN GLOBAL:
- Total Pendapatan: Rp ${ratios.totalIncome.toLocaleString('id-ID')}
- Total Pengeluaran: Rp ${ratios.totalExpense.toLocaleString('id-ID')}
- Total Simpanan: Rp ${ratios.totalSavings.toLocaleString('id-ID')}
- Net Profit: Rp ${ratios.netProfit.toLocaleString('id-ID')}
- Profit Margin: ${ratios.profitMargin}%
- Health Score: ${ratios.healthScore}/100

${mlInsights ? `KONTEKS INTELIJEN ANGGOTA (ML):
- Loyalty Tier: ${mlInsights.loyaltyTier} (Score: ${mlInsights.loyaltyScore}%)
- Status Risiko Churn: ${mlInsights.churnLevel} (${mlInsights.churnRisk}%)
- Rekomendasi ML: ${mlInsights.mainRecommendation}
- Analisis Pola: ${mlInsights.reasoning}` : ''}

DATA SPESIFIK UNTUK ANALISIS:
${JSON.stringify(data, null, 2)}

INSTRUKSI: ${context}

Berikan analisis profesional dalam Bahasa Indonesia menggunakan format Markdown.
Sertakan:
1. Ringkasan Situasi
2. Analisis Mendalam
3. Rekomendasi Strategis
4. Peringatan (jika ada)
        `;
        
        const completion = await maia.chat.completions.create({
            model: 'openai/gpt-4o',
            messages: [
                {
                    role: 'system',
                    content: 'Anda adalah Pakar Auditor Keuangan dan Strategis Bisnis Koperasi yang selalu berkomunikasi dalam Bahasa Indonesia yang baik dan benar.'
                },
                {
                    role: 'user',
                    content: prompt
                }
            ],
            temperature: 0.7
        });

        const answer = completion.choices[0].message.content;

        // --- RECORD CONVERSATION FOR ML LEARNING ---
        try {
            await new ChatHistory({
                role: 'user',
                content: context,
                context: { dataSize: data ? data.length : 0 },
                userId: 'admin'
            }).save();

            await new ChatHistory({
                role: 'assistant',
                content: answer,
                userId: 'admin' 
            }).save();
        } catch(e) { console.error('Failed to save chat history', e); }
        
        res.json({
            analysis: answer,
            context: ratios
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// General Help Assistant (Global Search)
app.post('/api/ai/help-assistant', async (req, res) => {
    try {
        const { question, userContext } = req.body;
        let contextData = userContext || "Tidak ada data spesifik yang dimuat. Jawab secara umum.";

        // --- INTELLIGENT DATA FETCHING (Only if no userContext provided) ---
        if (!userContext) {
            // Context 1: SAVINGS/MEMBERS
            if (question.toLowerCase().match(/(simpanan|tabungan|anggota|terbesar|terbanyak|rutin|aktif)/)) {
            try {
                // 1. Fetch all savings
                const savings = await Savings.find();
                
                // 2. Fetch member names
                const [members] = await dbPool.query('SELECT nomor_anggota_string, nama_lengkap FROM anggota');
                const memberMap = {};
                members.forEach(m => memberMap[m.nomor_anggota_string] = m.nama_lengkap);

                // 3. Aggregate Data
                const memberStats = {};
                savings.forEach(s => {
                    const id = s.memberId;
                    const name = memberMap[id] || id; // Fallback to ID if name not found
                    if (!memberStats[id]) {
                        memberStats[id] = { id, name, total: 0, count: 0, lastDate: s.date };
                    }
                    memberStats[id].total += (s.amount || 0);
                    memberStats[id].count += 1;
                    if (s.date > memberStats[id].lastDate) memberStats[id].lastDate = s.date;
                });

                // 4. Rank by Total (Terbesar) & Count (Terutin)
                const rankByTotal = Object.values(memberStats).sort((a,b) => b.total - a.total).slice(0, 10);
                const rankByCount = Object.values(memberStats).sort((a,b) => b.count - a.count).slice(0, 10);

                contextData += `
                DATA SIMPANAN ANGGOTA (TOP 10):
                
                Top 10 Saldo Terbesar:
                ${rankByTotal.map((m, i) => `${i+1}. ${m.name} (ID: ${m.id}) - Rp ${m.total.toLocaleString('id-ID')}`).join('\n')}

                Top 10 Paling Rutin Menabung (Frekuensi):
                ${rankByCount.map((m, i) => `${i+1}. ${m.name} - ${m.count}x Transaksi (Terakhir: ${m.lastDate})`).join('\n')}
                `;
            } catch (err) {
                console.error("Error fetching Savings context:", err);
            }
        }

        // Context 2: EXPENSES/BIAYA
        if (question.toLowerCase().match(/(biaya|pengeluaran|belanja|terbesar|boros|bulan)/)) {
            try {
                const expenses = await Expense.find().sort({ amount: -1 }).limit(20);
                
                // Group by Category to find summaries
                const catStats = {};
                expenses.forEach(e => {
                    if(!catStats[e.item_name]) catStats[e.item_name] = 0;
                    catStats[e.item_name] += e.amount;
                });

                contextData += `
                DATA PENGELUARAN/BIAYA TERBESAR (SAMPEL):
                ${expenses.map(e => `- ${e.date}: ${e.item_name} (Rp ${e.amount.toLocaleString('id-ID')})`).join('\n')}
                `;
            } catch (err) {
                 console.error("Error fetching Expense context:", err);
            }
        }

        // Context 3: PROFIT/PHU
        if (question.toLowerCase().match(/(phu|untung|rugi|laba|pendapatan)/)) {
            // ... (Can be added later)
        }

        }

        const completion = await maia.chat.completions.create({
            model: 'openai/gpt-4o',
            messages: [
                { role: 'system', content: 'Anda adalah Asisten Pintar Koperasi. Jawablah pertanyaan berdasarkan data yang diberikan (jika ada). Gunakan Bahasa Indonesia yang sopan dan jelas. Jika data menunjukkan peringkat, sebutkan nama dan nominalnya.' },
                { role: 'user', content: `KONTEKS DATA:\n${contextData}\n\nPERTANYAAN PENGGUNA:\n${question}` }
            ]
        });

        const answer = completion.choices[0].message.content;

        await new ChatHistory({ role: 'user', content: question, userId: 'global' }).save();
        await new ChatHistory({ role: 'assistant', content: answer, userId: 'global' }).save();
        
        res.json({ answer });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});



// AI Chat for natural language queries
app.post('/api/ai/chat', async (req, res) => {
    try {
        const { message, history } = req.body;
        
        // Log user message
        await new ChatHistory({ role: 'user', content: message }).save();
        
        const messages = [
            {
                role: 'system',
                content: `Anda adalah MAIA, asisten AI cerdas untuk Koperasi KPT Maju Sejahtera. 
                Tugas Anda adalah membantu pengurus koperasi mengelola data, memberikan analisis keuangan, 
                dan menjawab pertanyaan operasional. Selalu gunakan Bahasa Indonesia yang ramah, profesional, 
                dan sesekali gunakan istilah peternakan jika relevan. Jika ditanya soal liburan, Anda bisa bercanda 
                sedikit bahwa sapi tidak pernah liburan jadi Anda juga harus sigap membantu.`
            },
            ...(history || []),
            {
                role: 'user',
                content: message
            }
        ];
        
        const completion = await maia.chat.completions.create({
            model: 'openai/gpt-4o-mini',
            messages,
            temperature: 0.8
        });
        
        const responseContent = completion.choices[0].message.content;
        
        // Log assistant response
        await new ChatHistory({ role: 'assistant', content: responseContent }).save();
        
        res.json({
            response: responseContent
        });
    } catch (err) {
        console.error('MAIA Chat Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ============================================================================
//  ROBUST TRANSACTION & SAVINGS ROUTES
// ============================================================================

// --- TRANSACTIONS ---
// --- TRANSACTIONS (BUKU KAS) READ FROM MYSQL ---
app.get('/api/transactions', async (req, res) => {
    try {
        const data = await Transaction.find().sort({ seq: 1 });
        res.json(data);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/transactions', async (req, res) => {
    try {
        const body = req.body;
        
        // 1. Duplicate Check
        if (await isDuplicate(Transaction, body, ['date', 'description', 'debit', 'credit'])) {
            return res.status(409).json({ error: 'Duplicate transaction detected' });
        }
        
        // 2. Insert with Temp Seq
        const maxSeq = await Transaction.findOne().sort({ seq: -1 });
        body.seq = (maxSeq?.seq || 0) + 1;
        
        const newItem = new Transaction(body);
        await newItem.save();
        
        // 3. Repair & Sync Logic
        await repairSequence(Transaction);
        await syncBalances();
        
        // Sync to MySQL (Background)
        // syncToMysql(newItem); // Implementation Pending

        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/transactions/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const body = req.body;
        
        // 1. Duplicate Check (Exclude Self)
        if (await isDuplicate(Transaction, body, ['date', 'description', 'debit', 'credit'], id)) {
            return res.status(409).json({ error: 'Duplicate transaction detected' });
        }
        
        await Transaction.findByIdAndUpdate(id, body);
        await repairSequence(Transaction);
        await syncBalances();
        
        res.json({ success: true });


    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/transactions/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await Transaction.findByIdAndDelete(id);
        await repairSequence(Transaction);
        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- SAVINGS ---
app.get('/api/savings', async (req, res) => {
    try {
        const { memberId } = req.query;
        const query = memberId ? { memberId } : {};
        const savings = await Savings.find(query).sort({ date: -1 });
        res.json(savings);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- SAVINGS (SW & SS) ---
app.post('/api/savings', async (req, res) => {
    try {
        const body = req.body;
        if (await isDuplicate(Savings, body, ['date', 'memberId', 'type', 'amount'])) {
            return res.status(409).json({ error: 'Duplicate savings entry detected' });
        }

        const maxSeq = await Savings.findOne().sort({ seq: -1 });
        body.seq = (maxSeq?.seq || 0) + 1;
        
        const newItem = new Savings(body);
        await newItem.save();
        
        await repairSequence(Savings); 

        // [SYNC] Auto-create Transaction
        const isWithdrawal = body.type.toLowerCase().includes('ambil') || body.amount < 0;
        const absAmount = Math.abs(body.amount);
        const desc = isWithdrawal 
            ? `Pengambilan Simpanan - ${body.memberName}` 
            : `Setoran Simpanan ${body.type} - ${body.memberName}`;

        const lastTxn = await Transaction.findOne().sort({ seq: -1 });
        const txnSeq = (lastTxn?.seq || 0) + 1;

        await new Transaction({
            seq: txnSeq,
            date: body.date,
            description: desc,
            debit: isWithdrawal ? 0 : absAmount,
            credit: isWithdrawal ? absAmount : 0,
            memberId: body.memberId,
            categories: isWithdrawal ? ['Ambil'] : ['Simpan'],
            balance: 0 // Will be synced
        }).save();

        // [MYSQL-SYNC]
        try {
            await dbPool.query(
                `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [body.date, desc, isWithdrawal ? 0 : absAmount, isWithdrawal ? absAmount : 0, 0, body.memberId, isWithdrawal ? 'Ambil' : 'Simpan']
            );
        } catch(err) { console.error('MySQL Sync Error:', err.message); }

        await syncBalances();
        
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ... (PUT/DELETE omitted for brevity in instruction, keeping existing) ...

// --- EXPENSES (BELANJA & BIAYA) ---
app.post('/api/expenses', async (req, res) => {
    try {
        const body = req.body;
        const maxSeq = await Expense.findOne().sort({ seq: -1 });
        body.seq = (maxSeq?.seq || 0) + 1;
        const newItem = new Expense(body);
        await newItem.save();

        // [SYNC] Auto-create Transaction
        const lastTxn = await Transaction.findOne().sort({ seq: -1 });
        await new Transaction({
            seq: (lastTxn?.seq || 0) + 1,
            date: body.date,
            description: body.description || `Biaya: ${body.item_name}`,
            debit: 0,
            credit: body.amount,
            categories: ['Biaya'],
            balance: 0
        }).save();

        // [MYSQL-SYNC]
        try {
            await dbPool.query(
                `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [body.date, body.description || `Biaya: ${body.item_name}`, 0, body.amount, 0, null, 'Biaya']
            );
        } catch(err) { console.error('MySQL Sync Error:', err.message); }

        await syncBalances();

        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/expenses/:id', async (req, res) => {
    try {
        const body = req.body;
        const oldExp = await Expense.findById(req.params.id);
        if (!oldExp) return res.status(404).json({ error: 'Expense not found' });

        const oldDesc = oldExp.description || `Biaya: ${oldExp.item_name}`;
        const newDesc = body.description || `Biaya: ${body.item_name}`;
        const newAmount = Number(body.amount);

        await Expense.findByIdAndUpdate(req.params.id, body);

        // Sync Transaction
        await Transaction.updateMany(
            { description: oldDesc, credit: oldExp.amount },
            { $set: { description: newDesc, credit: newAmount, date: body.date } }
        );

        // Sync MySQL
        try {
            await dbPool.query(
                `UPDATE transaksi_harian SET keterangan = ?, kredit = ?, tanggal = ? WHERE keterangan = ? AND kredit = ?`,
                [newDesc, newAmount, body.date, oldDesc, oldExp.amount]
            );
        } catch(err) { console.error('MySQL Cascade Update Error:', err.message); }

        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/expenses/:id', async (req, res) => {
    try {
        const oldExp = await Expense.findById(req.params.id);
        if (!oldExp) return res.status(404).json({ error: 'Expense not found' });

        const oldDesc = oldExp.description || `Biaya: ${oldExp.item_name}`;

        await Expense.findByIdAndDelete(req.params.id);

        // Cascade Delete
        await Transaction.deleteMany({ description: oldDesc, credit: oldExp.amount });
        
        try {
            await dbPool.query(`DELETE FROM transaksi_harian WHERE keterangan = ? AND kredit = ?`, [oldDesc, oldExp.amount]);
        } catch(err) { console.error('MySQL Cascade Delete Error:', err.message); }

        await repairSequence(Expense);
        await repairSequence(Transaction);
        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- SALES (PENJUALAN) ---
app.post('/api/sales', async (req, res) => {
    try {
        const body = req.body;
        
        // Handle Agunan switch from "Disita" to "Terjual"
        if (body.agunanId) {
            await Agunan.findByIdAndUpdate(body.agunanId, { status: 'Terjual' });
        }

        const maxSeq = await Sales.findOne().sort({ seq: -1 });
        body.seq = (maxSeq?.seq || 0) + 1;
        const newItem = new Sales(body);
        await newItem.save();

        // [SYNC] Auto-create Transaction
        const lastTxn = await Transaction.findOne().sort({ seq: -1 });
        await new Transaction({
            seq: (lastTxn?.seq || 0) + 1,
            date: body.date,
            description: `Penjualan: ${body.item_name}`,
            debit: body.total,
            credit: 0,
            categories: ['Penjualan', 'Pendapatan'],
            balance: 0
        }).save();

        // [MYSQL-SYNC]
        try {
            await dbPool.query(
                `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [body.date, `Penjualan: ${body.item_name}`, body.total, 0, 0, null, 'Penjualan']
            );
        } catch(err) { console.error('MySQL Sync Error:', err.message); }

        await syncBalances();

        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/sales/:id', async (req, res) => {
    try {
        const body = req.body;
        const oldSale = await Sales.findById(req.params.id);
        if (!oldSale) return res.status(404).json({ error: 'Sales not found' });

        const oldDesc = `Penjualan: ${oldSale.item_name}`;
        const newDesc = `Penjualan: ${body.item_name}`;
        const newTotal = Number(body.total);

        await Sales.findByIdAndUpdate(req.params.id, body);

        // Sync Transaction
        await Transaction.updateMany(
            { description: oldDesc, debit: oldSale.total },
            { $set: { description: newDesc, debit: newTotal, date: body.date } }
        );

        // Sync MySQL
        try {
            await dbPool.query(
                `UPDATE transaksi_harian SET keterangan = ?, debit = ?, tanggal = ? WHERE keterangan = ? AND debit = ?`,
                [newDesc, newTotal, body.date, oldDesc, oldSale.total]
            );
        } catch(err) { console.error('MySQL Cascade Update Error:', err.message); }

        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sales/:id', async (req, res) => {
    try {
        const oldSale = await Sales.findById(req.params.id);
        if (!oldSale) return res.status(404).json({ error: 'Sales not found' });

        const oldDesc = `Penjualan: ${oldSale.item_name}`;

        await Sales.findByIdAndDelete(req.params.id);

        // Cascade Delete
        await Transaction.deleteMany({ description: oldDesc, debit: oldSale.total });
        
        try {
            await dbPool.query(`DELETE FROM transaksi_harian WHERE keterangan = ? AND debit = ?`, [oldDesc, oldSale.total]);
        } catch(err) { console.error('MySQL Cascade Delete Error:', err.message); }

        await repairSequence(Sales);
        await repairSequence(Transaction);
        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/savings/:id', async (req, res) => {
    try {
        const body = req.body;
        const oldSav = await Savings.findById(req.params.id);
        if (!oldSav) return res.status(404).json({ error: 'Savings not found' });

        const isOldWithdrawal = oldSav.type.toLowerCase().includes('ambil') || oldSav.amount < 0;
        const oldDesc = isOldWithdrawal 
            ? `Pengambilan Simpanan - ${oldSav.memberName}` 
            : `Setoran Simpanan ${oldSav.type} - ${oldSav.memberName}`;
        const oldAbs = Math.abs(oldSav.amount);

        const isNewWithdrawal = body.type.toLowerCase().includes('ambil') || body.amount < 0;
        const newDesc = isNewWithdrawal 
            ? `Pengambilan Simpanan - ${body.memberName}` 
            : `Setoran Simpanan ${body.type} - ${body.memberName}`;
        const newAbs = Math.abs(body.amount);

        await Savings.findByIdAndUpdate(req.params.id, body);

        // Sync Transaction
        await Transaction.updateMany(
            { description: oldDesc, debit: isOldWithdrawal ? 0 : oldAbs, credit: isOldWithdrawal ? oldAbs : 0 },
            { $set: { description: newDesc, debit: isNewWithdrawal ? 0 : newAbs, credit: isNewWithdrawal ? newAbs : 0, date: body.date } }
        );

        // Sync MySQL
        try {
            await dbPool.query(
                `UPDATE transaksi_harian SET keterangan = ?, debit = ?, kredit = ?, tanggal = ? WHERE keterangan = ? AND (debit = ? OR kredit = ?)`,
                [newDesc, isNewWithdrawal ? 0 : newAbs, isNewWithdrawal ? newAbs : 0, body.date, oldDesc, oldAbs, oldAbs]
            );
        } catch(err) { console.error('MySQL Cascade Update Error:', err.message); }

        await repairSequence(Savings);
        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/savings/:id', async (req, res) => {
    try {
        const oldSav = await Savings.findById(req.params.id);
        if (!oldSav) return res.status(404).json({ error: 'Savings not found' });

        const isOldWithdrawal = oldSav.type.toLowerCase().includes('ambil') || oldSav.amount < 0;
        const oldDesc = isOldWithdrawal 
            ? `Pengambilan Simpanan - ${oldSav.memberName}` 
            : `Setoran Simpanan ${oldSav.type} - ${oldSav.memberName}`;
        const oldAbs = Math.abs(oldSav.amount);

        await Savings.findByIdAndDelete(req.params.id);

        // Cascade Delete
        await Transaction.deleteMany({ description: oldDesc, debit: isOldWithdrawal ? 0 : oldAbs, credit: isOldWithdrawal ? oldAbs : 0 });
        
        try {
            await dbPool.query(`DELETE FROM transaksi_harian WHERE keterangan = ? AND (debit = ? OR kredit = ?)`, [oldDesc, oldAbs, oldAbs]);
        } catch(err) { console.error('MySQL Cascade Delete Error:', err.message); }

        await repairSequence(Savings);
        await repairSequence(Transaction);
        await syncBalances();
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- AGUNAN (ASSETS) ---
app.get('/api/agunan', async (req, res) => {
    try {
        const items = await Agunan.find().sort({ createdAt: -1 });
        res.json(items);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/agunan', async (req, res) => {
    try {
        const body = req.body;
        const maxSeq = await Agunan.findOne().sort({ seq: -1 });
        body.seq = (maxSeq?.seq || 0) + 1;
        
        // Ensure numeric fields
        if(body.admin_fee) body.admin_fee = Number(body.admin_fee);
        if(body.interest_rate) body.interest_rate = Number(body.interest_rate);
        if(body.installment_count) body.installment_count = Number(body.installment_count);
        
        const newItem = new Agunan(body);
        await newItem.save();

        // [SYNC] Auto-create Expense & Transaction for Agunan pencairan
        if (Number(body.assetValue) > 0) {
            const amount = Number(body.assetValue);
            const dateStr = body.date || new Date().toISOString().split('T')[0];
            const expenseDesc = `Agunan: ${body.item_name} (${body.memberName})`;
            const txnDesc = `Meminjamkan Agunan: ${body.item_name} (${body.memberName})`;

            const expSeq = await Expense.findOne().sort({ seq: -1 });
            await new Expense({
                seq: (expSeq?.seq || 0) + 1,
                date: dateStr,
                category: 'Biaya',
                item_name: expenseDesc,
                amount: amount,
                categories: ['Biaya', 'Meminjamkan'],
                description: `Pencairan Agunan`
            }).save();

            const lastTxn = await Transaction.findOne().sort({ seq: -1 });
            await new Transaction({
                seq: (lastTxn?.seq || 0) + 1,
                date: dateStr,
                description: txnDesc,
                debit: 0,
                credit: amount,
                categories: ['Biaya', 'Meminjamkan', 'Kas Keluar'],
                balance: 0,
                memberId: body.memberId || null
            }).save();

            try {
                await dbPool.query(
                    `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [dateStr, txnDesc, 0, amount, 0, body.memberId || null, 'Biaya']
                );
            } catch(err) { console.error('MySQL Sync Error:', err.message); }

            await syncBalances();
        }
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/agunan/payment', async (req, res) => {
    try {
        const { agunanId, paymentAmount, paymentDate } = req.body;
        const targetAgunan = await Agunan.findById(agunanId);
        if (!targetAgunan) return res.status(404).json({ error: 'Agunan not found' });

        const assetVal = Number(targetAgunan.assetValue) || 0;
        const adminFee = Number(targetAgunan.admin_fee) || 0;
        const intRate = Number(targetAgunan.interest_rate) || 0;
        const tenor = Number(targetAgunan.installment_count) || 1;

        const totalBunga = assetVal * (intRate / 100) * tenor;
        const totalPenebusan = assetVal + adminFee + totalBunga;
        const cicilanPokok = Math.round(totalPenebusan / tenor);

        const payment = Number(paymentAmount) || 0;
        const surplus = payment - cicilanPokok;

        if (payment < cicilanPokok) {
            return res.status(400).json({ error: `Pembayaran kurang dari cicilan wajib: Rp ${cicilanPokok.toLocaleString('id-ID')}` });
        }

        const dateStr = paymentDate || new Date().toISOString().split('T')[0];

        // 1. Transaction Input for Installment
        const lastTxn = await Transaction.findOne().sort({ seq: -1 });
        await new Transaction({
            seq: (lastTxn?.seq || 0) + 1,
            date: dateStr,
            description: `Bayar Cicilan Agunan: ${targetAgunan.item_name} (${targetAgunan.memberName})`,
            debit: cicilanPokok,
            credit: 0,
            categories: ['Kas Masuk', 'Agunan', 'Pendapatan'],
            balance: 0,
            memberId: targetAgunan.memberId
        }).save();

        try {
            await dbPool.query(
                `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [dateStr, `Bayar Cicilan Agunan: ${targetAgunan.item_name} (${targetAgunan.memberName})`, cicilanPokok, 0, 0, targetAgunan.memberId, 'Pendapatan']
            );
        } catch(err) { console.error('MySQL Sync Error:', err.message); }

        // 2. Extra Payment goes to Voluntary Savings
        if (surplus > 0) {
            const maxSeqSav = await Savings.findOne().sort({ seq: -1 });
            await new Savings({
                seq: (maxSeqSav?.seq || 0) + 1,
                memberId: targetAgunan.memberId,
                memberName: targetAgunan.memberName,
                date: dateStr,
                type: 'Sukarela',
                amount: surplus,
                total_savings: surplus
            }).save();

            const lastTxnSav = await Transaction.findOne().sort({ seq: -1 });
            await new Transaction({
                seq: (lastTxnSav?.seq || 0) + 1,
                date: dateStr,
                description: `Simpanan Sukarela (Sisa Cicilan Agunan): ${targetAgunan.memberName}`,
                debit: surplus,
                credit: 0,
                categories: ['Simpanan', 'Kas Masuk'],
                balance: 0,
                memberId: targetAgunan.memberId
            }).save();
            
            try {
                await dbPool.query(
                    `INSERT INTO transaksi_harian (tanggal, keterangan, debit, kredit, saldo, id_anggota, kategori) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [dateStr, `Simpanan Sukarela (Sisa Cicilan Agunan): ${targetAgunan.memberName}`, surplus, 0, 0, targetAgunan.memberId, 'Simpan']
                );
            } catch(err) { console.error('MySQL Sync Error:', err.message); }
        }

        // 3. Update Agunan Total Paid
        targetAgunan.total_paid = (Number(targetAgunan.total_paid) || 0) + cicilanPokok;
        
        // 4. Mark as 'Tertebus' if fully paid
        if (targetAgunan.total_paid >= totalPenebusan) {
            targetAgunan.status = 'Tertebus';
        }
        await targetAgunan.save();

        await repairSequence(Transaction);
        await syncBalances();
        
        res.json({ success: true, surplus: surplus, cicilan: cicilanPokok });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/agunan/seize', async (req, res) => {
    try {
        const { agunanId } = req.body;
        const targetAgunan = await Agunan.findById(agunanId);
        if (!targetAgunan) return res.status(404).json({ error: 'Agunan not found' });

        if (targetAgunan.status === 'Disita' || targetAgunan.status === 'Tertebus') {
            return res.status(400).json({ error: 'Status agunan tidak valid untuk disita.' });
        }

        const assetVal = Number(targetAgunan.assetValue) || 0;
        const adminFee = Number(targetAgunan.admin_fee) || 0;
        const intRate = Number(targetAgunan.interest_rate) || 0;
        const tenor = Number(targetAgunan.installment_count) || 1;

        const totalBunga = assetVal * (intRate / 100) * tenor;
        const totalPenebusan = assetVal + adminFee + totalBunga;
        const totalPaid = Number(targetAgunan.total_paid) || 0;

        const sisaHutang = totalPenebusan - totalPaid;

        targetAgunan.status = 'Disita';
        await targetAgunan.save();
        
        res.json({ success: true, sisaHutang });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/agunan/:id', async (req, res) => {
    try {
        const body = req.body;
        // Ensure numeric fields if present
        if(body.admin_fee !== undefined) body.admin_fee = Number(body.admin_fee);
        if(body.interest_rate !== undefined) body.interest_rate = Number(body.interest_rate);
        if(body.installment_count !== undefined) body.installment_count = Number(body.installment_count);

        const oldAgunan = await Agunan.findById(req.params.id);
        if (!oldAgunan) return res.status(404).json({ error: 'Agunan not found' });

        const isTaksiranChanged = Number(oldAgunan.assetValue) !== Number(body.assetValue);
        const isNameChanged = oldAgunan.item_name !== body.item_name || oldAgunan.memberName !== body.memberName;

        await Agunan.findByIdAndUpdate(req.params.id, body);

        // Cascade Updates to Biaya and Buku Kas
        if (isTaksiranChanged || isNameChanged) {
            const oldExpenseDesc = `Agunan: ${oldAgunan.item_name} (${oldAgunan.memberName})`;
            const oldTxnDesc = `Meminjamkan Agunan: ${oldAgunan.item_name} (${oldAgunan.memberName})`;
            
            const newExpenseDesc = `Agunan: ${body.item_name} (${body.memberName})`;
            const newTxnDesc = `Meminjamkan Agunan: ${body.item_name} (${body.memberName})`;
            const newAmount = Number(body.assetValue);

            // Update Expense
            await Expense.updateMany(
                { category: 'Biaya', item_name: oldExpenseDesc },
                { $set: { item_name: newExpenseDesc, amount: newAmount } }
            );

            // Update Transaction (Buku Kas)
            await Transaction.updateMany(
                { description: oldTxnDesc },
                { $set: { description: newTxnDesc, credit: newAmount } }
            );

            // Update MySQL
            try {
                await dbPool.query(
                    `UPDATE transaksi_harian SET keterangan = ?, kredit = ? WHERE keterangan = ?`,
                    [newTxnDesc, newAmount, oldTxnDesc]
                );
            } catch(err) { console.error('MySQL Cascade Update Error:', err.message); }
            
            await syncBalances();
        }

        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/agunan/:id', async (req, res) => {
    try {
        const agunan = await Agunan.findById(req.params.id);
        if (!agunan) return res.status(404).json({ error: 'Agunan not found' });

        // 1. Delete associated transactions (Cicilan)
        await Transaction.deleteMany({
            memberId: agunan.memberId,
            description: new RegExp(`Bayar Cicilan Agunan: ${agunan.item_name}`, 'i')
        });

        // 2. Delete associated transactions (Susuk) and corresponding Savings
        const susukDesc = `Simpanan Sukarela (Sisa Cicilan Agunan): ${agunan.memberName}`;
        const susukTxns = await Transaction.find({ memberId: agunan.memberId, description: susukDesc });
        
        for(const t of susukTxns) {
            await Savings.deleteMany({ 
                memberId: agunan.memberId, 
                date: t.date, 
                type: 'Sukarela', 
                amount: t.debit 
            });
        }
        await Transaction.deleteMany({ memberId: agunan.memberId, description: susukDesc });

        // 3. Delete Expense Logic (if Agunan asset was recorded as Expense)
        await Expense.deleteMany({
            category: 'Biaya',
            item_name: `Agunan: ${agunan.item_name} (${agunan.memberName})`
        });
        await Transaction.deleteMany({
            description: `Meminjamkan Agunan: ${agunan.item_name} (${agunan.memberName})`
        });

        // 4. MySQL Cleanup
        try {
            // Delete Kas Keluar created during Agunan initial creation
            await dbPool.query(`DELETE FROM transaksi_harian WHERE id_anggota = ? AND keterangan = ?`, [agunan.memberId || null, `Meminjamkan Agunan: ${agunan.item_name} (${agunan.memberName})`]);
            // Delete installmment payments
            await dbPool.query(`DELETE FROM transaksi_harian WHERE id_anggota = ? AND keterangan LIKE ?`, [agunan.memberId, `Bayar Cicilan Agunan: ${agunan.item_name}%`]);
            await dbPool.query(`DELETE FROM transaksi_harian WHERE id_anggota = ? AND keterangan = ?`, [agunan.memberId, susukDesc]);
        } catch(err) { console.error('MySQL Cleanup Error:', err.message); }

        // 5. Delete the Agunan itself
        await Agunan.findByIdAndDelete(req.params.id);

        // 6. Sync Sequences & Balances
        await repairSequence(Transaction);
        await repairSequence(Savings);
        await repairSequence(Expense);
        await syncBalances();

        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- PIUTANG (ACCOUNTS RECEIVABLE) ---
app.get('/api/piutang/calculate', async (req, res) => {
    try {
        const { memberId } = req.query;
        let matchStage = { 
            categories: { $in: ['Piutang', 'Hutang'] } // Both sides of debt
        };
        if (memberId) matchStage.memberId = memberId;

        const results = await Transaction.aggregate([
            { $match: matchStage },
            { $group: {
                _id: "$memberId",
                totalDebt: { $sum: "$credit" }, // Credit in cash book usually means "giving out" money (Piutang for KPT)
                totalPaid: { $sum: "$debit" },   // Debit in cash book usually means "receiving" money (Payment for KPT)
                lastTransaction: { $max: "$date" }
            }},
            { $project: {
                memberId: "$_id",
                totalDebt: 1,
                totalPaid: 1,
                balance: { $subtract: ["$totalDebt", "$totalPaid"] },
                lastTransaction: 1
            }}
        ]);

        let agunanQuery = { status: 'Stored' };
        if (memberId) agunanQuery.memberId = memberId;
        const activeAgunan = await Agunan.find(agunanQuery);

        // Merge Agunan data into piutang map
        const piutangMap = {};
        results.forEach(r => { piutangMap[r.memberId] = r; });

        activeAgunan.forEach(ag => {
            if (!ag.memberId) return;
            const assetVal = Number(ag.assetValue) || 0;
            const adminFee = Number(ag.admin_fee) || 0;
            const intRate = Number(ag.interest_rate) || 0;
            const tenor = Number(ag.installment_count) || 1;
            const totalPenebusan = assetVal + adminFee + (assetVal * (intRate / 100) * tenor);
            const totalPaid = Number(ag.total_paid) || 0;
            const sisaAgunan = totalPenebusan - totalPaid;
            
            if (sisaAgunan > 0) {
                if (!piutangMap[ag.memberId]) {
                    piutangMap[ag.memberId] = {
                        memberId: ag.memberId,
                        totalDebt: 0,
                        totalPaid: 0,
                        balance: 0,
                        lastTransaction: ag.date || ag.application_date || new Date().toISOString().split('T')[0]
                    };
                }
                piutangMap[ag.memberId].totalDebt += sisaAgunan;
                piutangMap[ag.memberId].balance += sisaAgunan;
            }
        });

        const mergedResults = Object.values(piutangMap).sort((a, b) => b.balance - a.balance);

        // Enrich with member names from MySQL
        const [members] = await dbPool.query('SELECT nomor_anggota_string, nama_lengkap FROM anggota');
        const memberMap = {};
        members.forEach(m => memberMap[m.nomor_anggota_string] = m.nama_lengkap);

        const enriched = mergedResults.map(r => ({
            ...r,
            memberName: memberMap[r.memberId] || 'Bukan Anggota'
        }));

        res.json(enriched);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Get all savings with member names from MySQL (Recovered Route)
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

// Smart Check for Savings
app.post('/api/smart-check/savings', async (req, res) => {
    const { memberId } = req.body;
    const errors = [];
    
    const savings = await Savings.find({ memberId }).sort({ date: 1 });
    
    // Duplicate detection
    const checkMap = {};
    for (const s of savings) {
        const key = `${s.date}-${s.type}`;
        if (checkMap[key]) {
            errors.push({
                type: 'DUPLICATE',
                msg: `Duplikasi setoran ${s.type} pada tanggal ${s.date}`
            });
        }
        checkMap[key] = true;
    }
    
    res.json({
        clean: errors.length === 0,
        errors,
        memberId
    });
});

// Master Data
app.get('/api/master-all', async (req, res) => {
    try {
        const [jabatan] = await dbPool.query("SELECT * FROM master_jabatan ORDER BY kode ASC");
        const [kelompok] = await dbPool.query("SELECT * FROM master_kelompok ORDER BY kode ASC");
        const [wilayah] = await dbPool.query("SELECT * FROM master_wilayah ORDER BY kode ASC");
        const [tempat] = await dbPool.query("SELECT * FROM master_tempat_tinggal ORDER BY kode ASC");
        res.json({ jabatan, kelompok, wilayah, tempat_tinggal: tempat });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Helper for Master Tables
const getMasterTable = (cat) => {
    if(cat === 'jabatan') return { table: 'master_jabatan', nameField: 'nama_jabatan' };
    if(cat === 'kelompok') return { table: 'master_kelompok', nameField: 'nama_kelompok' };
    if(cat === 'wilayah') return { table: 'master_wilayah', nameField: 'nama_wilayah' };
    if(cat === 'tempat_tinggal') return { table: 'master_tempat_tinggal', nameField: 'nama_tempat' };
    return null;
}

app.post('/api/master', async (req, res) => {
    try {
        const { category, kode, nama } = req.body;
        const conf = getMasterTable(category);
        if(!conf) return res.status(400).json({ error: 'Invalid Category' });
        await dbPool.query(`INSERT INTO ${conf.table} (kode, ${conf.nameField}) VALUES (?, ?)`, [kode, nama]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/master', async (req, res) => {
    try {
        const { category, kode, nama } = req.body;
        const conf = getMasterTable(category);
        if(!conf) return res.status(400).json({ error: 'Invalid Category' });
        await dbPool.query(`UPDATE ${conf.table} SET ${conf.nameField} = ? WHERE kode = ?`, [nama, kode]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/master/:category/:kode', async (req, res) => {
    try {
        const { category, kode } = req.params;
        const conf = getMasterTable(category);
        if(!conf) return res.status(400).json({ error: 'Invalid Category' });
        await dbPool.query(`DELETE FROM ${conf.table} WHERE kode = ?`, [kode]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Members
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
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/members/:id', async (req, res) => {
    try {
        const { id } = req.params;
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
        if (rows.length === 0) return res.status(404).json({ error: 'Member not found' });
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/members', async (req, res) => {
    const { kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nama_lengkap, nik, nomor_telepon } = req.body;
    try {
        const [rows] = await dbPool.query(
            `SELECT MAX(nomor_urut) as max_urut FROM anggota 
             WHERE kode_jabatan = ? AND kode_kelompok = ? AND kode_wilayah = ? AND kode_tempat_tinggal = ?`,
            [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal]
        );
        const nextSeq = (rows[0].max_urut || 0) + 1;
        await dbPool.query(
            `INSERT INTO anggota (kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nomor_urut, nama_lengkap, nik, nomor_telepon) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nextSeq, nama_lengkap, nik, nomor_telepon]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/members/:id', async (req, res) => {
    const { id } = req.params;
    const { kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nama_lengkap, nik, nomor_telepon, alamat } = req.body;
    try {
        // Find member by nomor_anggota_string or id
        const query = isNaN(id) ? 'nomor_anggota_string = ?' : 'id = ?';
        await dbPool.query(
            `UPDATE anggota 
             SET kode_jabatan = ?, kode_kelompok = ?, kode_wilayah = ?, kode_tempat_tinggal = ?,
                 nama_lengkap = ?, nik = ?, nomor_telepon = ?, alamat = ?
             WHERE ${query}`,
            [kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal, nama_lengkap, nik, nomor_telepon, alamat, id]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/members/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const query = isNaN(id) ? 'nomor_anggota_string = ?' : 'id = ?';
        await dbPool.query(`DELETE FROM anggota WHERE ${query}`, [id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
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

// ============================================================================
// 🛍️ SALES (PENJUALAN) ROUTES
// ============================================================================

app.get('/api/sales', async (req, res) => {
    try {
        const data = await Sales.find().sort({ date: -1 });
        res.json(data);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sales', async (req, res) => {
    try {
        const body = req.body;
        const maxSeq = await Sales.findOne().sort({ seq: -1 });
        body.seq = (maxSeq?.seq || 0) + 1;
        const newItem = new Sales(body);
        await newItem.save();
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/sales/:id', async (req, res) => {
    try {
        await Sales.findByIdAndUpdate(req.params.id, req.body);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sales/:id', async (req, res) => {
    try {
        await Sales.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sales-reset', async (req, res) => {
    try {
        await Sales.deleteMany({});
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Smart SHU Distribution
app.post('/api/calculator/smart-shu-dist', async (req, res) => {
    try {
        const { totalSHU, jasaModalPercent, jasaUsahaPercent, startDate, endDate } = req.body;
        const [members] = await dbPool.query('SELECT id, nomor_anggota_string, nama_lengkap FROM anggota');
        const result = await calculatorService.calculateSmartSHUDistribution(
            Number(totalSHU || 0), 
            jasaModalPercent ? Number(jasaModalPercent) : null, 
            jasaUsahaPercent ? Number(jasaUsahaPercent) : null, 
            startDate, 
            endDate,
            members
        );
        res.json({ distributions: result.details });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Added for SHU Calculator Compatibility
app.post('/api/shu/calculate', async (req, res) => {
    try {
        const { totalSHU, percentModal, percentUsaha, startDate, endDate } = req.body;
        const [members] = await dbPool.query('SELECT id, nomor_anggota_string, nama_lengkap FROM anggota');
        const result = await calculatorService.calculateSmartSHUDistribution(
            Number(totalSHU), 
            Number(percentModal), 
            Number(percentUsaha), 
            startDate, 
            endDate,
            members
        );
        res.json(result);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/shu/indexing', async (req, res) => {
    try {
        const year = req.query.year || new Date().getFullYear();
        const [members] = await dbPool.query('SELECT id, nomor_anggota_string, nama_lengkap FROM anggota');
        const results = await calculatorService.calculateIndexing(Number(year), members);
        res.json(results);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/pdf/shu/:year', async (req, res) => {
    try {
        const { year } = req.params;
        const letterData = req.query.letterData ? JSON.parse(req.query.letterData) : null;
        const pdfBuffer = await pdfService.exportSHU(year, letterData);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_SHU_${year}.pdf`);
        res.send(pdfBuffer);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- SALES CATEGORIES ---
app.get('/api/sales-categories', async (req, res) => {
    try {
        const data = await SalesCategory.find().sort({ name: 1 });
        res.json(data);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/sales-categories', async (req, res) => {
    try {
        const newItem = new SalesCategory(req.body);
        await newItem.save();
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sales-categories/:id', async (req, res) => {
    try {
        await SalesCategory.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- EXPENSES (BELANJA & BIAYA) ---
app.get('/api/expenses', async (req, res) => {
    try {
        const data = await Expense.find().sort({ date: -1 });
        res.json(data);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/expenses', async (req, res) => {
    try {
        const body = req.body;
        const maxSeq = await Expense.findOne().sort({ seq: -1 });
        body.seq = (maxSeq?.seq || 0) + 1;
        const newItem = new Expense(body);
        await newItem.save();
        res.json(newItem);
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

// --- PURCHASE CATEGORIES ---
app.get('/api/purchase-categories', async (req, res) => {
    try {
        const data = await PurchaseCategory.find();
        res.json(data);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/purchase-categories', async (req, res) => {
    try {
        const newItem = new PurchaseCategory(req.body);
        await newItem.save();
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/purchase-categories/:id', async (req, res) => {
    try {
        await PurchaseCategory.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- OP EXPENSE CATEGORIES ---
app.get('/api/op-expense-categories', async (req, res) => {
    try {
        const data = await OpExpenseCategory.find();
        res.json(data);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/op-expense-categories', async (req, res) => {
    try {
        const newItem = new OpExpenseCategory(req.body);
        await newItem.save();
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/op-expense-categories/:id', async (req, res) => {
    try {
        await OpExpenseCategory.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ML Routes
app.post('/api/ml/train', async (req, res) => {
    try {
        const result = await runMLEngine();
        // Also perform clustering
        const clusters = await mlEngine.performClustering();
        result.clusters = clusters.clusters;
        res.json(result);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/ml/insights', async (req, res) => {
    try {
        const { risk, tier } = req.query;
        let query = {};
        if (risk) query.risk_category = risk;
        if (tier) query.loyalty_tier = tier;
        const insights = await MLKnowledge.find(query).sort({ total_savings: -1 });
        res.json(insights);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// CASH FLOW FORECASTING ENDPOINT
app.get('/api/ml/balance-flow', async (req, res) => {
    try {
        const transactions = await Transaction.find().sort({ date: 1 });
        
        // Group by month
        const monthlyStats = {};
        transactions.forEach(t => {
            const monthKey = t.date.substring(0, 7); // YYYY-MM
            if (!monthlyStats[monthKey]) {
                monthlyStats[monthKey] = { in: 0, out: 0, balance: 0 };
            }
            monthlyStats[monthKey].in += (t.debit || 0);
            monthlyStats[monthKey].out += (t.credit || 0);
        });

        const sortedMonths = Object.keys(monthlyStats).sort();
        const balanceHistory = [];
        let runningBalance = 0;
        
        // Calculate insights
        let totalIn = 0, totalOut = 0;
        
        sortedMonths.forEach(m => {
            const stat = monthlyStats[m];
            runningBalance += (stat.in - stat.out);
            balanceHistory.push(runningBalance);
            totalIn += stat.in;
            totalOut += stat.out;
        });

        const avgMonthlyIn = totalIn / (sortedMonths.length || 1);
        const avgMonthlyOut = totalOut / (sortedMonths.length || 1);
        
        // Calculate Volatility (Standard Deviation of net flow)
        const netFlows = sortedMonths.map(m => monthlyStats[m].in - monthlyStats[m].out);
        const meanFlow = netFlows.reduce((a, b) => a + b, 0) / (netFlows.length || 1);
        const variance = netFlows.reduce((a, b) => a + Math.pow(b - meanFlow, 2), 0) / (netFlows.length || 1);
        const volatility = Math.sqrt(variance);

        // Simple Linear Forecast (Next 3 Months)
        const forecast = [];
        if (balanceHistory.length >= 2) {
            const lastVal = balanceHistory[balanceHistory.length - 1];
            const prevVal = balanceHistory[balanceHistory.length - 2];
            const trend = (lastVal - prevVal); // Simple Slope
            
            for (let i = 1; i <= 3; i++) {
                forecast.push(lastVal + (trend * i));
            }
        } else {
             // Fallback if not enough data
             const lastVal = balanceHistory[balanceHistory.length - 1] || 0;
             forecast.push(lastVal * 1.05, lastVal * 1.10, lastVal * 1.15);
        }

        res.json({
            history: {
                balance: balanceHistory.length > 0 ? balanceHistory : [0]
            },
            forecast,
            insights: {
                riskStatus: volatility > avgMonthlyIn * 0.5 ? 'UNSTABLE' : 'STABLE',
                avgMonthlyIn,
                avgMonthlyOut,
                volatility: Math.round(volatility)
            }
        });

    } catch (e) {
        console.error('Balance Flow Error:', e);
        res.status(500).json({ error: e.message });
    }
});

// --- SYSTEM SETTINGS API ---
app.get('/api/settings', async (req, res) => {
    try {
        let settings = await SystemSettings.findOne();
        if (!settings) {
            settings = await new SystemSettings({}).save();
        }
        res.json(settings);
    } catch (e) {
        console.error('❌ Settings Save Error:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/settings', async (req, res) => {
    try {
        const { logo_koperasi, logo_kpt, header_lines, footer_text, shu_config, active_year } = req.body;
        let settings = await SystemSettings.findOne();
        if (!settings) {
            settings = new SystemSettings({});
        }
        
        if (logo_koperasi !== undefined) settings.logo_koperasi = logo_koperasi;
        if (logo_kpt !== undefined) settings.logo_kpt = logo_kpt;
        if (header_lines !== undefined) settings.header_lines = header_lines;
        if (footer_text !== undefined) settings.footer_text = footer_text;
        if (active_year !== undefined) settings.active_year = active_year;
        
        if (shu_config !== undefined) {
            // Ensure shu_config object exists on settings
            if (!settings.shu_config) settings.shu_config = {};
            
            // Merge nested config items individually to avoid losing existing fields if partially provided
            Object.keys(shu_config).forEach(key => {
                settings.shu_config[key] = shu_config[key];
            });
            // Mark as modified if it's a nested object
            settings.markModified('shu_config');
        }
        
        await settings.save();
        res.json(settings);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date(),
        services: {
            search: 'active',
            calculator: 'active',
            pdf: 'active',
            ai: 'active'
        }
    });
});

// Start server
log(`📡 Attempting to start server on port ${PORT}...`);
app.listen(PORT, () => {
    log('✅ Server successfully bound to port ' + PORT);
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 KPT SMART SYSTEM - Enhanced Server                  ║
║                                                           ║
║   Server running on port ${PORT}                            ║
║                                                           ║
║   ✅ Smart Search      - Active                          ║
║   ✅ Auto Calculator   - Active                          ║
║   ✅ PDF Export        - Active                          ║
║   ✅ MAIA AI           - Active                          ║
║   ✅ ML Engine         - Active                          ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
});

module.exports = app;
