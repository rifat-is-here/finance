import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function PiutangPage() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchPiutang();
    }, []);

    const fetchPiutang = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/piutang/calculate`);
            setData(res.data);
        } catch (e) {
            console.error('Error fetching piutang', e);
        } finally {
            setLoading(false);
        }
    };

    const filteredData = data.filter(item => 
        item.memberName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.memberId.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totalOutstanding = data.reduce((acc, curr) => acc + curr.balance, 0);

    const formatRp = (val) => 'Rp ' + (Number(val) || 0).toLocaleString('id-ID');

    return (
        <div className="glass-panel piutang-panel animate-fadeIn">
            <SmartTip 
                pageId="piutang_tracking"
                title="Manajemen Piutang Anggota"
                message="Data ini diambil otomatis dari Buku Kas (Kategori: Piutang/Hutang). Saldo adalah selisih antara Piutang yang diberikan dan Pembayaran yang diterima."
            />
            
            <header className="panel-header">
                <div>
                    <h1>💸 Rekapitulasi Piutang Anggota</h1>
                    <p className="subtitle">Outstanding Balance & History</p>
                </div>
                <div className="header-actions">
                    <button className="sync-btn" onClick={fetchPiutang}>🔄 Refresh Data</button>
                    <div className="total-badge gold-bg">
                        Total Piutang: {formatRp(totalOutstanding)}
                    </div>
                </div>
            </header>

            <div className="card" style={{marginBottom: '20px'}}>
                <input 
                    type="text" 
                    placeholder="🔍 Cari Nama Anggota atau ID..." 
                    className="glass-input w-full"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            <div className="table-wrapper">
                <table className="excel-styled-table">
                    <thead>
                        <tr>
                            <th>No</th>
                            <th>ID Anggota</th>
                            <th>Nama Lengkap</th>
                            <th>Total Pinjaman (Cr)</th>
                            <th>Total Terbayar (Db)</th>
                            <th>Sisa Saldo</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="7" align="center">Menghitung piutang...</td></tr>
                        ) : filteredData.length === 0 ? (
                            <tr><td colSpan="7" align="center">Tidak ada data piutang ditemukan.</td></tr>
                        ) : (
                            filteredData.map((item, idx) => (
                                <tr key={item.memberId} className="row-hover">
                                    <td align="center">{idx + 1}</td>
                                    <td>{item.memberId}</td>
                                    <td style={{fontWeight: 'bold'}}>{item.memberName}</td>
                                    <td className="amount">{formatRp(item.totalDebt)}</td>
                                    <td className="amount text-success">{formatRp(item.totalPaid)}</td>
                                    <td className="amount highlight-text" style={{fontWeight: 'bold', fontSize: '1.1rem'}}>
                                        {formatRp(item.balance)}
                                    </td>
                                    <td>
                                        <span className={`badge-type ${item.balance > 0 ? 'risk' : 'success'}`}>
                                            {item.balance > 0 ? 'BELUM LUNAS' : 'LUNAS'}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            
            <footer className="panel-footer" style={{marginTop: '20px', fontSize: '0.85rem', color: '#94a3b8'}}>
                * Data disinkronkan dari Buku Kas Utama. Pastikan setiap transaksi piutang ditandai dengan kategori 'Piutang'.
            </footer>
        </div>
    );
}

export default PiutangPage;
