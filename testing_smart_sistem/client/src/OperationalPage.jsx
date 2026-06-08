import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:4000/api';
import SmartTip from './SmartTip';

function OperationalPage() {
    const [expenses, setExpenses] = useState([]);
    const [ratios, setRatios] = useState(null);
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({ 
        date: new Date().toISOString().split('T')[0], 
        category: 'Biaya Operasional', 
        description: '', 
        amount: '' 
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [expRes, ratioRes] = await Promise.all([
                axios.get(`${API_URL}/expenses`),
                axios.get(`${API_URL}/calculator/ratios`)
            ]);
            setExpenses(expRes.data);
            setRatios(ratioRes.data);
        } catch (e) {
            console.error("Error fetching operational data:", e);
        } finally {
            setLoading(false);
        }
    };

    const handleDownloadPDF = async (type) => {
        try {
            let url = '';
            let filename = '';
            if (type === 'buku-kas') {
                const today = new Date().toISOString().split('T')[0];
                url = `${API_URL}/pdf/buku-kas?startDate=2000-01-01&endDate=${today}`;
                filename = 'Buku_Kas_Lengkap.pdf';
            } else if (type === 'shu') {
                url = `${API_URL}/pdf/shu/2023`;
                filename = 'Laporan_SHU_2023.pdf';
            }

            const response = await axios.get(url, { responseType: 'blob' });
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = filename;
            link.click();
        } catch (e) {
            alert('Gagal mengunduh PDF: ' + e.message);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await axios.post(`${API_URL}/expenses`, {
                ...form,
                amount: parseFloat(form.amount)
            });
            alert('Pengeluaran berhasil dicatat!');
            setForm({ 
                date: new Date().toISOString().split('T')[0], 
                category: 'Biaya Operasional', 
                description: '', 
                amount: '' 
            });
            fetchData();
        } catch (e) {
            alert('Gagal menyimpan pengeluaran');
        }
    };

    return (
        <div className="glass-panel operational-panel animate-fadeIn">
            <SmartTip 
                pageId="ops_phu"
                title="Manajemen Biaya & PHU"
                message="Semua pengeluaran yang dicatat di sini akan otomatis mengurangi Net Surplus di Dashboard. Kategori 'Honor/Gaji' dihitung sebagai beban operasional."
            />
            <header className="panel-header">
                <div>
                    <h1>📊 Operasional & PHU</h1>
                    <p className="subtitle">Manajemen Biaya & Laporan Perhitungan Hasil Usaha</p>
                </div>
                <div className="header-actions">
                    <button className="secondary-btn" onClick={() => handleDownloadPDF('buku-kas')}>
                        📄 Download Buku Kas
                    </button>
                    <button className="secondary-btn gold-glow" onClick={() => handleDownloadPDF('shu')}>
                        🏆 Download Lap. SHU
                    </button>
                </div>
            </header>

            {ratios && (
                <div className="stats-grid mb-4">
                    <div className="stat-card blue-glow">
                        <span className="label">Pendapatan Bruto</span>
                        <span className="value">Rp {ratios.totalIncome.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="stat-card risk-glow">
                        <span className="label">Total Beban</span>
                        <span className="value">Rp {ratios.totalExpense.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="stat-card success-glow">
                        <span className="label">SHU Bersih</span>
                        <span className="value">Rp {ratios.netProfit.toLocaleString('id-ID')}</span>
                        <span className="badge success" style={{marginTop:'5px'}}>Margin {ratios.profitMargin}%</span>
                    </div>
                </div>
            )}

            <div className="member-layout">
                <div className="form-section card">
                    <h3>Catat Pengeluaran Baru</h3>
                    <form onSubmit={handleSubmit} className="smart-form">
                        <div className="form-group">
                            <label>Tanggal</label>
                            <input 
                                type="date" 
                                value={form.date} 
                                onChange={e => setForm({...form, date: e.target.value})} 
                                required 
                            />
                        </div>
                        <div className="form-group">
                            <label>Kategori Biaya</label>
                            <select 
                                value={form.category} 
                                onChange={e => setForm({...form, category: e.target.value})}
                            >
                                <option value="Biaya Operasional">Biaya Operasional</option>
                                <option value="Honor/Gaji">Honor & Gaji Pengurus</option>
                                <option value="ATK & Kantor">ATK & Keperluan Kantor</option>
                                <option value="Konsumsi">Konsumsi Rapat</option>
                                <option value="Lain-lain">Lain-lain</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Uraian / Deskripsi</label>
                            <input 
                                placeholder="Contoh: Pembelian Kertas A4 & Tinta" 
                                value={form.description} 
                                onChange={e => setForm({...form, description: e.target.value})} 
                                required 
                            />
                        </div>
                        <div className="form-group">
                            <label>Nominal (Rp)</label>
                            <input 
                                type="number" 
                                placeholder="0" 
                                value={form.amount} 
                                onChange={e => setForm({...form, amount: e.target.value})} 
                                required 
                            />
                        </div>
                        <button type="submit" className="submit-btn risk-bg">
                            💸 Catat Pengeluaran
                        </button>
                    </form>
                </div>

                <div className="list-section">
                    <h3>Riwayat Pengeluaran Operasional</h3>
                    <div className="table-wrapper-small">
                        {loading ? (
                            <div className="loading-state">Syncing operational data...</div>
                        ) : (
                            <table className="glass-table">
                                <thead>
                                    <tr>
                                        <th>Tanggal</th>
                                        <th>Kategori</th>
                                        <th>Uraian</th>
                                        <th>Nominal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {expenses.map(exp => (
                                        <tr key={exp._id}>
                                            <td>{new Date(exp.date).toLocaleDateString('id-ID')}</td>
                                            <td>
                                                <span className="badge-type other">{exp.category}</span>
                                            </td>
                                            <td style={{fontWeight: 600}}>{exp.description}</td>
                                            <td className="amount risk-text">
                                                - Rp {exp.amount?.toLocaleString('id-ID')}
                                            </td>
                                        </tr>
                                    ))}
                                    {expenses.length === 0 && (
                                        <tr>
                                            <td colSpan="4" align="center" className="empty-state">
                                                📭 Belum ada pengeluaran hari ini.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default OperationalPage;
