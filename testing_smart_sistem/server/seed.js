const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const TransactionSchema = new mongoose.Schema({
  date: String,
  description: String,
  debit: Number,
  credit: Number,
  balance: Number
});

const Transaction = mongoose.model('Transaction', TransactionSchema);

const seedData = [
  { date: '2023-10-01', description: 'Saldo Awal', debit: 10000000, credit: 0, balance: 10000000 },
  { date: '2023-10-02', description: 'Pembelian ATK', debit: 0, credit: 500000, balance: 9500000 },
  { date: '2023-10-03', description: 'Simpanan Wajib Anggota', debit: 2000000, credit: 0, balance: 11500000 },
  { date: '2023-10-04', description: 'Biaya Listrik', debit: 0, credit: 300000, balance: 11200000 },
  { date: '2023-10-05', description: 'Konsumsi Rapat', debit: 0, credit: 150000, balance: 11050000 },
  { date: '2023-10-06', description: 'Salah Input Test', debit: 5000, credit: 0, balance: 11000000 } // Slight math error for validaton testing
];

mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('Connected to DB for Seeding...');
    await Transaction.deleteMany({});
    await Transaction.insertMany(seedData);
    console.log('Database KPT collection Transactions seeded successfully.');
    process.exit();
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
