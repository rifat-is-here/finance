const mongoose = require('mongoose');

// Schema untuk menyimpan "Pengetahuan" / Feature Store hasil olahan data
const MLKnowledgeSchema = new mongoose.Schema({
    memberId: String,          // ID Anggota (Unik)
    memberName: String,
    
    // --- FEATURES (X) ---
    // 1. Dimensi Keuangan (Monetary)
    total_savings: Number,     // Total Saldo
    avg_deposit: Number,       // Rata-rata nominal setor
    max_deposit: Number,       // Setoran terbesar
    wallet_share_ratio: Number, // Rasio SS berbanding SW (Indikator kekayaan lebih)

    // 2. Dimensi Perilaku (Frequency & Recency)
    txn_count: Number,         // Total kali transaksi
    consistency_score: Number, // 0-100 (Seberapa rutin dia nabung)
    days_since_last_txn: Number, // Recency (Hari sejak transaksi terakhir)
    active_months: Number,     // Berapa bulan dia aktif menabung
    
    // 3. Dimensi Profil (Demographic)
    region_code: String,       // Wilayah (Encoded)
    role_weight: Number,       // Jabatan (Bobot)

    // --- LABELS / PREDICTIONS (Y) ---
    modelType: String,         // 'Churn', 'Loyalty', 'Recommendation'
    risk_category: String,     // 'Low', 'Medium', 'High' (Churn Risk)
    loyalty_tier: String,      // 'Platinum', 'Gold', 'Silver', 'Bronze'
    recommended_product: String, // 'Pinjaman Besar', 'Pinjaman Kecil', 'Investasi'
    
    updatedAt: { type: Date, default: Date.now }
});

const SystemKnowledgeSchema = new mongoose.Schema({
    topic: String,
    content: String,
    keywords: [String],
    category: { type: String, enum: ['Tutorial', 'Accounting', 'System', 'ML'] },
    updatedAt: { type: Date, default: Date.now }
});

const MLKnowledge = mongoose.model('MLKnowledge', MLKnowledgeSchema);
const SystemKnowledge = mongoose.model('SystemKnowledge', SystemKnowledgeSchema);

module.exports = { MLKnowledge, SystemKnowledge };
