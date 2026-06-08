import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './MemberDetail.css';

const API_URL = 'http://localhost:4000/api';

function MemberDetail({ memberId, onClose }) {
    const [member, setMember] = useState(null);
    const [savings, setSavings] = useState([]);
    const [agunan, setAgunan] = useState([]);
    const [sales, setSales] = useState([]);
    const [mlData, setMLData] = useState({
        churn: { risk: 0, level: 'LOW', factors: [] },
        loyalty: { score: 0, tier: 'BRONZE', breakdown: {} },
        recommendations: { recommendations: [] }
    });
    const [viewMode, setViewMode] = useState('detail-transaksi'); 
    const [loading, setLoading] = useState(true);

    // Input State
    const [newSaving, setNewSaving] = useState({ date: '', type: 'sukarela', amount: '' });

    useEffect(() => {
        if (memberId) {
            fetchFullData();
        }
    }, [memberId]);

    const fetchFullData = async () => {
        setLoading(true);
        try {
            const [memberRes, savingsRes, churnRes, loyaltyRes, recRes, agunanRes, salesRes] = await Promise.all([
                axios.get(`${API_URL}/members/${memberId}`),
                axios.get(`${API_URL}/savings?memberId=${memberId}`),
                axios.get(`${API_URL}/calculator/churn/${memberId}`),
                axios.get(`${API_URL}/calculator/loyalty/${memberId}`),
                axios.get(`${API_URL}/calculator/recommendations/${memberId}`),
                axios.get(`${API_URL}/agunan`),
                axios.get(`${API_URL}/sales`)
            ]);
            
            setMember(memberRes.data);
            setSavings(savingsRes.data);
            setMLData({
                churn: churnRes.data,
                loyalty: loyaltyRes.data,
                recommendations: recRes.data
            });
            const filteredAgunan = (agunanRes.data || []).filter(a => a.memberId === memberId);
            setAgunan(filteredAgunan);
            const filteredSales = (salesRes.data || []).filter(s => s.buyer_name && s.buyer_name.includes(`(${memberId})`));
            setSales(filteredSales);
        } catch (e) { 
            console.error("Error fetching member detail:", e); 
        } finally {
            setLoading(false);
        }
    };

    const handleAddSaving = async (e) => {
        e.preventDefault();
        try {
            const payload = { 
                ...newSaving, 
                memberId, 
                memberName: member?.nama_lengkap,
                amount: newSaving.type === 'penarikan' ? -Math.abs(parseFloat(newSaving.amount)) : Math.abs(parseFloat(newSaving.amount))
            };
            await axios.post(`${API_URL}/savings`, payload);
            fetchFullData(); // Refresh everything
            setNewSaving({ date: '', type: 'sukarela', amount: '' });
        } catch (e) { 
            alert('Gagal Input'); 
        }
    };

    const formatRupiah = (num) =>  num ? 'Rp ' + num.toLocaleString('id-ID') : 'Rp 0';

    if (loading) return (
        <div className="member-detail-container">
            <div className="loading-spinner">Memuat data anggota cerdas...</div>
        </div>
    );

    if (!member) return (
        <div className="member-detail-container animate-fadeIn">
            <div className="card" style={{padding: '2rem', textAlign: 'center', maxWidth: '400px', margin: '10vh auto'}}>
                <h3>⚠️ Data Tidak Ditemukan</h3>
                <p>Sistem tidak dapat mengambil data detail untuk ID Anggota: <b>{memberId}</b></p>
                <div style={{marginTop: '1rem', padding: '1rem', background: '#333', borderRadius: '8px', fontSize: '0.8rem', textAlign: 'left'}}>
                    Kemungkinan penyebab:
                    <ul style={{marginTop: '0.5rem', marginLeft: '1.2rem'}}>
                        <li>Data anggota telah dihapus.</li>
                        <li>Format ID Anggota tidak cocok antara Simpanan dan Database Anggota.</li>
                        <li>Koneksi server terputus.</li>
                    </ul>
                </div>
                <button className="close-btn-big" onClick={onClose} style={{position: 'static', marginTop: '1.5rem', width: '100%'}}>Tutup</button>
            </div>
        </div>
    );

    return (
        <div className="member-detail-container animate-slideDown">
            <div className="detail-header">
                <div className="header-info">
                    <div className="avatar-circle">{member.nama_lengkap.charAt(0)}</div>
                    <div>
                        <h2>{member.nama_lengkap}</h2>
                        <span className="badge-id" style={{marginBottom: '0.5rem', display: 'inline-block'}}>{member.nomor_anggota_string}</span>
                        <p className="detail-meta">
                            <strong>{member.nama_jabatan}</strong> • Kel. {member.nama_kelompok} • Wil. {member.nama_wilayah}
                        </p>
                        <p className="detail-meta" style={{marginTop: '0.4rem', opacity: 0.9, fontSize: '0.85rem'}}>
                            📍 {member.nama_tempat} — {member.alamat || 'Alamat tidak tersedia'}
                        </p>
                    </div>
                </div>
                <div className="header-actions">
                    <div className={`loyalty-badge ${mlData.loyalty.tier}`}>
                        <span className="tier-name">{mlData.loyalty.tier}</span>
                        <span className="tier-score">{mlData.loyalty.score}% Strength</span>
                    </div>
                    <button className="close-btn-big" onClick={onClose}>&times;</button>
                </div>
            </div>

            <div style={{background: 'linear-gradient(135deg, rgba(52, 152, 219, 0.2), rgba(46, 204, 113, 0.2))', border: '1px solid rgba(52, 152, 219, 0.3)', borderRadius: '12px', padding: '1.5rem', margin: '1.5rem 0', textAlign: 'center', boxShadow: '0 4px 15px rgba(0,0,0,0.3)'}}>
                <span style={{fontSize: '1rem', color: '#94a3b8', display: 'block', marginBottom: '5px', textTransform: 'uppercase', letterSpacing: '1px'}}>Total Saldo Keseluruhan</span>
                <span style={{fontSize: '2.5rem', fontWeight: 'bold', color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.5)'}}>
                    {formatRupiah(savings.reduce((acc, s) => acc + s.amount, 0))}
                </span>
            </div>

            <div className="quick-summary-grid">
                <div className="summary-card" style={{borderLeft: '4px solid #3498db'}}>
                    <span className="label">Total Simpanan</span>
                    <span className="value">{formatRupiah(savings.reduce((acc, s) => acc + s.amount, 0))}</span>
                </div>
                <div className="summary-card" style={{background: 'rgba(46, 204, 113, 0.1)', borderLeft: '4px solid #2ecc71'}}>
                    <span className="label">Saldo Pokok</span>
                    <span className="value" style={{color: '#2ecc71'}}>{formatRupiah(savings.filter(s => s.type?.toLowerCase() === 'pokok').reduce((acc, s) => acc + s.amount, 0))}</span>
                </div>
                <div className="summary-card" style={{background: 'rgba(241, 196, 15, 0.1)', borderLeft: '4px solid #f1c40f'}}>
                    <span className="label">Saldo Wajib</span>
                    <span className="value" style={{color: '#f1c40f'}}>{formatRupiah(savings.filter(s => s.type?.toLowerCase() === 'wajib').reduce((acc, s) => acc + s.amount, 0))}</span>
                </div>
                <div className="summary-card" style={{background: 'rgba(155, 89, 182, 0.1)', borderLeft: '4px solid #9b59b6'}}>
                    <span className="label">Saldo Sukarela</span>
                    <span className="value" style={{color: '#9b59b6'}}>{formatRupiah(savings.filter(s => s.type?.toLowerCase() === 'sukarela' || s.type?.toLowerCase() === 'penarikan').reduce((acc, s) => acc + s.amount, 0))}</span>
                </div>
            </div>

            <div className="detail-tabs">
                <button 
                    className={viewMode === 'detail-transaksi' ? 'active' : ''} 
                    onClick={() => setViewMode('detail-transaksi')}
                >
                    📜 Riwayat Keuangan
                </button>
                <button 
                    className={viewMode === 'ml-insights' ? 'active' : ''} 
                    onClick={() => setViewMode('ml-insights')}
                >
                    🧠 ML Intelligence
                </button>
            </div>

            {viewMode === 'detail-transaksi' && (
                <div className="tab-content">
                    <div className="input-section">
                        <h4>Tambah Transaksi Simpanan / Penarikan</h4>
                        <form className="saving-input-row" onSubmit={handleAddSaving}>
                            <input type="date" required value={newSaving.date} onChange={e => setNewSaving({...newSaving, date: e.target.value})} />
                            <select value={newSaving.type} onChange={e => setNewSaving({...newSaving, type: e.target.value})}>
                                <option value="wajib">Simpanan Wajib</option>
                                <option value="sukarela">Simpanan Sukarela</option>
                                <option value="pokok">Simpanan Pokok</option>
                                <option value="penarikan">Tarik Tunai (Penarikan)</option>
                            </select>
                            <input type="number" placeholder="Jumlah (Rp)" required value={newSaving.amount} onChange={e => setNewSaving({...newSaving, amount: e.target.value})} />
                            <button type="submit" className="save-btn" style={{background: newSaving.type === 'penarikan' ? '#e74c3c' : '#2ecc71'}}>
                                {newSaving.type === 'penarikan' ? 'Tarik' : 'Simpan'}
                            </button>
                        </form>
                    </div>

                    <div className="table-responsive">
                        <table className="simple-table">
                            <thead>
                                <tr>
                                    <th>Tanggal</th>
                                    <th>Kategori</th>
                                    <th>Keterangan</th>
                                    <th>Nominal</th>
                                    <th>Masuk/Keluar</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[
                                    ...savings.map(s => ({ _id: s._id, date: s.date, category: 'Simpanan', desc: `Simpanan ${s.type}`, isCredit: s.amount >= 0, amount: Math.abs(s.amount) })),
                                    ...agunan.map(a => ({ _id: a._id, date: a.date || a.createdAt, category: 'Agunan', desc: `Pengajuan ${a.item_name || 'Agunan'}`, isCredit: false, amount: a.estimated_value || a.amount || 0 })),
                                    ...sales.map(s => ({ _id: s._id, date: s.date, category: 'Penjualan', desc: `Pembelian Koperasi: ${s.item_name || 'Barang'}`, isCredit: false, amount: s.total || s.price || 0 }))
                                ].sort((a, b) => new Date(b.date) - new Date(a.date)).map((t, idx) => (
                                    <tr key={t._id || idx}>
                                        <td>{new Date(t.date).toLocaleDateString('id-ID')}</td>
                                        <td><span className={`badge-type ${t.category.toLowerCase()}`}>{t.category}</span></td>
                                        <td>{t.desc}</td>
                                        <td className="amount">{formatRupiah(t.amount)}</td>
                                        <td>
                                            <span style={{color: t.isCredit ? '#2ecc71' : '#e74c3c', fontWeight: 'bold'}}>
                                                {t.isCredit ? '+ Masuk' : '- Keluar'}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {(savings.length + agunan.length + sales.length) === 0 && <tr><td colSpan="5" align="center">Belum ada riwayat transaksi</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {viewMode === 'ml-insights' && (
                <div className="tab-content ml-insights-section">
                    <div className="insight-grid">
                        <div className="insight-panel card">
                            <h3>📊 Loyalty Breakdown</h3>
                            <div className="loyalty-metrics">
                                <div className="metric">
                                    <span>Tenure Score</span>
                                    <div className="bar-bg"><div className="bar-fill" style={{width: `${mlData.loyalty.breakdown.tenure}%`}}></div></div>
                                </div>
                                <div className="metric">
                                    <span>Frequency Score</span>
                                    <div className="bar-bg"><div className="bar-fill" style={{width: `${mlData.loyalty.breakdown.frequency}%`}}></div></div>
                                </div>
                                <div className="metric">
                                    <span>Monetary Score</span>
                                    <div className="bar-bg"><div className="bar-fill blue" style={{width: `${mlData.loyalty.breakdown.monetary}%`}}></div></div>
                                </div>
                                <div className="metric">
                                    <span>Consistency</span>
                                    <div className="bar-bg"><div className="bar-fill green" style={{width: `${mlData.loyalty.breakdown.consistency}%`}}></div></div>
                                </div>
                            </div>
                        </div>

                        <div className="insight-panel card">
                            <h3>⚠️ Churn Analysis</h3>
                            <div className={`risk-indicator ${mlData.churn.level}`}>
                                <div className="risk-score">{mlData.churn.risk}%</div>
                                <div className="risk-label">{mlData.churn.level} RISK</div>
                            </div>
                            <div className="risk-factors">
                                <strong>Faktor Risiko:</strong>
                                <ul>
                                    {mlData.churn.factors.length > 0 ? (
                                        mlData.churn.factors.map((f, i) => <li key={i}>{f}</li>)
                                    ) : (
                                        <li>Tidak ada faktor risiko signifikan terdeteksi.</li>
                                    )}
                                </ul>
                            </div>
                        </div>
                    </div>

                    <div className="recommendation-panel card" style={{marginTop: '1.5rem'}}>
                        <h3>💡 Smart Recommendation</h3>
                        <p className="rec-reason">{mlData.recommendations.reasoning}</p>
                        <div className="rec-list">
                            {mlData.recommendations.recommendations.map((r, i) => (
                                <div key={i} className="rec-item">🚀 {r}</div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MemberDetail;
