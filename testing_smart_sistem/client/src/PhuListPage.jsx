import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function PhuListPage() {
    const [indexingData, setIndexingData] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [year, setYear] = useState('2023');
    const [viewMode, setViewMode] = useState('simpanan'); // 'simpanan' or 'transaksi'
    const [displayMode, setDisplayMode] = useState('nama'); // 'nama' or 'id'

    useEffect(() => {
        fetchIndexing();
    }, [year]);

    const fetchIndexing = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/shu/indexing?year=${year}`);
            setIndexingData(res.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

    const filteredData = indexingData.filter(d => 
        d.memberName?.toLowerCase().includes(searchQuery.toLowerCase()) || 
        d.memberId?.includes(searchQuery)
    );

    return (
        <div className="glass-panel animate-fadeIn" style={{maxWidth: '100%', overflowX: 'auto'}}>
             <SmartTip 
                pageId="phu_indexing"
                title="Rincian Indeksasi Pembagian Hasil"
                message="Tabel ini menampilkan perhitungan indeks tiap bulan untuk Simpanan (kumulatif per bulan) dan Transaksi/Belanja (bulan berjalan) sesuai standar rumus pembagian KPT."
            />
            <header className="panel-header" style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                <div>
                    <h1>📈 Daftar Perhitungan Indeks (SW & SS)</h1>
                    <p className="subtitle">Untuk Pembagian Proporsi Sisa Hasil Usaha</p>
                </div>
                <div style={{display:'flex', gap:'1rem', alignItems:'center'}}>

                    <button 
                        className="glass-input" 
                        onClick={() => setDisplayMode(prev => prev === 'nama' ? 'id' : 'nama')}
                        title="Ubah Tampilan Kolom Pertama (Nama / ID)"
                    >
                        🔄 Tampilkan {displayMode === 'nama' ? 'ID' : 'Nama'}
                    </button>
                    <select className="glass-input" value={year} onChange={(e) => setYear(e.target.value)}>
                        <option value="2022">2022</option>
                        <option value="2023">2023</option>
                        <option value="2024">2024</option>
                    </select>
                    <button className="sync-btn" onClick={fetchIndexing}>🔄</button>
                    <button className="secondary-btn" onClick={() => window.print()}>🖨️ Cetak</button>
                </div>
            </header>

            {/* View Mode Navigation Tabs */}
            {/* View Mode Navigation Tabs */}
            <div className="tab-navigation mb-4">
                <button 
                    className={`tab-btn ${viewMode === 'simpanan' ? 'active' : ''}`}
                    onClick={() => setViewMode('simpanan')}
                >
                    💼 Indeks Simpanan
                </button>
                <button 
                    className={`tab-btn ${viewMode === 'transaksi' ? 'active' : ''}`}
                    onClick={() => setViewMode('transaksi')}
                >
                    🛒 Indeks Transaksi
                </button>
                <button 
                    className={`tab-btn ${viewMode === 'rawSimpanan' ? 'active' : ''}`}
                    onClick={() => setViewMode('rawSimpanan')}
                >
                    💰 Simpanan Per Bulan (Rp)
                </button>
                <button 
                    className={`tab-btn ${viewMode === 'rawTransaksi' ? 'active' : ''}`}
                    onClick={() => setViewMode('rawTransaksi')}
                >
                    📝 Belanja Per Bulan (Rp)
                </button>
            </div>

            <div style={{marginBottom: '1rem', display: 'flex'}}>
                <div className="search-box" style={{flex: 1}}>
                    <span className="search-icon">🔍</span>
                    <input 
                        type="text" 
                        placeholder="Cari anggota..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{width: '100%', borderRadius: '12px'}}
                    />
                </div>
            </div>

            <div className="table-container" style={{overflowX: 'auto'}}>
                <table className="glass-table smart-table" style={{minWidth: '1200px'}}>
                    <thead>
                        <tr>
                            <th style={{position: 'sticky', left: 0, zIndex: 2}}>NAMA/ID</th>
                            {months.map(m => <th key={m}>{m}</th>)}
                            <th className="highlight">{viewMode.includes('raw') ? 'TOTAL SETAHUN' : 'KUMULATIF (RATA-RATA)'}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="14" className="text-center">Loading Data Perhitungan...</td></tr>
                        ) : filteredData.length === 0 ? (
                            <tr><td colSpan="14" className="text-center">Tidak ada data indeksasi</td></tr>
                        ) : (
                            filteredData.map((d, i) => {
                                let indices;
                                let cumulative;
                                let isRaw = false;

                                if (viewMode === 'simpanan') {
                                    indices = d.indicesSimpanan;
                                    cumulative = d.simpananKumulatif.toFixed(8);
                                } else if (viewMode === 'transaksi') {
                                    indices = d.indicesTransaksi;
                                    cumulative = d.transaksiKumulatif.toFixed(8);
                                } else if (viewMode === 'rawSimpanan') {
                                    indices = d.monthlySimpanan || Array(12).fill(0);
                                    cumulative = indices.reduce((a, b) => a + b, 0).toLocaleString('id-ID');
                                    isRaw = true;
                                } else if (viewMode === 'rawTransaksi') {
                                    indices = d.monthlyTransaksi || Array(12).fill(0);
                                    cumulative = indices.reduce((a, b) => a + b, 0).toLocaleString('id-ID');
                                    isRaw = true;
                                }

                                return (
                                    <tr key={i} className="row-hover">
                                        <td style={{position: 'sticky', left: 0, background: 'var(--panel-bg)', zIndex: 1, borderRight: '1px solid rgba(255,255,255,0.1)'}}>
                                            <strong>{displayMode === 'nama' ? d.memberName : d.memberId}</strong><br/>
                                            <small className="text-muted">{displayMode === 'nama' ? d.memberId : d.memberName}</small>
                                        </td>
                                        {indices.map((idx, m) => (
                                            <td key={m} style={{fontSize: '0.85em', textAlign: 'right'}} title={`Bulan ${months[m]}`}>
                                                {isRaw ? (idx > 0 ? idx.toLocaleString('id-ID') : '-') : idx.toFixed(6)}
                                            </td>
                                        ))}
                                        <td className="highlight text-success text-bold" style={{textAlign: 'right'}}>
                                            {cumulative}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
            
            <div className="panel-footer mt-4 p-3" style={{background: 'rgba(255,255,255,0.05)', borderRadius: '10px'}}>
                <h4>📌 Rumus yang Bekerja:</h4>
                {viewMode === 'simpanan' ? (
                    <p className="text-muted small mb-0"><strong>Indeks Simpanan:</strong> (Saldo Sisa Tahun Lalu + Tabungan Bulan Ini) dibagi (Total Global Sisa Tahun Lalu + Total Global Bulan Ini). Bersifat kumulatif bertumbuh setiap bulannya.</p>
                ) : viewMode === 'transaksi' ? (
                    <p className="text-muted small mb-0"><strong>Indeks Transaksi:</strong> Berdiri sendiri tiap bulan. (Total Belanja Anggota Bulan Tersebut) dibagi (Total Belanja Koperasi Bulan Tersebut).</p>
                ) : (
                    <p className="text-muted small mb-0"><strong>Data Bulanan Aktual (Tunggal):</strong> Menampilkan data mentah nominal uang tiap bulannya pada tahun tersebut. Sesuai data tab SW&SS / PHU pada Excel.</p>
                )}
                {!viewMode.includes('raw') && (
                     <p className="text-muted small mt-1"><strong>Indeks Kumulatif Pembagian:</strong> Didapatkan dari Rata-rata Jumlah 12 Bulan (Dibagi 12).</p>
                )}
            </div>
        </div>
    );
}

export default PhuListPage;
