import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';
import PDFExportModal from './PDFExportModal';

const API_URL = 'http://localhost:4000/api';

function MonthlyKasRecap() {
    const [recap, setRecap] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedYear, setSelectedYear] = useState('2023');
    const [showPDFModal, setShowPDFModal] = useState(false);

    useEffect(() => {
        fetchRecap();
    }, [selectedYear]);

    const fetchRecap = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/transactions`);
            const data = res.data;

            const months = Array.from({ length: 12 }, (_, i) => {
                const monthStr = (i + 1).toString().padStart(2, '0');
                const key = `${selectedYear}-${monthStr}`;
                const monthlyTrans = data.filter(t => (t.date || '').startsWith(key));
                
                const totalIn = monthlyTrans.reduce((a, b) => a + (Number(b.debit) || 0), 0);
                const totalOut = monthlyTrans.reduce((a, b) => a + (Number(b.credit) || 0), 0);
                const count = monthlyTrans.length;

                return {
                    month: new Date(2000, i).toLocaleString('id-ID', { month: 'long' }),
                    totalIn, totalOut, count
                };
            });
            setRecap(months);
        } catch (e) {
            console.error('Fetch Error:', e);
        } finally {
            setLoading(false);
        }
    };

    const handleDownloadPDF = async (letterData) => {
        try {
            let url = `${API_URL}/pdf/rekap-bulanan/${selectedYear}`;
            if (letterData) {
                url += `?letterData=${encodeURIComponent(JSON.stringify(letterData))}`;
            }
            const res = await axios.get(url, { responseType: 'blob' });
            const blob = new Blob([res.data], { type: 'application/pdf' });
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = `Rekap_Bulanan_${selectedYear}.pdf`;
            link.click();
            setTimeout(() => window.URL.revokeObjectURL(link.href), 100);
        } catch (e) {
            alert('Gagal mendownload PDF');
        }
    };

    const years = Array.from({length: 2028 - 2010 + 1}, (_, i) => (2010 + i).toString());

    return (
        <div className="glass-panel animate-fadeIn">
            
            <SmartTip 
                pageId="monthly_recap"
                title="Rekapitulasi Kas Bulanan"
                message="Halaman ini merangkum pergerakan kas (Cash Flow) setiap bulan. Ini membantu Anda melihat bulan-bulan mana yang memiliki aktivitas transaksi PALING TINGGI."
            />
            <header className="panel-header">
                <div>
                    <h1>📅 Rekap Kas Per Bulan</h1>
                    <p className="subtitle">Laporan Arus Kas Ringkas (Tahun {selectedYear})</p>
                </div>
                <div className="header-actions" style={{display: 'flex', gap: '1rem', alignItems: 'center'}}>
                    <button className="download-btn" onClick={() => handleDownloadPDF(null)} style={{background: 'var(--secondary)', padding: '0.6rem 1.2rem'}}>
                        📥 Cetak PDF (A4)
                    </button>
                    <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)} className="filter-select">
                        {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
            </header>

            <div className="table-wrapper card">
                <table className="glass-table">
                    <thead>
                        <tr>
                            <th>Bulan</th>
                            <th>Total Masuk (+)</th>
                            <th>Total Keluar (-)</th>
                            <th>Jml Transaksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="4" align="center">Loading...</td></tr>
                        ) : recap.length === 0 ? (
                            <tr><td colSpan="4" align="center">Tidak ada data</td></tr>
                        ) : (
                            recap.map((m, idx) => (
                                <tr key={idx} className={m.count > 0 ? 'data-row' : 'empty-row'} style={{opacity: m.count > 0 ? 1 : 0.5}}>
                                    <td><strong>{m.month}</strong></td>
                                    <td className="amount success-text">+ Rp {m.totalIn.toLocaleString('id-ID')}</td>
                                    <td className="amount risk-text">- Rp {m.totalOut.toLocaleString('id-ID')}</td>
                                    <td><span className="badge">{m.count}</span></td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default MonthlyKasRecap;
