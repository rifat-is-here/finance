const mongoose = require('mongoose');
const mysql = require('mysql2/promise');
const { Transaction, Agunan, Savings } = require('./models');
require('dotenv').config();

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kpt_cooperative'
};

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/kpt_smart';

async function checkData() {
    let mongoConn, mysqlConn;
    try {
        console.log('🔍 DIAGNOSTIC START');
        
        // 1. MySQL Connection
        mysqlConn = await mysql.createConnection(DB_CONFIG);
        const [members] = await mysqlConn.execute('SELECT COUNT(*) as count FROM anggota');
        console.log(`MySQL Members: ${members[0].count}`);

        const [mlData] = await mysqlConn.execute('SELECT COUNT(*) as count FROM transaksi_harian');
        console.log(`MySQL ML Data (transaksi_harian): ${mlData[0].count}`);

        // 2. Mongo Connection
        mongoConn = await mongoose.connect(MONGO_URI);
        
        const txnCount = await Transaction.countDocuments();
        console.log(`Mongo Transactions: ${txnCount}`);
        if(txnCount > 0) {
            const first = await Transaction.findOne();
            console.log('Sample Transaction Date:', first.date);
        }

        const agunanCount = await Agunan.countDocuments();
        console.log(`Mongo Agunan: ${agunanCount}`);
        
        const savingsCount = await Savings.countDocuments();
        console.log(`Mongo Savings: ${savingsCount}`);

    } catch (e) {
        console.error('❌ ERROR:', e);
    } finally {
        if(mongoConn) mongoose.disconnect();
        if(mysqlConn) mysqlConn.end();
    }
}

checkData();
