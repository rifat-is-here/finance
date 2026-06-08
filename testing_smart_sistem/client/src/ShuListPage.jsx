import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function ShuListPage() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [year, setYear] = useState('2023');
    const [totalSHU, setTotalSHU] = useState(0); // Will be fetched from PHU later, hardcoded for now or input
    const [modalPercent, setModalPercent] = useState(70);
    const [usahaPercent, setUsahaPercent] = useState(30);

    // Fetch PHU first to get Total SHU
    useEffect(() => {
        fetchPhuTotal();
    }, [year]);

    const fetchPhuTotal = async () => {
        try {
            const res = await axios.get(`${API_URL}/phu/calculate?year=${year}&month=all`);
            // Assuming 50% of Surplus goes to SHU Members (standard coop practice, rest is reserves)
            // Or typically 80% to members. Let's assume 100% of "Bagian Anggota" for this simulation.
            // Let's take the Surplus directly for now.
            setTotalSHU(res.data.surplus || 0);
        } catch (e) {
            console.error(e);
        }
    };

    const calculateDistribution = async () => {
        setLoading(true);
        try {
            const res = await axios.post(`${API_URL}/calculator/smart-shu-dist`, {
                totalSHU: totalSHU, // Use the fetched/inputted total
                jasaModalPercent: modalPercent,
                jasaUsahaPercent: usahaPercent,
                startDate: `${year}-01-01`,
                endDate: `${year}-12-31`
            });
            setData(res.data.distributions);
        } catch (e) {
            console.error("SHU Calc Error:", e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="glass-panel animate-fadeIn">
            <SmartTip 
                pageId="shu_list"
                title="Pembagian SHU"
                message="Daftar pembagian Sisa Hasil Usaha ke setiap anggota berdasarkan Jasa Modal (Simpanan) dan Jasa Usaha (Transaksi)."
            />
            <header className="panel-header">
                <div>
                    <h1>💸 Daftar Pembagian SHU {year}</h1>
                    <p className="subtitle">Alokasi Surplus ke Anggota</p>
                </div>
                <div className="header-actions">
                     <div className="input-group">
                        <label>Total SHU Dibagi:</label>
                        <input 
                            type="number" 
                            className="glass-input" 
                            value={totalSHU}
                            onChange={(e) => setTotalSHU(Number(e.target.value))}
                            style={{width: '150px'}}
                        />
                     </div>
                     <button className="primary-btn" onClick={calculateDistribution}>
                        🔄 Hitung Distribusi
                     </button>
                </div>
            </header>

            <div className="shu-config-bar">
                <div className="config-item">
                    <label>Persentase Jasa Modal (%)</label>
                    <input 
                        type="number" 
                        value={modalPercent} 
                        onChange={(e) => {
                            setModalPercent(Number(e.target.value));
                            setUsahaPercent(100 - Number(e.target.value));
                        }} 
                    />
                </div>
                <div className="config-item">
                    <label>Persentase Jasa Usaha (%)</label>
                    <input type="number" value={usahaPercent} disabled />
                </div>
                <div className="config-summary">
                    <span>Jasa Modal: <strong>Rp {(totalSHU * modalPercent / 100).toLocaleString('id-ID')}</strong></span>
                    <span>Jasa Usaha: <strong>Rp {(totalSHU * usahaPercent / 100).toLocaleString('id-ID')}</strong></span>
                </div>
            </div>

            <div className="table-container">
                <table className="glass-table">
                    <thead>
                        <tr>
                            <th>ID Anggota</th>
                            <th>Nama Anggota</th>
                            <th>Total Simpanan</th>
                            <th>SHU Modal</th>
                            <th>Total Transaksi</th>
                            <th>SHU Usaha</th>
                            <th>Total Diterima</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                             <tr><td colSpan="7" className="text-center">Menghitung Alokasi SHU...</td></tr>
                        ) : data.length === 0 ? (
                            <tr><td colSpan="7" className="text-center">Klik 'Hitung Distribusi' untuk melihat hasil</td></tr>
                        ) : (
                            data.map((row, i) => (
                                <tr key={i}>
                                    <td>{row.memberId}</td>
                                    <td>{row.memberName}</td>
                                    <td>Rp {row.totalSavings.toLocaleString('id-ID')}</td>
                                    <td className="text-info">Rp {row.shuModal.toLocaleString('id-ID', {maximumFractionDigits: 0})}</td>
                                    <td>Rp {row.totalTransactions.toLocaleString('id-ID')}</td>
                                    <td className="text-warning">Rp {row.shuUsaha.toLocaleString('id-ID', {maximumFractionDigits: 0})}</td>
                                    <td className="text-success" style={{fontWeight: 'bold'}}>
                                        Rp {row.totalSHU.toLocaleString('id-ID', {maximumFractionDigits: 0})}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default ShuListPage;
