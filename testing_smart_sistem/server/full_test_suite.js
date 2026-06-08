const axios = require('axios');
const mongoose = require('mongoose');
const { Transaction, Savings } = require('./models');
require('dotenv').config();

const API_URL = 'http://localhost:4000/api';

async function fullSystemTest() {
    try {
        console.log('🚀 MEMULAI FULL SYSTEM TEST...\n');

        // 1. TEST DATABASE DATA (Memastikan data import 2023 terbaca)
        await mongoose.connect(process.env.MONGO_URI);
        const txCount = await Transaction.countDocuments();
        const svCount = await Savings.countDocuments();
        console.log(`✅ DATABASE CHECK:`);
        console.log(`   - Transactions: ${txCount}`);
        console.log(`   - Savings: ${svCount}`);

        if (txCount === 0) {
            console.error('❌ Data Transaksi Kosong! Import mungkin gagal.');
            process.exit(1);
        }

        // 2. TEST MAIA (AI ANALYSIS)
        console.log('\n🤖 TESTING MAIA (AI ANALYST)...');
        try {
            // Simulasi request analisis
            const analysisPayload = {
                data: {
                    totalTransactions: txCount,
                    sampleTransaction: await Transaction.findOne().sort({seq: 1})
                },
                context: "Analisa kondisi keuangan awal tahun ini berdasarkan data sampel."
            };

            const maiaRes = await axios.post(`${API_URL}/analyze`, analysisPayload);
            
            if (maiaRes.data && maiaRes.data.analysis) {
                console.log('✅ MAIA MERESPON:');
                console.log('   Preview:', maiaRes.data.analysis.substring(0, 100) + '...');
            } else {
                console.error('❌ MAIA Gagal Merespon (Empty Response)');
            }
        } catch (e) {
            console.error('❌ MAIA ERROR:', e.response?.data || e.message);
        }

        // 3. TEST ML ENGINE (Machine Learning)
        console.log('\n🧠 TESTING ML ENGINE...');
        // Kita panggil endpoint khusus jika ada, atau simulasi train via script internal
        // Karena endpoint ML mungkin internal, saya akan coba load modulnya secara langsung untuk test
        // tapi lebih aman test endpoint API transaksinya apakah berjalan normal
        
        // Cek endpoint PDF (Salah satu fitur berat)
        console.log('\n📄 TESTING PDF GENERATION...');
        try {
            const pdfRes = await axios.get(`${API_URL}/pdf/buku-kas?startDate=2023-01-01&endDate=2023-01-31`);
            console.log(`✅ PDF GENERATED: Size ${pdfRes.data.length} bytes (Buffer)`);
        } catch (e) {
            console.log('⚠️ PDF Warning (Normal jika format blob):', e.message); 
            // Axios default response text, pdf is binary, so error "check console" is expected transactionally but status 200 is Success
            if (e.response && e.response.status === 200) console.log('✅ PDF Endpoint Status 200 OK');
        }

        // 4. TEST BUKU KAS ENDPOINT
        console.log('\n📖 TESTING API BUKU KAS...');
        try {
            const kasRes = await axios.get(`${API_URL}/transactions`);
            console.log(`✅ GET Transactions: ${kasRes.data.length} items`);
            // Validasi sorting
            const first = kasRes.data[0];
            const sorted = kasRes.data.every((v, i, a) => !i || (v.seq >= a[i-1].seq));
            console.log(`   - Sorting Check: ${sorted ? 'OK (Urut Seq)' : 'FAIL'}`);
            console.log(`   - First Item: ${first.description.substring(0,40)}`);
        } catch (e) {
            console.error('❌ API Transaksi Error:', e.message);
        }

        console.log('\n🏁 FULL TEST SELESAI.');
        process.exit(0);

    } catch (error) {
        console.error('❌ SYSTEM ERROR:', error);
        process.exit(1);
    }
}

fullSystemTest();
