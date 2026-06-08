import React, { useState, useEffect } from 'react';
import axios from 'axios';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

// VARIANT 1: STANDARD FILTER (STARTSWITH) + NULL CHECK
function MonthlyKasRecap1() {
    const [recap, setRecap] = useState([]);
    const [selectedYear, setSelectedYear] = useState('2023');

    useEffect(() => {
        fetchRecap();
    }, [selectedYear]);

    const fetchRecap = async () => {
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
            console.error('Variant 1 Error:', e);
        }
    };

    return (
        <div className="glass-panel">
            <h2>📊 VARIAN 1: Standard Filter</h2>
            <p>Logic: <code>t.date.startsWith('{selectedYear}-MM')</code></p>
            <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)}>
                <option value="2023">2023</option><option value="2024">2024</option>
            </select>
            <table className="glass-table">
                <thead><tr><th>Bulan</th><th>Masuk</th><th>Keluar</th><th>Total Data</th></tr></thead>
                <tbody>
                    {recap.map((m, i) => (
                        <tr key={i}><td>{m.month}</td><td>{m.totalIn}</td><td>{m.totalOut}</td><td>{m.count}</td></tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// VARIANT 2: DATE OBJECT PARSING
function MonthlyKasRecap2() {
    const [recap, setRecap] = useState([]);
    const [selectedYear, setSelectedYear] = useState('2023');

    useEffect(() => {
        fetchRecap();
    }, [selectedYear]);

    const fetchRecap = async () => {
        try {
            const res = await axios.get(`${API_URL}/transactions`);
            const data = res.data;

            const months = Array.from({ length: 12 }, (_, i) => {
                // Logic: Parse Date Object
                const monthlyTrans = data.filter(t => {
                   if (!t.date) return false;
                   const d = new Date(t.date);
                   return d.getFullYear() === parseInt(selectedYear) && d.getMonth() === i;
                });
                
                const totalIn = monthlyTrans.reduce((a, b) => a + (Number(b.debit) || 0), 0);
                const totalOut = monthlyTrans.reduce((a, b) => a + (Number(b.credit) || 0), 0);

                return {
                    month: new Date(2000, i).toLocaleString('id-ID', { month: 'long' }),
                    totalIn, totalOut, count: monthlyTrans.length
                };
            });
            setRecap(months);
        } catch (e) {
            console.error('Variant 2 Error:', e);
        }
    };

    return (
        <div className="glass-panel" style={{marginTop:'2rem'}}>
            <h2>📊 VARIAN 2: Date Object Parsing</h2>
            <p>Logic: <code>new Date(t.date).getFullYear() === {selectedYear}</code></p>
            <table className="glass-table">
                <thead><tr><th>Bulan</th><th>Masuk</th><th>Keluar</th><th>Total Data</th></tr></thead>
                <tbody>
                    {recap.map((m, i) => (
                        <tr key={i}><td>{m.month}</td><td>{m.totalIn}</td><td>{m.totalOut}</td><td>{m.count}</td></tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// VARIANT 3: STRING INCLUDES (LOOSE)
function MonthlyKasRecap3() {
    const [recap, setRecap] = useState([]);
    const [selectedYear, setSelectedYear] = useState('2023');

    useEffect(() => {
        fetchRecap();
    }, [selectedYear]);

    const fetchRecap = async () => {
        try {
            const res = await axios.get(`${API_URL}/transactions`);
            const data = res.data;

            const months = Array.from({ length: 12 }, (_, i) => {
                const monthStr = (i + 1).toString().padStart(2, '0');
                const key = `${selectedYear}-${monthStr}`;
                
                // Logic: Loose Includes
                const monthlyTrans = data.filter(t => (t.date || '').includes(key));
                
                const totalIn = monthlyTrans.reduce((a, b) => a + (Number(b.debit) || 0), 0);

                return {
                    month: new Date(2000, i).toLocaleString('id-ID', { month: 'long' }),
                    totalIn, count: monthlyTrans.length
                };
            });
            setRecap(months);
        } catch (e) { console.error('Variant 3 Error:', e); }
    };

    return (
        <div className="glass-panel" style={{marginTop:'2rem'}}>
            <h2>📊 VARIAN 3: String Includes (Loose)</h2>
            <p>Logic: <code>t.date.includes('{selectedYear}-MM')</code></p>
            <table className="glass-table">
                <thead><tr><th>Bulan</th><th>Masuk</th><th>Count</th></tr></thead>
                <tbody>
                    {recap.map((m, i) => <tr key={i}><td>{m.month}</td><td>{m.totalIn}</td><td>{m.count}</td></tr>)}
                </tbody>
            </table>
        </div>
    );
}

export default function MonthlyKasRecapTestPage() {
    return (
        <div style={{padding: '2rem', color:'white', height:'100vh', overflowY:'auto'}}>
            <h1>🧪 AB Testing: Rekap Bulanan</h1>
            <p>Silakan scroll ke bawah dan lihat tabel mana yang datanya MUNCUL (Tidak Nol/Kosong).</p>
            <MonthlyKasRecap1 />
            <MonthlyKasRecap2 />
            <MonthlyKasRecap3 />
        </div>
    );
}
