const mongoose = require('mongoose');

async function checkSmartSystem() {
    try {
        // Connect to smart_system database
        await mongoose.connect('mongodb://localhost:27017/smart_system');
        console.log('✅ Connected to MongoDB: smart_system\n');

        const db = mongoose.connection.db;
        
        // Get all collections
        const collections = await db.listCollections().toArray();
        console.log('📦 Collections in smart_system database:');
        collections.forEach(c => console.log(`   - ${c.name}`));
        console.log('');

        // Search for Sugeng in all collections
        console.log('🔍 Searching for "Sugeng"...\n');
        
        for (const collectionInfo of collections) {
            const collectionName = collectionInfo.name;
            const collection = db.collection(collectionName);
            
            const count = await collection.countDocuments();
            console.log(`📂 ${collectionName} (${count} documents)`);
            
            // Search for Sugeng
            const sugengDocs = await collection.find({
                $or: [
                    { nama_lengkap: /Sugeng/i },
                    { name: /Sugeng/i },
                    { memberName: /Sugeng/i },
                    { nama: /Sugeng/i }
                ]
            }).toArray();
            
            if (sugengDocs.length > 0) {
                console.log(`   ✅ FOUND ${sugengDocs.length} document(s) with "Sugeng"!`);
                sugengDocs.forEach(doc => {
                    console.log(`      ${JSON.stringify(doc, null, 2)}`);
                });
            }
            
            // Show all data if collection has less than 10 docs
            if (count > 0 && count <= 10) {
                const all = await collection.find().toArray();
                console.log(`   All data:`);
                all.forEach((doc, idx) => {
                    console.log(`      ${idx + 1}. ${JSON.stringify(doc)}`);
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

checkSmartSystem();
