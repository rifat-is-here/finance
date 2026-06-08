const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

async function checkMongoData() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ MongoDB Connected\n');

        // List all collections
        const collections = await mongoose.connection.db.listCollections().toArray();
        console.log('📦 Collections in MongoDB:');
        collections.forEach(c => console.log(`   - ${c.name}`));
        console.log('');

        // Check if there's any member-related data
        const db = mongoose.connection.db;
        
        // Try to find members collection
        if (collections.find(c => c.name === 'members')) {
            const members = await db.collection('members').find().toArray();
            console.log('👥 Members Collection:');
            console.log(`   Total: ${members.length} members\n`);
            members.slice(0, 5).forEach(m => {
                console.log(`   - ${m.nama_lengkap || m.name || 'Unknown'} (ID: ${m.nomor_anggota_string || m._id})`);
            });
        } else {
            console.log('⚠️  No "members" collection found in MongoDB');
            console.log('💡 Member data should be in MySQL (table: anggota)\n');
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

checkMongoData();
