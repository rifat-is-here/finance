const mongoose = require('mongoose');

// Schema Transaksi Kas Harian
const TransactionSchema = new mongoose.Schema({
  seq: Number,
  date: String,
  description: String,
  debit: Number,
  credit: Number,
  balance: Number,
  memberId: String,
  categories: { type: [String], default: [] }
});

const SavingsSchema = new mongoose.Schema({
  seq: Number,
  memberId: String,
  memberName: String,
  date: String,
  type: String,
  amount: Number,
  total_savings: Number
});

const Transaction = mongoose.model('Transaction', TransactionSchema);
const Savings = mongoose.model('Savings', SavingsSchema);

const AgunanSchema = new mongoose.Schema({
  seq: Number,
  memberId: String,
  memberName: String,
  item_name: String, 
  item_type: String, 
  assetType: String,
  assetValue: Number,
  estimated_value: Number,
  status: { type: String, default: 'Stored' },
  received_date: String,
  date: String, 
  application_date: String,
  description: String,
  note: String,
  market_value: Number,
  voluntary_savings_value: Number,
  // Advanced Financial Tracking
  admin_fee: { type: Number, default: 0 },
  interest_rate: { type: Number, default: 0 }, // In percent
  installment_count: { type: Number, default: 0 },
  total_paid: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const ExpenseSchema = new mongoose.Schema({
  seq: Number,
  date: String,
  category: String,
  item_name: String,
  quantity: Number,
  price: Number,
  discount: { type: Number, default: 0 },
  amount: Number,
  categories: { type: [String], default: [] },
  description: String,
  row_color: String,
  ref: String
});

const Agunan = mongoose.model('Agunan', AgunanSchema);
const Expense = mongoose.model('Expense', ExpenseSchema);

const SalesSchema = new mongoose.Schema({
  seq: Number,
  date: String,
  item_name: String,
  quantity: Number,
  price: Number,
  discount: { type: Number, default: 0 },
  total: Number,
  buyer_name: String,
  categories: { type: [String], default: [] }
});

const Sales = mongoose.model('Sales', SalesSchema);

// New Collection for Sales Attributes
const SalesCategorySchema = new mongoose.Schema({
  name: String
});
const SalesCategory = mongoose.model('SalesCategory', SalesCategorySchema);

const PurchaseCategorySchema = new mongoose.Schema({
  name: String
});
const PurchaseCategory = mongoose.model('PurchaseCategory', PurchaseCategorySchema);

const OpExpenseCategorySchema = new mongoose.Schema({
  name: String,
  color: { type: String, default: '#3498db' }
});
const OpExpenseCategory = mongoose.model('OpExpenseCategory', OpExpenseCategorySchema);

const ChatHistorySchema = new mongoose.Schema({
  timestamp: { type: Date, default: Date.now },
  role: String,
  content: String,
  userId: String,
  context: mongoose.Schema.Types.Mixed
});

const ChatHistory = mongoose.model('ChatHistory', ChatHistorySchema);

const SystemSettingsSchema = new mongoose.Schema({
  logo_koperasi: String, // Base64
  logo_kpt: String,      // Base64
  header_lines: { type: [String], default: [
    'KOPERASI PRODUKSI TERNAK',
    'MAJU SEJAHTERA',
    'BADAN HUKUM NO. : AHU-0002975.AH.01.39.TAHUN 2023',
    'Sekretariat: Jl. Peternakan No. 11 Desa Wawasan',
    'Kecamatan Tanjungsari Kabupaten Lampung Selatan',
    'Hp: 0823 7539 7774 Website : kpt-maju-sejahtera.co.id'
  ]},
  footer_text: { type: String, default: 'KPT Maju Sejahtera - Integrated Smart System' },
  // Editable SHU Logic Parameters
  shu_config: {
    jasa_modal_percent: { type: Number, default: 20 },
    jasa_usaha_percent: { type: Number, default: 20 },
    dana_cadangan_percent: { type: Number, default: 25 },
    jasa_pengurus_percent: { type: Number, default: 15 },
    jasa_karyawan_percent: { type: Number, default: 5 },
    dana_sosial_percent: { type: Number, default: 10 },
    dana_pendidikan_percent: { type: Number, default: 5 },
    dana_pembangunan_percent: { type: Number, default: 5 }
  },
  active_year: { type: String, default: '2023' }
});

const SystemSettings = mongoose.model('SystemSettings', SystemSettingsSchema);

module.exports = { Transaction, Savings, Agunan, Expense, Sales, ChatHistory, SalesCategory, PurchaseCategory, OpExpenseCategory, SystemSettings };
