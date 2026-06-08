import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './MLDashboard.css';

const API_URL = 'http://localhost:4000/api';

function MLDashboard() {
    const [insights, setInsights] = useState([]);
    const [clusters, setClusters] = useState([]);
    const [loading, setLoading] = useState(false);
    const [summary, setSummary] = useState({
        totalMembers: 0,
        highRiskCount: 0,
        platinumCount: 0,
        avgHealth: 0
    });

    const [searchTerm, setSearchTerm] = useState('');
    const [balanceFlow, setBalanceFlow] = useState(null);

    useEffect(() => {
        fetchMLData();
        fetchBalanceFlow();
    }, [searchTerm]); // Refetch when search changes

    const fetchBalanceFlow = async () => {
        try {
            const res = await axios.get(`${API_URL}/ml/balance-flow`);
            setBalanceFlow(res.data);
        } catch (e) { console.error(e); }
    };

    const fetchMLData = async () => {
        setLoading(true);
        try {
            const membersRes = await axios.get(`${API_URL}/members`);
            let members = membersRes.data;

            // CLIENT-SIDE FILTERING BEFORE PROCESSING
            if (searchTerm) {
                members = members.filter(m => 
                    m.nama_lengkap.toLowerCase().includes(searchTerm.toLowerCase()) || 
                    m.nomor_anggota_string.includes(searchTerm)
                );
            }

            try {
                // Only train if we are looking at the full global set, otherwise skip to save time
                if (!searchTerm) {
                    const mlRes = await axios.post(`${API_URL}/ml/train`);
                    if (mlRes.data.clusters) setClusters(mlRes.data.clusters);
                }
            } catch (e) { console.error(e); }

            // Increase limit to 50 or show all found if searching
            const limit = searchTerm ? members.length : 50;
            const insightPromises = members.slice(0, limit).map(async (m) => {
                const [churn, loyalty, rec] = await Promise.all([
                    axios.get(`${API_URL}/calculator/churn/${m.nomor_anggota_string}`),
                    axios.get(`${API_URL}/calculator/loyalty/${m.nomor_anggota_string}`),
                    axios.get(`${API_URL}/calculator/recommendations/${m.nomor_anggota_string}`)
                ]);
                return { id: m.nomor_anggota_string, name: m.nama_lengkap, churn: churn.data, loyalty: loyalty.data, recommendation: rec.data };
            });

            const results = await Promise.all(insightPromises);
            setInsights(results);

            const highRisk = results.filter(r => r.churn.level === 'HIGH').length;
            const platinum = results.filter(r => r.loyalty.tier === 'PLATINUM').length;
            const avgScore = results.reduce((acc, r) => acc + r.loyalty.score, 0) / (results.length || 1);

            if (!searchTerm) {
                 setSummary({
                    totalMembers: membersRes.data.length, // Total real count
                    highRiskCount: highRisk, 
                    platinumCount: platinum,
                    avgHealth: Math.round(avgScore)
                });
            }

        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const handleRetrain = async () => {
        setLoading(true);
        try {
            await axios.post(`${API_URL}/ml/train`);
            await fetchMLData();
            await fetchBalanceFlow();
            alert('🧠 ML Engine Retrained!');
        } catch (e) { alert('Failed'); }
        finally { setLoading(false); }
    };

    return (
        <div className="ml-dashboard-container animate-fadeIn">
            <header className="ml-header">
                <div>
                    <h1>🧠 Standalone ML Intelligence</h1>
                    <p className="subtitle">Powered by Logistic Regression, K-Means & RFM Analysis</p>
                </div>
                <div style={{display: 'flex', gap: '10px'}}>
                    <input 
                        type="text" 
                        placeholder="🔍 Find Member (Name/ID)..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="ml-search-input"
                        style={{padding: '0.8rem', borderRadius: '8px', border: '1px solid #ccc', minWidth: '250px'}}
                    />
                    <button className="retrain-btn" onClick={handleRetrain} disabled={loading}>
                        {loading ? 'Processing...' : '⚡ Train Engine'}
                    </button>
                </div>
            </header>

            {/* BALANCE FLOW SECTION NEW */}
            {/* BALANCE FLOW SECTION NEW */}
            <div className="glass-panel mb-4" style={{border: '1px solid var(--accent)'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <h3>📉 ML Balance Flow & Forecasting</h3>
                    {balanceFlow && balanceFlow.insights ? (
                         <span className={`badge ${balanceFlow.insights.riskStatus === 'STABLE' ? 'success-bg' : 'risk-bg'}`}>
                            Status: {balanceFlow.insights.riskStatus}
                        </span>
                    ) : (
                        <span className="badge">⏳ Loading Data...</span>
                    )}
                </div>
                
                {balanceFlow && balanceFlow.history && balanceFlow.history.balance && (
                    <div className="balance-flow-grid" style={{display: 'grid', gridTemplateColumns: '1fr 300px', gap: '2rem', marginTop: '1rem'}}>
                        <div className="chart-placeholder card" style={{height: '250px', background: 'rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', padding: '1.5rem'}}>
                           <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '1rem'}}>
                               <span>Visualisasi Trend Saldo (3 Bulan Terakhir)</span>
                               <span className="success-text">Target Pertumbuhan: +5%</span>
                           </div>
                           <div style={{flex: 1, display: 'flex', alignItems: 'flex-end', gap: '10px', paddingBottom: '20px'}}>
                                {balanceFlow.history.balance.slice(-6).map((val, i) => (
                                    <div key={i} style={{flex: 1, background: 'var(--primary)', height: `${(val / (Math.max(...balanceFlow.history.balance) || 1)) * 100}%`, borderRadius: '4px 4px 0 0', position: 'relative'}}>
                                        <span style={{position:'absolute', top: '-25px', fontSize:'0.7rem', width:'100%', textAlign:'center'}}>Rp {Math.round(val/1000000)}M</span>
                                    </div>
                                ))}
                                {balanceFlow.forecast && balanceFlow.forecast.map((val, i) => (
                                    <div key={i} style={{flex: 1, background: 'var(--accent)', height: `${(val / (Math.max(...balanceFlow.history.balance) || 1)) * 100}%`, borderRadius: '4px 4px 0 0', opacity: 0.5, border: '1px dashed white'}}>
                                        <span style={{position:'absolute', top: '-25px', fontSize:'0.7rem', width:'100%', textAlign:'center', color: 'var(--accent)'}}>Prediksi</span>
                                    </div>
                                ))}
                           </div>
                        </div>
                        {balanceFlow.insights && (
                            <div className="flow-insights">
                                <div className="mini-card mb-2">
                                    <label>Rata-rata Saldo Masuk</label>
                                    <div className="value success-text">Rp {Math.round(balanceFlow.insights.avgMonthlyIn || 0).toLocaleString('id-ID')}</div>
                                </div>
                                <div className="mini-card mb-2">
                                    <label>Rata-rata Saldo Keluar</label>
                                    <div className="value risk-text">Rp {Math.round(balanceFlow.insights.avgMonthlyOut || 0).toLocaleString('id-ID')}</div>
                                </div>
                                <div className="ai-message" style={{padding: '10px', fontSize: '0.8rem'}}>
                                    🤖 <strong>ML Verdict:</strong> Berdasarkan data arus kas, volatilitas saat ini adalah <strong>{(balanceFlow.insights.volatility || 0).toLocaleString()}</strong>. {balanceFlow.insights.riskStatus === 'STABLE' ? 'Arus kas sangat stabil. Aman untuk ekspansi.' : 'Waspada fluktuasi tajam di bulan-bulan pengeluaran tinggi.'}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className="stats-grid">
                {/* ... existing stats grid */}
                <div className="stat-card risk-glow">
                    <span className="label">⚠️ Churn Prediction (High)</span>
                    <span className="value">{summary.highRiskCount}</span>
                    <p className="desc">Members at high risk of dropping out.</p>
                </div>
                <div className="stat-card success-glow">
                    <span className="label">💎 Platinum Members</span>
                    <span className="value">{summary.platinumCount}</span>
                    <p className="desc">Top tier contributors identified by ML.</p>
                </div>
                <div className="stat-card blue-glow">
                    <span className="label">📊 Average Loyalty Score</span>
                    <span className="value">{summary.avgHealth}%</span>
                    <p className="desc">Overall membership engagement level.</p>
                </div>
            </div>

            <div className="ml-content-layout">
                {/* ... rest of existing UI */}
                <div className="prediction-table-section glass-panel">
                    <h3>🎯 Member Intelligence Predictions</h3>
                    <div className="table-responsive">
                        <table className="ml-table">
                            <thead>
                                <tr>
                                    <th>Anggota</th>
                                    <th>Loyalty Tier</th>
                                    <th>Churn Risk</th>
                                    <th>ML Recommendation</th>
                                </tr>
                            </thead>
                            <tbody>
                                {insights.map(item => (
                                    <tr key={item.id}>
                                        <td>
                                            <strong>{item.name}</strong><br/>
                                            <span className="mini-text">{item.id}</span>
                                        </td>
                                        <td>
                                            <span className={`tier-badge ${item.loyalty?.tier || 'UNKNOWN'}`}>
                                                {item.loyalty?.tier || 'N/A'} ({item.loyalty?.score || 0}%)
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`risk-text ${item.churn?.level || 'UNKNOWN'}`}>
                                                {item.churn?.level || 'N/A'} Risk ({item.churn?.risk || 0}%)
                                            </span>
                                        </td>
                                        <td>
                                            <div className="action-tag">
                                                {item.recommendation?.recommendations?.[0] || 'Observe'}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="ai-report-sidebar">
                    <div className="glass-panel" style={{marginBottom: '1.5rem'}}>
                        <h3>🎯 Market Segmentation (K-Means)</h3>
                        <div className="cluster-list">
                            {clusters.map(c => (
                                <div key={c.id} className="cluster-item">
                                    <div className="cluster-header">
                                        <span className="cluster-name">{c.label}</span>
                                        <span className="cluster-size">{c.size} members</span>
                                    </div>
                                    <div className="cluster-stats">
                                        <div className="stat-bar">
                                            <span>Freq</span>
                                            <div className="bar-bg"><div className="bar-fill" style={{width: `${c.characteristics.avgFrequency}%`}}></div></div>
                                        </div>
                                        <div className="stat-bar">
                                            <span>Value</span>
                                            <div className="bar-bg"><div className="bar-fill blue" style={{width: `${c.characteristics.avgMonetary}%`}}></div></div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default MLDashboard;
