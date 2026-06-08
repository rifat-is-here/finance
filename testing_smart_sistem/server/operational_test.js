const mongoose = require('mongoose');
const { Transaction } = require('./models');
const { OpenAI } = require('openai');
require('dotenv').config();

// Fungsi bantuan untuk delay
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function operationalTest() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('🏭 SIMULASI OPERASIONAL HARIAN KPT\n');

        // 1. CREATE: Tambah Transaksi Baru (Misal: 10 Feb 2023)
        const initialCount = await Transaction.countDocuments();
        console.log(`1️⃣  [CREATE] Menambah transaksi baru... (Total awal: ${initialCount})`);
        
        const newTx = new Transaction({
            seq: initialCount + 1,
            date: '2023-02-10',
            description: 'TESTING BELI PAKAN SAPI (SIMULASI)',
            debit: 0,
            credit: 1500000, // Keluar 1.5jt
            balance: 0, // Nanti dihitung ulang
            categories: ['Belanja']
        });
        await newTx.save();
        console.log('   ✅ Transaksi berhasil disimpan.');

        // 2. UPDATE: Edit Transaksi (Salah harga, jadi 1.6jt)
        console.log('\n2️⃣  [UPDATE] Mengoreksi harga beli pakan...');
        newTx.credit = 1600000;
        await newTx.save();
        console.log('   ✅ Data berhasil di-update.');

        // 3. READ & SORT: Cek Urutan Terakhir
        const lastTx = await Transaction.findOne().sort({ seq: -1 });
        console.log(`\n3️⃣  [READ] Cek data terakhir:`);
        console.log(`   No: ${lastTx.seq}`);
        console.log(`   Ket: ${lastTx.description}`);
        console.log(`   Nominal: Rp ${lastTx.credit.toLocaleString()}`);

        if (lastTx.description.includes('SIMULASI') && lastTx.credit === 1600000) {
            console.log('   ✅ CRUD Berjalan Normal!');
        } else {
            console.log('   ❌ Gagal Update/Read.');
        }

        // 4. DELETE: Hapus Data Test (Agar data bersih kembali)
        console.log('\n4️⃣  [DELETE] Menghapus data simulasi & Merapikan Urutan...');
        await Transaction.findByIdAndDelete(newTx._id);
        
        // Simulasi "Repair Sequence" backend
        const all = await Transaction.find().sort({ seq: 1, date: 1 });
        let seq = 1;
        for (const t of all) {
            if (t.seq !== seq) {
                t.seq = seq;
                await t.save();
            }
            seq++;
        }
        console.log('   ✅ Data dihapus & Nomor Urut (Seq) dirapikan kembali.');

        const finalCount = await Transaction.countDocuments();
        console.log(`   Total Akhir: ${finalCount} (Kembali ke awal)`);

        // 5. AI MAIA TEST
        console.log('\n5️⃣  [AI] Bertanya ke MAIA...');
        if (process.env.MAIA_API_KEY) {
            console.log('   "Maia, sistem KPT sudah siap digunakan?"');
            const maia = new OpenAI({ apiKey: process.env.MAIA_API_KEY, baseURL: process.env.MAIA_BASE_URL });
            try {
                const completion = await maia.chat.completions.create({
                    model: 'maia/gemini-2.5-flash',
                    messages: [{ role: 'user', content: 'Konfirmasi singkat satu kalimat bahwa sistem KPT siap digunakan.' }]
                });
                console.log(`   🤖 MAIA: "${completion.choices[0].message.content}"`);
            } catch (e) { console.log('   ⚠️ MAIA Busy.'); }
        } else {
            console.log('   ⚠️ Skip AI (No Key)');
        }

        console.log('\n🏁 TESTING OPERASIONAL SELESAI.');
        process.exit(0);

    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

operationalTest();
