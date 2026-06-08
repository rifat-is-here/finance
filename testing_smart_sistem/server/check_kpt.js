const mongoose = require('mongoose');

async function checkKPT() {
    try {
        await mongoose.connect('mongodb://127.0.0.1:27017/KPT');
        console.log('✅ Connected to MongoDB: KPT\n');

        const db = mongoose.connection.db;
        const collections = await db.listCollections().toArray();
        
        for (const col of collections) {
            const collection = db.collection(col.name);
            const docs = await collection.find({
                $or: [
                    { nama_lengkap: /Sugeng/i },
                    { name: /Sugeng/i },
                    { memberName: /Sugeng/i },
                    { nama: /Sugeng/i },
                    { buyer_name: /Sugeng/i }
                ]
            }).toArray();
            
            if (docs.length > 0) {
                console.log(`✅ FOUND in ${col.name}:`);
                console.log(JSON.stringify(docs, null, 2));
            }
        }
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
checkKPT();
