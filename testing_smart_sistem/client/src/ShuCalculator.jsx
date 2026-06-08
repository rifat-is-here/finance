import React, { useState } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:4000/api';

import SmartTip from './SmartTip';
import PDFExportModal from './PDFExportModal';

function ShuCalculator() {
    const [config, setConfig] = useState({
        totalSHU: 0,
        percentModal: 20,
        percentUsaha: 20,
        percentPengurus: 15,
        percentKaryawan: 5,
        percentCadangan: 25,
        percentSosial: 10,
        percentPendidikan: 5,
        percentPembangunan: 5
    });
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(false);
    const [settingsLoading, setSettingsLoading] = useState(true);
    const [showPDFModal, setShowPDFModal] = useState(false);
    const [selectedYear, setSelectedYear] = useState('2023');
    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await axios.get(`${API_URL}/settings`);
            const s = res.data;
            if (s && s.shu_config) {
                setConfig({
                    ...config,
                    percentModal: s.shu_config.jasa_modal_percent,
                    percentUsaha: s.shu_config.jasa_usaha_percent,
                    percentPengurus: s.shu_config.jasa_pengurus_percent,
                    percentKaryawan: s.shu_config.jasa_karyawan_percent || 0,
                    percentCadangan: s.shu_config.dana_cadangan_percent,
                    percentSosial: s.shu_config.dana_sosial_percent,
                    percentPendidikan: s.shu_config.dana_pendidikan_percent,
                    percentPembangunan: s.shu_config.dana_pembangunan_percent
                });
            }
        } catch (e) {
            console.error(e);
        } finally {
            setSettingsLoading(false);
        }
    };

    const years = Array.from({length: 2028 - 2010 + 1}, (_, i) => (2010 + i).toString());

    const handleDownloadPDF = async (letterData) => {
        if (!results) return;
        try {
            let url = `${API_URL}/pdf/shu/${selectedYear}`;
            if (letterData) {
                url += `?letterData=${encodeURIComponent(JSON.stringify(letterData))}`;
            }
            const response = await axios.get(url, { responseType: 'blob' });
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = `Laporan_SHU_${selectedYear}.pdf`;
            link.click();
        } catch (e) {
            alert('Gagal mendownload PDF');
        }
    };

    const handleCalculate = async () => {
        setLoading(true);
        try {
            const payload = {
                ...config,
                startDate: `${selectedYear}-01-01`,
                endDate: `${selectedYear}-12-31`
            };
            const res = await axios.post(`${API_URL}/shu/calculate`, payload);
            setResults(res.data);
        } catch (e) {
            alert('Gagal menghitung SHU');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="glass-panel shu-panel animate-fadeIn">
            <SmartTip 
                pageId="shu_calc"
                title="Logika Pembagian SHU"
                message="Sesuai standar koperasi, SHU dibagi menjadi Jasa Modal (untuk pemilik simpanan) dan Jasa Usaha (untuk yang aktif belanja). Sisanya dialokasikan ke Cadangan, Pengurus, dan Sosial."
            />
            <header className="panel-header">
                <div>
                    <h1>🏆 Smart SHU Calculator</h1>
                    <p className="subtitle">Perhitungan Distribusi Sisa Hasil Usaha Proporsional</p>
                </div>
                <div className="header-actions">
                    <div className="filter-group" style={{marginRight: '1rem'}}>
                        <select 
                            value={selectedYear} 
                            onChange={e => setSelectedYear(e.target.value)}
                            className="filter-select"
                            style={{padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: 'white'}}
                        >
                            {years.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                    <button className="secondary-btn" onClick={() => handleDownloadPDF(null)} disabled={!results}>
                        📄 Cetak Laporan SHU
                    </button>
                    <button className="analyze-btn" onClick={handleCalculate} disabled={loading}>
                        {loading ? 'Processing...' : '🚀 Jalankan Kalkulasi'}
                    </button>
                </div>
            </header>

            <div className="card" style={{marginBottom: '2rem'}}>
                <h3>⚙️ Parameter Pembagian SHU</h3>
                <div className="shu-config-grid" style={{marginTop: '1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem'}}>
                    <div className="form-group">
                        <label>Total Dana SHU (Rp)</label>
                        <input 
                            type="number" 
                            placeholder="0"
                            value={config.totalSHU} 
                            onChange={e => setConfig({...config, totalSHU: e.target.value})}
                        />
                    </div>
                    <div className="form-group">
                        <label>% Jasa Modal</label>
                        <input type="number" value={config.percentModal} onChange={e => setConfig({...config, percentModal: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label>% Jasa Usaha</label>
                        <input type="number" value={config.percentUsaha} onChange={e => setConfig({...config, percentUsaha: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label>% Dana Cadangan</label>
                        <input type="number" value={config.percentCadangan} onChange={e => setConfig({...config, percentCadangan: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label>% Jasa Pengurus</label>
                        <input type="number" value={config.percentPengurus} onChange={e => setConfig({...config, percentPengurus: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label>% Gaji Karyawan</label>
                        <input type="number" value={config.percentKaryawan} onChange={e => setConfig({...config, percentKaryawan: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label>% Dana Pendidikan</label>
                        <input type="number" value={config.percentPendidikan} onChange={e => setConfig({...config, percentPendidikan: Number(e.target.value)})} />
                    </div>
                    <div className="form-group">
                        <label>% Dana Pembangunan</label>
                        <input type="number" value={config.percentPembangunan} onChange={e => setConfig({...config, percentPembangunan: Number(e.target.value)})} />
                    </div>
                </div>
                <div className="preview-box" style={{marginTop: '1rem', textAlign: 'center'}}>
                    <span className="label">TOTAL PERSENTASE: </span>
                    <strong style={{color: (Number(config.percentModal) + Number(config.percentUsaha) + Number(config.percentCadangan) + Number(config.percentPengurus) + Number(config.percentKaryawan || 0) + Number(config.percentSosial) + Number(config.percentPendidikan) + Number(config.percentPembangunan)) === 100 ? 'var(--secondary)' : 'var(--danger)'}}>
                        {Number(config.percentModal) + Number(config.percentUsaha) + Number(config.percentCadangan) + Number(config.percentPengurus) + Number(config.percentKaryawan || 0) + Number(config.percentSosial) + Number(config.percentPendidikan) + Number(config.percentPembangunan)}%
                    </strong>
                </div>
            </div>

            {results && (
                <div className="results-section animate-slideDown">
                    <div className="stats-grid mb-4">
                        <div className="stat-card blue-glow">
                            <span className="label">Alokasi Jasa Modal</span>
                            <span className="value">Rp {results.summary.poolModal.toLocaleString('id-ID')}</span>
                            <span className="mini-text">Dibagi proporsional saldo simpanan</span>
                        </div>
                        <div className="stat-card gold-glow">
                            <span className="label">Alokasi Jasa Usaha</span>
                            <span className="value">Rp {results.summary.poolUsaha.toLocaleString('id-ID')}</span>
                            <span className="mini-text">Dibagi proporsional keaktifan belanja/jasa</span>
                        </div>
                    </div>

                    <div className="table-wrapper card">
                        <h3>Daftar Penerimaan SHU Per Anggota</h3>
                        <div className="table-responsive">
                            <table className="glass-table">
                                <thead>
                                    <tr>
                                        <th>Anggota</th>
                                        <th>Simpanan</th>
                                        <th>Transaksi</th>
                                        <th>SHU Modal</th>
                                        <th>SHU Usaha</th>
                                        <th>Total Diterima</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {results.details.map(row => (
                                        <tr key={row.memberId}>
                                            <td>
                                                <strong>{row.memberName}</strong><br/>
                                                <span className="mini-text">{row.memberId}</span>
                                            </td>
                                            <td className="amount">Rp {row.totalSavings.toLocaleString('id-ID')}</td>
                                            <td className="amount">Rp {row.totalTransactions.toLocaleString('id-ID')}</td>
                                            <td className="amount success-text" style={{fontSize: '0.9rem'}}>
                                                +Rp {row.shuModal.toLocaleString('id-ID')}
                                            </td>
                                            <td className="amount info-text" style={{fontSize: '0.9rem'}}>
                                                +Rp {row.shuUsaha.toLocaleString('id-ID')}
                                            </td>
                                            <td className="amount highlight-text">
                                                Rp {row.totalSHU.toLocaleString('id-ID')}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {!results && !loading && (
                <div className="empty-state card" style={{textAlign: 'center', padding: '4rem'}}>
                    <div style={{fontSize: '3rem', marginBottom: '1rem'}}>🧮</div>
                    <h3>Siap Menghitung SHU</h3>
                    <p style={{color: 'var(--text-secondary)'}}>
                        Klik tombol "Jalankan Kalkulasi" untuk melihat simulasi pembagian SHU berdasarkan data terbaru.
                    </p>
                </div>
            )}
        </div>
    );
}

export default ShuCalculator;
