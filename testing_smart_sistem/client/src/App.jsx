import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import './App.css';
import MemberData from './MemberData';
import SavingsManager from './SavingsManager';
import MLDashboard from './MLDashboard';
import ShuCalculator from './ShuCalculator';
import AssetsPage from './AssetsPage';
import OperationalExpensePage from './OperationalExpensePage';
import SalesPage from './SalesPage';
import MonthlyKasRecap from './MonthlyKasRecap';
import MonthlyKasRecapTestPage from './MonthlyKasRecapTestPage';
import PurchasePage from './PurchasePage';
import PhuPage from './PhuPage';
import PhuListPage from './PhuListPage';
import ShuListPage from './ShuListPage';
import BukuKasPage from './BukuKasPage';
import HelpCenter from './HelpCenter';
import SmartTip from './SmartTip';
import MasterManagement from './MasterManagement';
import CategorySearchPage from './CategorySearchPage';
import MemberCardPage from './MemberCardPage';
import SmartBagiHasil from './SmartBagiHasil';
import HeaderSettingsPage from './HeaderSettingsPage';
import PiutangPage from './PiutangPage'; // New Page

// API Base URL
const API_URL = 'http://localhost:4000/api';

function App() {
  const [activeTab, setActiveTab] = useState('analysis'); 
  const [transactions, setTransactions] = useState([]);
  const [searchQuery, setSearchQuery] = useState(''); 
  const [showPopup, setShowPopup] = useState(false);
  const [analysisResult, setAnalysisResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [newTrans, setNewTrans] = useState({ date: '', description: '', debit: '', credit: '', balance: '' });
  const [globalStats, setGlobalStats] = useState({ savings: 0, sales: 0, expenses: 0, surplus: 0, healthScore: 0 });
  const [toast, setToast] = useState({ show: false, message: '', type: '' });

  // Fetch data on mount
  useEffect(() => {
    fetchInitialData();
  }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.length >= 2) {
        handleSmartSearch();
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchInitialData = async () => {
    setDataLoading(true);
    try {
      await Promise.all([
        fetchTransactions(),
        fetchGlobalHealth()
      ]);
    } catch (error) {
      showToast('Gagal memuat data', 'error');
    } finally {
      setDataLoading(false);
    }
  };

  const fetchGlobalHealth = async () => {
    try {
      // Use enhanced calculator endpoint
      const ratiosRes = await axios.get(`${API_URL}/calculator/ratios`);
      
      setGlobalStats({
        savings: ratiosRes.data.totalSavings || 0,
        sales: ratiosRes.data.totalIncome || 0,
        expenses: ratiosRes.data.totalExpense || 0,
        surplus: ratiosRes.data.netProfit || 0,
        healthScore: ratiosRes.data.healthScore || 0
      });
    } catch (e) { 
      console.error('Error fetching health:', e);
      // Fallback to old endpoint
      try {
        const res = await axios.get(`${API_URL}/phu/calculate`);
        const savingsRes = await axios.get(`${API_URL}/all-savings-report`);
        const totalSavings = savingsRes.data.reduce((a, b) => a + b.amount, 0);
        
        setGlobalStats({
          savings: totalSavings,
          sales: res.data.income,
          expenses: res.data.expense,
          surplus: totalSavings + res.data.surplus,
          healthScore: 0
        });
      } catch (fallbackError) {
        console.error('Fallback error:', fallbackError);
      }
    }
  };

  const fetchTransactions = async () => {
    try {
      const res = await axios.get(`${API_URL}/transactions`);
      setTransactions(res.data);
    } catch (err) { 
      console.error("Error fetching transactions:", err);
      showToast('Gagal memuat transaksi', 'error');
    }
  };

  const handleSmartSearch = async () => {
    if (!searchQuery.trim()) return;
    
    try {
      const res = await axios.get(`${API_URL}/search/transactions`, {
        params: { q: searchQuery, limit: 50 }
      });
      setTransactions(res.data);
    } catch (error) {
      console.error('Search error:', error);
      // Fallback to client-side filtering
    }
  };

  const handleAnalyze = async () => {
    setLoading(true); 
    setShowPopup(true); 
    setAnalysisResult('');
    
    try {
      const dataToAnalyze = filteredTransactions.length > 0 ? filteredTransactions : transactions;
      
      // Use enhanced AI endpoint
      const res = await axios.post(`${API_URL}/ai/analyze`, {
        data: dataToAnalyze.slice(0, 50),
        context: 'Analisis mendalam kesehatan keuangan koperasi. Berikan insight strategis, deteksi anomali, dan rekomendasi actionable.'
      });
      
      setAnalysisResult(res.data.analysis);
      showToast('Analisis berhasil!', 'success');
    } catch (err) { 
      console.error('Analysis error:', err);
      setAnalysisResult('<p class="error">❌ Gagal menganalisis. Silakan coba lagi.</p>');
      showToast('Gagal menganalisis data', 'error');
    } finally { 
      setLoading(false); 
    }
  };

  const filteredTransactions = transactions.filter(t => 
    t.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.date?.includes(searchQuery)
  );

  const handleAddObj = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!newTrans.date || !newTrans.description) {
      showToast('Tanggal dan deskripsi harus diisi', 'warning');
      return;
    }
    
    try {
      await axios.post(`${API_URL}/transactions`, newTrans);
      await fetchTransactions();
      await fetchGlobalHealth();
      setNewTrans({ date: '', description: '', debit: '', credit: '', balance: '' });
      showToast('Transaksi berhasil ditambahkan!', 'success');
    } catch (err) { 
      console.error('Add transaction error:', err);
      showToast('Gagal menambahkan transaksi', 'error');
    }
  };

  const handleInputChange = (e) => setNewTrans({ ...newTrans, [e.target.name]: e.target.value });

  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: '' }), 3000);
  };

  const getHealthColor = (score) => {
    if (score >= 80) return '#10B981';
    if (score >= 60) return '#F59E0B';
    return '#EF4444';
  };

  return (
    <div className="app-container">
      {/* Toast Notification */}
      {toast.show && (
        <div className={`toast toast-${toast.type}`} style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 10000,
          padding: '1rem 1.5rem',
          borderRadius: 'var(--radius-lg)',
          background: toast.type === 'success' ? 'var(--secondary)' : 
                     toast.type === 'error' ? 'var(--danger)' : 
                     toast.type === 'warning' ? 'var(--warning)' : 'var(--info)',
          color: 'white',
          boxShadow: 'var(--shadow-xl)',
          animation: 'slideIn 0.3s ease-out'
        }}>
          {toast.message}
        </div>
      )}

      <div className="main-wrapper">
        <nav className="glass-nav">
          <div className="logo">
            <span style={{fontSize: '1.5rem'}}>💎</span> KPT Smart System
          </div>
          <div className="nav-links">
            <button className={activeTab === 'analysis' ? 'active' : ''} onClick={() => setActiveTab('analysis')}>📊 Dashboard</button>
            <button className={activeTab === 'bukukas' ? 'active' : ''} onClick={() => setActiveTab('bukukas')}>📖 Buku Kas</button>
            <button className={activeTab === 'catsearch' ? 'active' : ''} onClick={() => setActiveTab('catsearch')}>🔍 Cari Atribut</button>
            <button className={activeTab === 'monthly' ? 'active' : ''} onClick={() => setActiveTab('monthly')}>📅 Rekap Bulanan</button>
            <button className={activeTab === 'members' ? 'active' : ''} onClick={() => setActiveTab('members')}>👥 Members</button>
            <button className={activeTab === 'membercard' ? 'active' : ''} onClick={() => setActiveTab('membercard')}>🎴 Cetak Kartu</button>
            <button className={activeTab === 'swss' ? 'active' : ''} onClick={() => setActiveTab('swss')}>💰 Simpanan</button>
            <button className={activeTab === 'assets' ? 'active' : ''} onClick={() => setActiveTab('assets')}>🏠 Agunan</button>
            <button className={activeTab === 'sales' ? 'active' : ''} onClick={() => setActiveTab('sales')}>📈 Penjualan</button>
            <button className={activeTab === 'purchase' ? 'active' : ''} onClick={() => setActiveTab('purchase')}>🛒 Belanja</button>
            <button className={activeTab === 'expense' ? 'active' : ''} onClick={() => setActiveTab('expense')}>🏢 Biaya</button>
            <button className={activeTab === 'ops' ? 'active' : ''} onClick={() => setActiveTab('ops')}>📊 PHU</button>
            <button className={activeTab === 'phu_list' ? 'active' : ''} onClick={() => setActiveTab('phu_list')}>📜 Rincian PHU</button>
            <button className={activeTab === 'shu_list' ? 'active' : ''} onClick={() => setActiveTab('shu_list')}>💸 List SHU</button>
            <button className={activeTab === 'smartshu' ? 'active' : ''} onClick={() => setActiveTab('smartshu')}>💡 Smart Bagi Hasil</button>
            <button className={activeTab === 'ml' ? 'active' : ''} onClick={() => setActiveTab('ml')}>🧠 ML</button>
            <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => setActiveTab('settings')}>⚙️ Pengaturan Kop</button>
            <button className={activeTab === 'master' ? 'active' : ''} onClick={() => setActiveTab('master')}>🛠️ Master</button>
            <button className={activeTab === 'piutang' ? 'active' : ''} onClick={() => setActiveTab('piutang')}>💸 Piutang</button>
          </div>
        </nav>

        {activeTab === 'analysis' && (
          <div className="glass-panel animate-fadeIn" style={{padding: '0'}}>
            <div className="premium-hero-banner">
              <div className="hero-content">
                <h1>🚀 Smart Financial Dashboard</h1>
                <p>Advanced Analytics & Strategic Insights for KPT Maju Sejahtera</p>
              </div>
              <div className="hero-health">
                <div className="health-gauge">
                  <svg viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="45" className="bg" />
                    <circle cx="50" cy="50" r="45" className="meter" style={{
                      strokeDasharray: `${(globalStats.healthScore * 2.8)}, 280`,
                      stroke: getHealthColor(globalStats.healthScore)
                    }} />
                  </svg>
                  <div className="health-value">
                    <span className="num">{globalStats.healthScore}</span>
                    <span className="pct">Score</span>
                  </div>
                </div>
              </div>
            </div>

            <div style={{padding: '2rem'}}>
                <SmartTip 
                    pageId="dashboard_main"
                    title="Financial Command Center"
                    message="AI is actively monitoring 50+ real-time metrics. Click 'Jalankan AI Financial Analysis' for strategic deep-dives."
                />

                {dataLoading ? (
                <div style={{textAlign: 'center', padding: '3rem'}}>
                    <div className="spinner"></div>
                    <p style={{marginTop: '1rem', color: 'var(--text-secondary)'}}>Synchronizing with master ledger...</p>
                </div>
                ) : (
                <>
                    <div className="premium-stats-grid">
                        <div className="premium-stat-card glass-card blue">
                            <i className="stat-icon">🏦</i>
                            <div className="stat-data">
                                <span className="label">Total Simpanan</span>
                                <span className="value">Rp {globalStats.savings.toLocaleString('id-ID')}</span>
                            </div>
                        </div>
                        <div className="premium-stat-card glass-card gold">
                            <i className="stat-icon">📈</i>
                            <div className="stat-data">
                                <span className="label">Total Pendapatan</span>
                                <span className="value">Rp {globalStats.sales.toLocaleString('id-ID')}</span>
                            </div>
                        </div>
                        <div className="premium-stat-card glass-card risk">
                            <i className="stat-icon">📉</i>
                            <div className="stat-data">
                                <span className="label">Total Pengeluaran</span>
                                <span className="value">Rp {globalStats.expenses.toLocaleString('id-ID')}</span>
                            </div>
                        </div>
                        <div className="premium-stat-card glass-card success">
                            <i className="stat-icon">💎</i>
                            <div className="stat-data">
                                <span className="label">Net Economic Surplus</span>
                                <span className="value">Rp {globalStats.surplus.toLocaleString('id-ID')}</span>
                            </div>
                        </div>
                    </div>

                    <div className="actions-bar" style={{justifyContent: 'center', marginTop: '2rem', gap: '1rem'}}>
                      <button className="analyze-btn" onClick={handleAnalyze} disabled={loading} style={{padding: '1.5rem 2rem', fontSize: '1.2rem'}}>
                        <span className="icon">🤖</span> 
                        {loading ? 'Menganalisis Pola Keuangan...' : 'Jalankan AI Analysis'}
                      </button>
                       <button className="secondary-btn" onClick={fetchInitialData} disabled={dataLoading} style={{padding: '1.5rem 2rem', fontSize: '1.2rem'}}>
                        <span className="icon">🔄</span> 
                        {dataLoading ? 'Refetching...' : 'Refresh Data'}
                      </button>
                    </div>

                    <div className="dataset-section" style={{marginTop: '3rem'}}>
                        <h3>🧠 Machine Learning Insights</h3>
                        <div className="insight-cards-row">
                            <div className="mini-insight-card">
                                <h4>Market Segments</h4>
                                <p>Sistem telah mengidentifikasi klaster anggota berdasarkan perilaku transaksi.</p>
                            </div>
                            <div className="mini-insight-card">
                                <h4>Risk Mitigation</h4>
                                <p>Deteksi otomatis anggota berisiko churn tinggi (Low Activity-Only Savings).</p>
                            </div>
                        </div>
                    </div>
                </>
                )}
            </div>
          </div>
        )}

        {activeTab === 'bukukas' && <BukuKasPage />}
        {activeTab === 'catsearch' && <CategorySearchPage />}
        {activeTab === 'monthly' && <MonthlyKasRecap />}
        {activeTab === 'test_recap' && <MonthlyKasRecapTestPage />}
        {activeTab === 'members' && <MemberData onSelectMemberCard={(id) => { 
            localStorage.setItem('print_member_id', id);
            setActiveTab('membercard');
        }} />}
        {activeTab === 'membercard' && <MemberCardPage defaultMemberId={localStorage.getItem('print_member_id')} />}
        {activeTab === 'swss' && <SavingsManager />}
        {activeTab === 'smartshu' && <SmartBagiHasil />}
        {activeTab === 'ml' && <MLDashboard />}
        {activeTab === 'shu' && <ShuCalculator />}
        {activeTab === 'assets' && <AssetsPage onNavigate={setActiveTab} />}
        {activeTab === 'ops' && <PhuPage />}
        {activeTab === 'phu_list' && <PhuListPage />}
        {activeTab === 'shu_list' && <ShuListPage />}
        {activeTab === 'sales' && <SalesPage />}
        {activeTab === 'purchase' && <PurchasePage />}
        {activeTab === 'expense' && <OperationalExpensePage />}
        {activeTab === 'master' && <MasterManagement />}
        {activeTab === 'piutang' && <PiutangPage />}
        {activeTab === 'settings' && <HeaderSettingsPage />}
      </div>

      {showPopup && (
        <div className="popup-overlay" onClick={() => setShowPopup(false)}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div className="popup-header">
              <h2>🤖 AI Financial Analysis</h2>
              <button className="close-btn" onClick={() => setShowPopup(false)}>×</button>
            </div>
            <div className="popup-body">
              {loading ? (
                <div className="loading-spinner">
                  🔮 Menganalisis pola keuangan dengan AI...
                </div>
              ) : (
                <div className="markdown-content" dangerouslySetInnerHTML={{__html: analysisResult}} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Help Center FAB */}
      <HelpCenter />
    </div>
  );
}

export default App;
