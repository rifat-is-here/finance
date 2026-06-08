const mongoose = require('mongoose');
mongoose.connect('mongodb://localhost:27017/kpt_smart').then(async () => {
    const db = mongoose.connection.db;
    const docs = await db.collection('sales').find({}).limit(5).toArray();
    console.log("Sales data:");
    console.log(JSON.stringify(docs, null, 2));
    process.exit(0);
}).catch(console.error);
