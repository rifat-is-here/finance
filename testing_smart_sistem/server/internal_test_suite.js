const mongoose = require('mongoose');
const { Transaction, Savings, Expense, Sales, Agunan } = require('./models');
const { OpenAI } = require('openai');
require('dotenv').config();

// ML Engine simulator (mengimport logic yang ada)
const { MLKnowledge } = require('./models_ml');
// Note: runMLEngine might be complex to invoke standalone if it depends on running app state, 
// but we can test the connection to ML models.

async function internalTest() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ MongoDB Connected');

        // 1. DATA INTEGRITY CHECK
        const txn = await Transaction.countDocuments();
        console.log(`\n📊 DATA INTEGRITY:`);
        console.log(`   Transactions: ${txn}`);
        
        const firstTx = await Transaction.findOne().sort({ seq: 1 });
        console.log(`   Seq 1: ${firstTx?.description} (Saldo: ${firstTx?.balance?.toLocaleString()})`);
        
        if (firstTx && firstTx.description.includes('Saldo Bulan Desember 2022')) {
            console.log('   ✅ Urutan Data Benar');
        } else {
            console.log('   ❌ Urutan Data SALAH');
        }

        // 2. MAIA AI TEST
        console.log('\n🤖 TESTING MAIA CONNECTION...');
        if (!process.env.MAIA_API_KEY) {
            console.log('   ⚠️ SKIPPING MAIA (No API KEY)');
        } else {
            const maia = new OpenAI({ 
                apiKey: process.env.MAIA_API_KEY, 
                baseURL: process.env.MAIA_BASE_URL 
            });
            
            try {
                const completion = await maia.chat.completions.create({
                    model: 'maia/gemini-2.5-flash', // Match index.js model
                    messages: [
                        { role: 'system', content: 'You are a financial assistant.' },
                        { role: 'user', content: 'Say "MAIA is Online" if you hear me.' }
                    ]
                });
                console.log(`   ✅ MAIA RESPONSE: "${completion.choices[0].message.content}"`);
            } catch (e) {
                console.log(`   ❌ MAIA ERROR: ${e.message}`);
            }
        }

        // 3. ML KNOWLEDGE CHECK
        console.log('\n🧠 TESTING ML KNOWLEDGE BASE...');
        const knowledgeCount = await MLKnowledge.countDocuments();
        console.log(`   📚 Knowledge Items: ${knowledgeCount}`);
        
        if (knowledgeCount === 0) {
            console.log('   ⚠️ ML Knowledge kosong. Melakukan inisialisasi awal...');
            // Create dummy knowledge to prove DB connect
            await new MLKnowledge({
                topic: 'Init Test',
                content: 'System initialization check',
                confidence: 1.0,
                source: 'System Test'
            }).save();
            console.log('   ✅ ML Knowledge Write Test OK');
        } else {
            const sample = await MLKnowledge.findOne();
            console.log(`   ✅ ML Read OK: "${sample.topic}"`);
        }

        process.exit(0);
    } catch (e) {
        console.error('❌ FATAL ERROR:', e);
        process.exit(1);
    }
}

internalTest();
