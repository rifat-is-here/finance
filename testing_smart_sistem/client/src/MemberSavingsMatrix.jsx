import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function MemberSavingsMatrix() {
    const [matrix, setMatrix] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());

    useEffect(() => {
        fetchMatrixData();
    }, [selectedYear]);

    const fetchMatrixData = async () => {
        setLoading(true);
        try {
            // We need a specialized endpoint for matrix view
            // For now, we'll fetch all savings and aggregate on client side
            const res = await axios.get(`${API_URL}/all-savings-report`);
            const membersRes = await axios.get(`${API_URL}/members`);
            
            const data = res.data.filter(s => s.date?.startsWith(selectedYear));
            
            const memberMap = {};
            membersRes.data.forEach(m => {
                memberMap[m.nomor_anggota_string] = {
                    id: m.nomor_anggota_string,
                    name: m.nama_lengkap,
                    months: Array(12).fill(0),
                    total: 0
                };
            });

            data.forEach(s => {
                const month = parseInt(s.date.split('-')[1]) - 1;
                if (memberMap[s.memberId]) {
                    memberMap[s.memberId].months[month] += s.amount;
                    memberMap[s.memberId].total += s.amount;
                }
            });

            setMatrix(Object.values(memberMap).sort((a, b) => a.id.localeCompare(b.id)));
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const years = Array.from({length: 2028 - 2010 + 1}, (_, i) => (2010 + i).toString());

    return (
        <div className="glass-panel animate-fadeIn" style={{maxWidth: '100%', overflowX: 'auto'}}>
            <SmartTip 
                pageId="savings_matrix"
                title="Matriks Simpanan Anggota"
                message="Visualisasi ini menampilkan total simpanan (Wajib + Sukarela) setiap anggota per bulan untuk tahun yang dipilih. Format ini mengikuti standar laporan tahunan koperasi."
            />
            <header className="panel-header">
                <div>
                    <h1>💰 Matriks Simpanan (SW & SS)</h1>
                    <p className="subtitle">Rekapitulasi simpanan anggota per bulan (Tahun {selectedYear})</p>
                </div>
                <div className="header-actions">
                    <select 
                        value={selectedYear} 
                        onChange={e => setSelectedYear(e.target.value)}
                        className="filter-select"
                        style={{padding: '10px 15px', borderRadius: '10px', background: 'rgba(0,0,0,0.3)', color: 'white'}}
                    >
                        {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
            </header>

            <div className="table-wrapper card" style={{overflowX: 'auto'}}>
                <table className="glass-table matrix-table" style={{minWidth: '1200px'}}>
                    <thead>
                        <tr>
                            <th sticky="left">ID Anggota</th>
                            <th sticky="left">Nama Lengkap</th>
                            {months.map(m => <th key={m}>{m}</th>)}
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {matrix.map(row => (
                            <tr key={row.id}>
                                <td className="sticky-col"><code>{row.id}</code></td>
                                <td className="sticky-col"><strong>{row.name}</strong></td>
                                {row.months.map((amt, i) => (
                                    <td key={i} className="amount" style={{fontSize: '0.8rem', opacity: amt === 0 ? 0.3 : 1}}>
                                        {amt > 0 ? amt.toLocaleString('id-ID') : '-'}
                                    </td>
                                ))}
                                <td className="amount highlight-text">Rp {row.total.toLocaleString('id-ID')}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default MemberSavingsMatrix;
