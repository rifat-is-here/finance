import React, { useState, useEffect } from 'react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import './BukuKasPage.css';

const API_URL = 'http://localhost:4000/api';

function CategorySearchPage() {
    const [allTransactions, setAllTransactions] = useState([]);
    const [filteredTransactions, setFilteredTransactions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [searchMode, setSearchMode] = useState('OR'); // OR = any category, AND = all categories

    const categories = ['Simpan', 'Hutang', 'Belanja', 'Penjualan', 'Biaya', 'Piutang', 'Cek', 'Lainnya'];

    useEffect(() => {
        fetchAllTransactions();
    }, []);

    useEffect(() => {
        applyFilters();
    }, [selectedCategories, dateRange, searchMode, allTransactions]);

    const fetchAllTransactions = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/transactions`);
            setAllTransactions(res.data.sort((a, b) => new Date(a.date) - new Date(b.date)));
        } catch (e) {
            console.error("Error fetching transactions:", e);
        } finally {
            setLoading(false);
        }
    };

    const applyFilters = () => {
        let filtered = [...allTransactions];

        // Filter by categories
        if (selectedCategories.length > 0) {
            if (searchMode === 'OR') {
                // Match ANY of the selected categories
                filtered = filtered.filter(t => 
                    t.categories && t.categories.some(cat => selectedCategories.includes(cat))
                );
            } else {
                // Match ALL of the selected categories
                filtered = filtered.filter(t => 
                    t.categories && selectedCategories.every(cat => t.categories.includes(cat))
                );
            }
        }

        // Filter by date range
        if (dateRange.start) {
            filtered = filtered.filter(t => t.date >= dateRange.start);
        }
        if (dateRange.end) {
            filtered = filtered.filter(t => t.date <= dateRange.end);
        }

        setFilteredTransactions(filtered);
    };

    const toggleCategory = (cat) => {
        setSelectedCategories(prev => 
            prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
        );
    };

    const clearFilters = () => {
        setSelectedCategories([]);
        setDateRange({ start: '', end: '' });
    };

    // Calculate summary
    const summary = {
        count: filteredTransactions.length,
        totalDebit: filteredTransactions.reduce((sum, t) => sum + (t.debit || 0), 0),
        totalCredit: filteredTransactions.reduce((sum, t) => sum + (t.credit || 0), 0)
    };

    const handleDownloadExcel = () => {
        const headers = ['Tanggal', 'Kategori', 'Keterangan', 'Debit', 'Kredit', 'Saldo'];
        const rows = filteredTransactions.map(t => [
            t.date,
            (t.categories || []).join(' + '),
            t.description,
            t.debit || 0,
            t.credit || 0,
            t.balance || 0
        ]);
        
        // Create worksheet
        const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Transaksi");
        
        // Write file properly as .xlsx (forcing array buffer instead of letting browser decide extension mapping based on content)
        const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        
        const url = window.URL.createObjectURL(data);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `Transaksi_Kategori_${new Date().toISOString().split('T')[0]}.xlsx`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="buku-kas-container animate-fadeIn">
            <header className="kas-header">
                <div className="title-group">
                    <h1>🔍 Pencarian Berdasarkan Atribut</h1>
                    <p>Filter transaksi berdasarkan kategori dan rentang waktu</p>
                </div>
                <div className="kas-controls">
                    <button className="download-btn" onClick={handleDownloadExcel}>📥 Export Excel</button>
                </div>
            </header>

            {/* Filter Panel */}
            <div className="card" style={{marginBottom: '2rem', padding: '1.5rem'}}>
                <h3>⚙️ Filter Pencarian</h3>
                
                {/* Search Mode Toggle */}
                <div style={{marginTop: '1rem', marginBottom: '1.5rem'}}>
                    <label style={{fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block'}}>
                        Mode Pencarian:
                    </label>
                    <div style={{display: 'flex', gap: '1rem'}}>
                        <label style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer'}}>
                            <input 
                                type="radio" 
                                checked={searchMode === 'OR'}
                                onChange={() => setSearchMode('OR')}
                            />
                            <span>Salah Satu (OR) - Transaksi yang punya minimal 1 kategori terpilih</span>
                        </label>
                        <label style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer'}}>
                            <input 
                                type="radio" 
                                checked={searchMode === 'AND'}
                                onChange={() => setSearchMode('AND')}
                            />
                            <span>Semua (AND) - Transaksi yang punya semua kategori terpilih</span>
                        </label>
                    </div>
                </div>

                {/* Category Selection */}
                <div>
                    <label style={{fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block'}}>
                        Pilih Kategori ({selectedCategories.length} dipilih):
                    </label>
                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.8rem', marginTop: '0.5rem'}}>
                        {categories.map(cat => (
                            <label 
                                key={cat} 
                                style={{
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    gap: '0.5rem', 
                                    cursor: 'pointer', 
                                    background: selectedCategories.includes(cat) ? 'rgba(99, 102, 241, 0.15)' : 'rgba(255,255,255,0.03)', 
                                    padding: '0.7rem', 
                                    borderRadius: '8px', 
                                    border: selectedCategories.includes(cat) ? '2px solid var(--primary)' : '1px solid transparent',
                                    transition: 'all 0.2s'
                                }}
                            >
                                <input 
                                    type="checkbox" 
                                    checked={selectedCategories.includes(cat)}
                                    onChange={() => toggleCategory(cat)}
                                />
                                <span className={`badge-type ${cat.toLowerCase()}`}>{cat}</span>
                            </label>
                        ))}
                    </div>
                </div>

                {/* Date Range */}
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem'}}>
                    <div className="form-group">
                        <label>Tanggal Mulai</label>
                        <input 
                            type="date" 
                            value={dateRange.start}
                            onChange={e => setDateRange({...dateRange, start: e.target.value})}
                        />
                    </div>
                    <div className="form-group">
                        <label>Tanggal Akhir</label>
                        <input 
                            type="date" 
                            value={dateRange.end}
                            onChange={e => setDateRange({...dateRange, end: e.target.value})}
                        />
                    </div>
                </div>

                <button 
                    className="secondary-btn" 
                    onClick={clearFilters}
                    style={{marginTop: '1rem'}}
                >
                    🔄 Reset Filter
                </button>
            </div>

            {/* Summary */}
            <div className="kas-summary-ribbon">
                <div className="summary-item">
                    <span className="label">Total Transaksi</span>
                    <span className="value">{summary.count}</span>
                </div>
                <div className="summary-item plus">
                    <span className="label">Total Debit</span>
                    <span className="value">Rp {summary.totalDebit.toLocaleString('id-ID')}</span>
                </div>
                <div className="summary-item minus">
                    <span className="label">Total Kredit</span>
                    <span className="value">Rp {summary.totalCredit.toLocaleString('id-ID')}</span>
                </div>
                <div className="summary-item highlight">
                    <span className="label">Selisih</span>
                    <span className="value">Rp {(summary.totalDebit - summary.totalCredit).toLocaleString('id-ID')}</span>
                </div>
            </div>

            {/* Results Table */}
            <div className="excel-like-table-wrapper">
                <table className="excel-styled-table">
                    <thead>
                        <tr>
                            <th width="40">No</th>
                            <th width="110">Tanggal</th>
                            <th width="150">Kategori</th>
                            <th>Keterangan</th>
                            <th width="130">Debit</th>
                            <th width="130">Kredit</th>
                            <th width="150">Saldo</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="7" className="empty-row">Memuat data...</td>
                            </tr>
                        ) : filteredTransactions.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="empty-row">
                                    📭 Tidak ada transaksi yang sesuai dengan filter.
                                </td>
                            </tr>
                        ) : (
                            filteredTransactions.map((t, idx) => (
                                <tr key={t._id}>
                                    <td className="cell-center">{idx + 1}</td>
                                    <td>{new Date(t.date).toLocaleDateString('id-ID')}</td>
                                    <td>
                                        {(t.categories && t.categories.length > 0) ? (
                                            <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.3rem'}}>
                                                {t.categories.map((cat, i) => (
                                                    <span key={i} className={`badge-type ${cat.toLowerCase()}`}>{cat}</span>
                                                ))}
                                            </div>
                                        ) : (
                                            <span className="badge-type other">-</span>
                                        )}
                                    </td>
                                    <td className="cell-desc">
                                        {t.description} 
                                        {t.memberId && <span className="member-tag">{t.memberId}</span>}
                                    </td>
                                    <td className="amount-cell text-success">
                                        {t.debit > 0 ? t.debit.toLocaleString('id-ID') : '-'}
                                    </td>
                                    <td className="amount-cell text-danger">
                                        {t.credit > 0 ? t.credit.toLocaleString('id-ID') : '-'}
                                    </td>
                                    <td className="amount-cell bold">
                                        {t.balance?.toLocaleString('id-ID')}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <div className="smart-check-footer">
                <div className="smart-badge">🔍 Smart Filter Active</div>
                <p>
                    Menampilkan {summary.count} transaksi dari {allTransactions.length} total transaksi.
                    {selectedCategories.length > 0 && ` Filter: ${selectedCategories.join(', ')}`}
                </p>
            </div>
        </div>
    );
}

export default CategorySearchPage;
