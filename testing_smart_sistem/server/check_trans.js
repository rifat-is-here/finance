const mongoose = require('mongoose');
mongoose.connect('mongodb://localhost:27017/kpt_smart').then(async () => {
    const db = mongoose.connection.db;
    const docs = await db.collection('transactions').find({
        description: { $regex: 'Suhadi', $options: 'i' }
    }).limit(10).toArray();
    console.log("Transactions with member Name in description:");
    console.log(JSON.stringify(docs, null, 2));
    process.exit(0);
}).catch(console.error);
