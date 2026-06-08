import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function PhuPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    
    // Default to current year and all months
    const [year, setYear] = useState('2023');
    const [month, setMonth] = useState('all');

    const years = ['2022', '2023', '2024', '2025'];
    const months = [
        { val: 'all', label: 'Semua Bulan' },
        { val: '1', label: 'Januari' },
        { val: '2', label: 'Februari' },
        { val: '3', label: 'Maret' },
        { val: '4', label: 'April' },
        { val: '5', label: 'Mei' },
        { val: '6', label: 'Juni' },
        { val: '7', label: 'Juli' },
        { val: '8', label: 'Agustus' },
        { val: '9', label: 'September' },
        { val: '10', label: 'Oktober' },
        { val: '11', label: 'November' },
        { val: '12', label: 'Desember' }
    ];

    useEffect(() => {
        fetchPHU();
    }, [year, month]);

    const fetchPHU = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/phu/calculate`, {
                params: { year, month }
            });
            setData(res.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="glass-panel phu-panel animate-fadeIn">
            <SmartTip 
                pageId="phu_summary"
                title="Sisa Hasil Usaha (PHU)"
                message="Halaman ini merangkum kesehatan ekonomi koperasi. Gunakan filter di atas untuk menganalisis periode tertentu."
            />
            <header className="panel-header">
                <div>
                    <h1>📊 Perhitungan Hasil Usaha (PHU)</h1>
                    <p className="subtitle">Analisis Laba/Rugi Koperasi per Periode</p>
                </div>
                <div className="header-actions">
                    <select 
                        className="glass-input" 
                        value={year} 
                        onChange={(e) => setYear(e.target.value)}
                        style={{width: '100px', marginRight: '10px'}}
                    >
                        {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                    
                    <select 
                        className="glass-input" 
                        value={month} 
                        onChange={(e) => setMonth(e.target.value)}
                        style={{width: '150px', marginRight: '10px'}}
                    >
                        {months.map(m => <option key={m.val} value={m.val}>{m.label}</option>)}
                    </select>

                    <button className="secondary-btn" onClick={() => window.print()}>🖨️ Cetak</button>
                    <button className="sync-btn" onClick={fetchPHU} style={{marginLeft: '10px'}}>🔄</button>
                </div>
            </header>

            {loading ? (
                <div className="loading-state">Menghitung data periode {month === 'all' ? '' : `bulan ${month}`} {year}...</div>
            ) : (
                <div className="phu-summary-grid">
                    {/* INCOME SECTION */}
                    <div className="phu-card income">
                        <h3>💰 PENDAPATAN (INCOME)</h3>
                        <div className="phu-row">
                            <span>Penjualan Unit Usaha</span>
                            <span className="value success-text">Rp {Number(data?.salesIncome || 0).toLocaleString('id-ID')}</span>
                        </div>
                        <div className="phu-row">
                            <span>Pendapatan Lain / Admin</span>
                            <span className="value success-text">Rp {Number(data?.cashIncome || 0).toLocaleString('id-ID')}</span>
                        </div>
                        <div className="phu-total">
                            <span>TOTAL PENDAPATAN</span>
                            <span className="value highlight-text">Rp {Number(data?.income || 0).toLocaleString('id-ID')}</span>
                        </div>
                    </div>

                    {/* EXPENSE SECTION */}
                    <div className="phu-card expense">
                        <h3>💸 PENGELUARAN (EXPENSES)</h3>
                        <div className="phu-row">
                            <span>Biaya Operasional & Stok</span>
                            <span className="value risk-text">Rp {Number(data?.expense || 0).toLocaleString('id-ID')}</span>
                        </div>
                        <div className="phu-total">
                            <span>TOTAL PENGELUARAN</span>
                            <span className="value risk-text">Rp {Number(data?.expense || 0).toLocaleString('id-ID')}</span>
                        </div>
                    </div>

                    {/* RESULT SECTION */}
                    <div className={`phu-card final-result ${data?.status === 'Surplus' ? 'success-bg' : 'risk-bg'}`}>
                        <h2>{data?.status?.toUpperCase()} TAHUN BERJALAN</h2>
                        <div className="final-value">
                            {data?.status === 'Surplus' ? '▲' : '▼'} Rp {Number(data?.surplus || 0).toLocaleString('id-ID')}
                        </div>
                        <div className="status-badge">PERIODE: {month === 'all' ? 'FULL YEAR' : `BULAN ${month}`} {year}</div>
                    </div>
                </div>
            )}

            <div className="card mt-4">
                <h3>Analisis Performa {year}</h3>
                <p>
                    Pada periode terpilih, Koperasi mencatatkan <strong>{data?.status}</strong> sebesar 
                    <strong> Rp {Number(data?.surplus || 0).toLocaleString('id-ID')}</strong>. 
                    Rasio profitabilitas saat ini adalah <strong>{((data?.surplus / (data?.income || 1)) * 100).toFixed(1)}%</strong>.
                </p>
                {data?.surplus < 0 && (
                    <div className="alert-box risk-bg mt-2">
                        ⚠️ Perhatian: Operasional mengalami defisit. Perlu efisiensi biaya atau peningkatan penjualan.
                    </div>
                )}
            </div>
        </div>
    );
}

export default PhuPage;
