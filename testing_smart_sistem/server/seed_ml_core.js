const mongoose = require('mongoose');
const { MLKnowledge } = require('./models_ml');
const dotenv = require('dotenv');
dotenv.config();

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart')
    .then(async () => {
        console.log('Connected to MongoDB');
        
        await MLKnowledge.deleteMany({});
        
        const members = [
            { id: '10051203001', name: 'SIGIT HERI PRASETYO' },
            { id: '10051203002', name: 'BUDI SANTOSO' },
            { id: '10051203003', name: 'ANI WIDAYATI' }
        ];

        const data = members.map(m => ({
            memberId: m.id,
            memberName: m.name,
            total_savings: Math.floor(Math.random() * 5000000) + 1000000,
            avg_deposit: 50000,
            max_deposit: 200000,
            wallet_share_ratio: 0.8,
            txn_count: Math.floor(Math.random() * 20) + 5,
            consistency_score: Math.floor(Math.random() * 40) + 60,
            days_since_last_txn: Math.floor(Math.random() * 10),
            active_months: 12,
            risk_category: 'Low',
            loyalty_tier: 'Gold',
            recommended_product: 'Investasi Ternak'
        }));
        
        await MLKnowledge.insertMany(data);
        console.log('Success: Seeded ML Member Patterns');
        process.exit();
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
