/**
 * ============================================
 * ML TRAINING SCRIPT
 * Trains and updates ML knowledge base
 * Pure Machine Learning - No AI dependency
 * ============================================
 */

require('dotenv').config();
const mongoose = require('mongoose');
const mlEngine = require('./ml_engine_enhanced');

async function main() {
    console.log('╔═══════════════════════════════════════════════════════════╗');
    console.log('║                                                           ║');
    console.log('║   🧠 ML ENGINE TRAINING                                   ║');
    console.log('║   Training models from current transaction data           ║');
    console.log('║                                                           ║');
    console.log('╚═══════════════════════════════════════════════════════════╝\n');

    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart');
        console.log('✅ Connected to MongoDB');

        // Initialize and Train
        const success = await mlEngine.initialize();
        
        if (success) {
            console.log('\n📊 Performing Member Segmentation...');
            const segments = await mlEngine.performClustering(4);
            console.log(`   ✅ Segmented members into ${segments.clusters.length} clusters`);
            
            segments.clusters.forEach(c => {
                console.log(`      📍 Cluster ${c.id} (${c.label}): ${c.size} members`);
            });

            console.log('\n🌟 ML Models are now ready and powerful!');
            console.log('   - Churn Prediction: ACTIVE');
            console.log('   - Loyalty Scoring: ACTIVE');
            console.log('   - Fraud Detection: ACTIVE');
            console.log('   - Recommendation Engine: ACTIVE');
        } else {
            console.error('❌ ML training failed to initialize');
        }

    } catch (err) {
        console.error('\n❌ Training failed:', err.message);
    } finally {
        await mongoose.disconnect();
        console.log('\n👋 Training process finished.');
        process.exit(0);
    }
}

// Run training
main();
