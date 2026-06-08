const mysql = require('mysql2/promise');
const mongoose = require('mongoose');
const { Savings } = require('./models');
const { MLKnowledge } = require('./models_ml');
const dotenv = require('dotenv');

dotenv.config();

// ML ENGINE: EXPERT SYSTEM & FEATURE ENGINEERING
// Ini bukan sekadar query, tapi "Feature Extraction" untuk Machine Learning

async function runMLEngine() {
    console.log("🧠 ML ENGINE STARTING...");
    console.log("... Aggregating Raw Data from MySQL (Members) & MongoDB (Transactions)");

    // 1. KONEKSI
    const dbPool = mysql.createPool({
        host: 'localhost', user: 'root', password: '', database: 'kpt_cooperative',
        waitForConnections: true, connectionLimit: 10
    });
    
    // Cek koneksi mongoose (kalau dipanggil external, perlu connect ulang)
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(process.env.MONGO_URI);
    }

    try {
        // 2. GET RAW DATA
        const [members] = await dbPool.query("SELECT * FROM anggota");
        const allSavings = await Savings.find({});
        
        console.log(`📊 Processing ${members.length} Members & ${allSavings.length} Transactions...`);

        let knowledgeBase = [];
        const NOW = new Date();

        // 3. FEATURE ENGINEERING LOOP
        for (const m of members) {
            const mId = m.nomor_anggota_string;
            
            // Filter transaksi milik member ini
            const myTxns = allSavings.filter(s => s.memberId === mId);
            
            // --- CALCULATION (MATH) ---
            const totalSw = myTxns.filter(s => s.type === 'SW').reduce((a, b) => a + b.amount, 0);
            const totalSs = myTxns.filter(s => s.type === 'SS').reduce((a, b) => a + b.amount, 0);
            const totalSavings = totalSw + totalSs;
            
            const count = myTxns.length;
            const avgDeposit = count > 0 ? totalSavings / count : 0;
            const maxDeposit = count > 0 ? Math.max(...myTxns.map(s => s.amount)) : 0;

            // Recency (Hari)
            let daysSince = 999;
            if (count > 0) {
                // Sort date desc
                const dates = myTxns.map(s => new Date(s.date)).sort((a,b) => b-a);
                const lastDate = dates[0];
                const diffTime = Math.abs(NOW - lastDate);
                daysSince = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
            }

            // Consistency Score (Variance of Month)
            // Logic: Kalau dia setor tiap bulan, score tinggi. Kalau bolong-bolong, rendah.
            let consistency = 0;
            if (count > 0) {
                const uniqueMonths = new Set(myTxns.map(s => s.date.substring(0, 7))).size; // YYYY-MM
                // Asumsi max consistensi = aktif 12 bulan terakhir. 
                // Simplifikasi: Ratio bulan aktif vs total bulan sejak gabung (disini kita hardcode based on txn count dulu)
                consistency = Math.min(100, (uniqueMonths / 12) * 100); 
            }

            // --- LABELING / CLASSIFICATION (RULE BASED AI) ---
            
            // 1. Loyalty Tier
            let tier = 'Bronze';
            if (totalSavings > 10000000) tier = 'Platinum';
            else if (totalSavings > 5000000) tier = 'Gold';
            else if (totalSavings > 1000000) tier = 'Silver';

            // 2. Churn Risk (Resiko Kabur)
            let risk = 'Low';
            if (daysSince > 90) risk = 'High'; // Gak atif 3 bulan
            else if (daysSince > 30) risk = 'Medium';

            // 3. Rekomendasi Produk
            let product = 'Simpanan Berjangka';
            if (tier === 'Platinum' && risk === 'Low') product = 'Investasi Prioritas';
            if (risk === 'High') product = 'Program Retensi (Promo)';
            if (totalSs > totalSw * 2) product = 'Saham Koperasi'; // Suka nabung sukarela

            // PUSH TO DATASET
            knowledgeBase.push({
                memberId: mId,
                memberName: m.nama_lengkap,
                total_savings: totalSavings,
                avg_deposit: Math.floor(avgDeposit),
                max_deposit: maxDeposit,
                wallet_share_ratio: totalSw === 0 ? 0 : Number((totalSs / totalSw).toFixed(2)),
                txn_count: count,
                consistency_score: Math.floor(consistency),
                days_since_last_txn: daysSince,
                active_months: count > 0 ? new Set(myTxns.map(s => s.date.substring(0, 7))).size : 0,
                region_code: m.kode_wilayah,
                role_weight: m.kode_jabatan === '02' ? 10 : 1, // Pengurus bobot lebih
                risk_category: risk,
                loyalty_tier: tier,
                recommended_product: product
            });
        }

        // 4. SAVE TO MONGODB (ML Feature Store)
        console.log(`💾 Saving Knowledge Base (${knowledgeBase.length} Vectors) to MongoDB...`);
        
        // Clear old knowledge
        await MLKnowledge.deleteMany({});
        
        // Insert new
        await MLKnowledge.insertMany(knowledgeBase);

        console.log("✅ ML KNOWLEDGE BASE UPDATED SUCCESSFULLY!");
        return { success: true, count: knowledgeBase.length };

    } catch (err) {
        console.error("ML ENGINE ERROR:", err);
        return { success: false, error: err.message };
    } finally {
        await dbPool.end();
        // Jangan close mongoose kalau dipanggil dari server API
    }
}

module.exports = { runMLEngine };
