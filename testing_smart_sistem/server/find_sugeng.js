const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

async function findSugeng() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ MongoDB Connected\n');

        const db = mongoose.connection.db;
        
        // Get all collections
        const collections = await db.listCollections().toArray();
        console.log('📦 All Collections in MongoDB:');
        collections.forEach(c => console.log(`   - ${c.name}`));
        console.log('');

        // Search in each collection for 'Sugeng'
        console.log('🔍 Searching for "Sugeng" in all collections...\n');
        
        for (const collectionInfo of collections) {
            const collectionName = collectionInfo.name;
            const collection = db.collection(collectionName);
            
            // Get total count
            const count = await collection.countDocuments();
            console.log(`📂 ${collectionName} (${count} documents)`);
            
            // Search for Sugeng
            const sugengDocs = await collection.find({
                $or: [
                    { nama_lengkap: /Sugeng/i },
                    { name: /Sugeng/i },
                    { memberName: /Sugeng/i }
                ]
            }).toArray();
            
            if (sugengDocs.length > 0) {
                console.log(`   ✅ FOUND ${sugengDocs.length} document(s) with "Sugeng":`);
                sugengDocs.forEach(doc => {
                    console.log(`      ID: ${doc._id}`);
                    console.log(`      Data:`, JSON.stringify(doc, null, 2));
                });
            }
            
            // Show sample data from each collection
            const samples = await collection.find().limit(3).toArray();
            if (samples.length > 0) {
                console.log(`   Sample data (first 3):`);
                samples.forEach((s, idx) => {
                    const keys = Object.keys(s).filter(k => k !== '_id' && k !== '__v');
                    const preview = keys.slice(0, 5).map(k => `${k}: ${s[k]}`).join(', ');
                    console.log(`      ${idx + 1}. ${preview}`);
                });
            }
            console.log('');
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

findSugeng();
