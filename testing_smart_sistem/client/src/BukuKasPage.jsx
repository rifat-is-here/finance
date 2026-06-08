import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import './BukuKasPage.css';

const API_URL = 'http://localhost:4000/api';

import SmartTip from './SmartTip';
import CurrencyInput from './CurrencyInput';
import { getContextMenuPosition } from './utils/contextMenuPosition';
import PDFExportModal from './PDFExportModal';

function BukuKasPage() {
    const [transactions, setTransactions] = useState([]);
    const [rawTransactions, setRawTransactions] = useState([]); // Store unfiltered data for AI
    const [loading, setLoading] = useState(false);
    const [selectedYear, setSelectedYear] = useState('2023');
    const [selectedMonth, setSelectedMonth] = useState('All');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [summary, setSummary] = useState({ beginning: 0, debit: 0, credit: 0, ending: 0 });
    const [showInputModal, setShowInputModal] = useState(false);
    const [showPDFModal, setShowPDFModal] = useState(false);
    
    // AI Mode & UI State
    const [isAiMode, setIsAiMode] = useState(false);
    const [modalHover, setModalHover] = useState(false);
    
    // AI Popup State
    const [showAiPopup, setShowAiPopup] = useState(false);
    const [aiQuestion, setAiQuestion] = useState('');
    const [aiResponse, setAiResponse] = useState('');
    const [aiLoading, setAiLoading] = useState(false);

    useEffect(() => {
        fetchTransactions();
    }, [selectedYear, selectedMonth, selectedCategory]);

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/transactions`);
            // Sort by seq first, then by date to ensure proper order
            let data = res.data.sort((a, b) => {
                const seqA = Number(a.seq) || 0;
                const seqB = Number(b.seq) || 0;
                if (seqA && seqB) return seqA - seqB;
                // Fallback to date sorting
                return new Date(a.date) - new Date(b.date);
            });

            // Filtering by Date
            if (selectedYear !== 'All') {
                data = data.filter(t => t.date.startsWith(selectedYear));
            }
            if (selectedMonth !== 'All') {
                data = data.filter(t => t.date.split('-')[1] === selectedMonth);
            }
            if (selectedCategory !== 'All') {
                data = data.filter(t => t.categories && t.categories.includes(selectedCategory));
            }
            
            // Store raw filtered data (by date) for AI usage BEFORE search query filters it out
            setRawTransactions(data);

            // Filtering by Search Query
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                data = data.filter(t => 
                    t.description?.toLowerCase().includes(q) || 
                    t.memberId?.toLowerCase().includes(q) ||
                    t.date.includes(q) ||
                    (t.categories && t.categories.some(cat => cat.toLowerCase().includes(q)))
                );
            }

            // Calculate running totals for the view
            let totalDebit = 0;
            let totalCredit = 0;

            data.forEach(t => {
                totalDebit += (t.debit || 0);
                totalCredit += (t.credit || 0);
            });

            setTransactions(data);
            setSummary({
                beginning: data.length > 0 ? (data[0].balance - data[0].debit + data[0].credit) : 0,
                debit: totalDebit,
                credit: totalCredit,
                ending: data.length > 0 ? data[data.length - 1].balance : 0
            });
        } catch (e) {
            console.error("Error fetching buku kas:", e);
        } finally {
            setLoading(false);
        }
    };

    // Smart Handler for Search Input
    const handleSearchKeyDown = (e) => {
        if (e.key === 'Enter' && searchQuery.length > 2) {
            setAiQuestion(searchQuery);
            setShowAiPopup(true);
        }
    };

    const handleAskAI = async () => {
        setAiLoading(true);
        try {
            // Prepare context data (limit to avoid payload issues, though 4o handles varied sizes)
            // We use rawTransactions because the user's query likely filtered out the actual data they want to ask about!
            const contextData = rawTransactions.length > 200 ? rawTransactions.slice(0, 200) : rawTransactions;
            
            const res = await axios.post(`${API_URL}/ai/analyze`, {
                data: contextData,
                context: `USER QUESTION: "${aiQuestion}"\n\nJawablah pertanyaan tersebut berdasarkan data transaksi yang diberikan. Jika data terlalu banyak, saya hanya memberikan sebagian sampel. Berikan jawaban langsung, ringkas, dan to-the-point.`
            });
            
            setAiResponse(res.data.analysis);
        } catch (e) {
            setAiResponse('❌ Maaf, MAIA sedang sibuk atau terjadi kesalahan koneksi.');
        } finally {
            setAiLoading(false);
        }
    };

    // Update search refiltering when query changes
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchTransactions();
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const handleDownloadPDF = async (letterData) => {
        try {
            const today = new Date().toISOString().split('T')[0];
            let url = `${API_URL}/pdf/buku-kas?startDate=${selectedYear}-01-01&endDate=${today}`;
            
            // If specific month selected, adjust date range
            if (selectedMonth !== 'All') {
                const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
                url = `${API_URL}/pdf/buku-kas?startDate=${selectedYear}-${selectedMonth}-01&endDate=${selectedYear}-${selectedMonth}-${lastDay}`;
            }

            if (letterData) {
                url += `&letterData=${encodeURIComponent(JSON.stringify(letterData))}`;
            }
            
            console.log('Downloading PDF from:', url);
            
            const response = await axios.get(url, { responseType: 'blob' });
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = `Buku_Kas_${selectedYear}_${selectedMonth}.pdf`;
            link.click();
            
            // Cleanup
            setTimeout(() => window.URL.revokeObjectURL(link.href), 100);
        } catch (e) {
            console.error('PDF Download Error:', e);
            alert('Gagal mendownload PDF: ' + (e.response?.data?.error || e.message));
        }
    };

    const months = [
        {val: '01', name: 'Januari'}, {val: '02', name: 'Februari'}, {val: '03', name: 'Maret'},
        {val: '04', name: 'April'}, {val: '05', name: 'Mei'}, {val: '06', name: 'Juni'},
        {val: '07', name: 'Juli'}, {val: '08', name: 'Agustus'}, {val: '09', name: 'September'},
        {val: '10', name: 'Oktober'}, {val: '11', name: 'November'}, {val: '12', name: 'Desember'}
    ];

    const years = Array.from({length: 2028 - 2010 + 1}, (_, i) => (2010 + i).toString());

    const [newTrans, setNewTrans] = useState({ 
        seq: '', 
        date: new Date().toISOString().split('T')[0], 
        description: '', 
        debit: '', 
        credit: '', 
        memberId: '',
        categories: []
    });

    const handleCategoryToggle = (cat) => {
        setNewTrans(prev => ({
            ...prev,
            categories: prev.categories.includes(cat)
                ? prev.categories.filter(c => c !== cat)
                : [...prev.categories, cat]
        }));
    };

    const handleAddTransaction = async (e) => {
        e.preventDefault();
        try {
            await axios.post(`${API_URL}/transactions`, newTrans);
            setNewTrans({ 
                seq: '',
                date: new Date().toISOString().split('T')[0], 
                description: '', 
                debit: '', 
                credit: '', 
                memberId: '',
                categories: []
            });
            setShowInputModal(false); 
            fetchTransactions();
            alert('✅ Transaksi berhasil disimpan!');
        } catch (e) { 
            if (e.response && e.response.status === 409) {
                alert('🚫 DATA DUPLIKAT TERDETEKSI!\n\n' + 
                      '⚠️ Transaksi dengan rincian yang sama persis sudah ada dalam sistem:\n\n' +
                      '📅 Tanggal: ' + newTrans.date + '\n' +
                      '📝 Keterangan: ' + newTrans.description + '\n' +
                      '💰 Nominal: Rp ' + (newTrans.debit || newTrans.credit).toLocaleString('id-ID') + '\n\n' +
                      '💡 Harap periksa kembali atau ubah deskripsi jika ini memang transaksi yang berbeda.');
            } else {
                alert('❌ Gagal menambah transaksi!\n\n' + (e.response?.data?.error || e.message));
            }
        }
    };

    const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, item: null });
    const [editModal, setEditModal] = useState({ visible: false, item: null });

    const handleContextMenu = (e, item) => {
        e.preventDefault();
        const { x, y } = getContextMenuPosition(e);
        setContextMenu({ visible: true, x, y, item });
    };

    const closeContextMenu = () => setContextMenu({ ...contextMenu, visible: false });

    useEffect(() => {
        const handleClick = () => closeContextMenu();
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);

    const handleDelete = async (id) => {
        if (!window.confirm('Hapus transaksi ini? Saldo akan dihitung ulang.')) return;
        try {
            await axios.delete(`${API_URL}/transactions/${id}`);
            fetchTransactions();
        } catch (e) { alert('Gagal menghapus'); }
    };

    const handleDuplicate = (item) => {
        // Pre-fill form with existing data including original date
        setNewTrans({
            date: item.date || new Date().toISOString().split('T')[0], // Use original date
            description: item.description || '',
            debit: item.debit || '',
            credit: item.credit || '',
            memberId: item.memberId || '',
            categories: item.categories || []
        });
        setShowInputModal(true); // Open modal with pre-filled data
        setContextMenu({ visible: false });
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            await axios.put(`${API_URL}/transactions/${editModal.item._id}`, editModal.item);
            setEditModal({ visible: false, item: null });
            fetchTransactions();
        } catch (e) { alert('Gagal update'); }
    };

    const handleSwapDebitCredit = async (item) => {
        try {
            const updated = { ...item, debit: item.credit || 0, credit: item.debit || 0 };
            await axios.put(`${API_URL}/transactions/${item._id}`, updated);
            fetchTransactions();
        } catch (e) { alert('Gagal swap'); }
    };

    return (
        <div className="buku-kas-container animate-fadeIn" onClick={() => setContextMenu({ visible: false })}>
            <SmartTip 
                pageId="buku_kas"
                title="Fitur Baru: Klik Kanan!"
                message="Sekarang Anda bisa Klik Kanan pada baris transaksi untuk Mengedit, Menghapus, atau Menyalin (Duplicate) data tersebut."
            />
            
            

            {/* Context Menu Pop-up */}
            {/* Context Menu Pop-up - Portaled to Body */}
            {contextMenu.visible && createPortal(
                <div 
                    className="custom-context-menu" 
                    style={{ 
                        position: 'fixed',
                        top: contextMenu.y, 
                        left: contextMenu.x, 
                        zIndex: 99999 
                    }}
                    onMouseLeave={() => setContextMenu({ ...contextMenu, visible: false })}
                >
                    <div className="menu-item" onClick={() => {
                        setEditModal({ visible: true, item: contextMenu.item });
                        setContextMenu({ ...contextMenu, visible: false });
                    }}>✏️ Edit Transaksi</div>
                    <div className="menu-item" onClick={() => {
                        handleDuplicate(contextMenu.item);
                        setContextMenu({ ...contextMenu, visible: false });
                    }}>📋 Duplicate (Input Mirip)</div>
                    <div className="menu-item" onClick={() => {
                        handleSwapDebitCredit(contextMenu.item);
                        setContextMenu({ ...contextMenu, visible: false });
                    }}>🔄 Tukar Debit/Kredit</div>
                    <div className="menu-item delete" onClick={() => {
                        handleDelete(contextMenu.item._id);
                        setContextMenu({ ...contextMenu, visible: false });
                    }}>🗑️ Hapus</div>
                </div>, 
                document.body
            )}

            {/* Edit Modal */}
            {editModal.visible && (
                <div className="modal-overlay">
                    <div className="modal-content card animate-zoomIn" onClick={(e) => e.stopPropagation()} style={{maxWidth: '700px'}}>
                        <h3>✏️ Edit Transaksi</h3>
                        <form onSubmit={handleEditSave} className="smart-form">
                            <div className="form-group">
                                <label>Tanggal</label>
                                <input type="date" value={editModal.item.date} onChange={e => setEditModal({ ...editModal, item: { ...editModal.item, date: e.target.value } })} required />
                            </div>
                            <div className="form-group">
                                <label>Keterangan</label>
                                <input value={editModal.item.description} onChange={e => setEditModal({ ...editModal, item: { ...editModal.item, description: e.target.value } })} required />
                            </div>
                            <div className="form-group">
                                <label>Kategori Transaksi (Bisa Pilih Lebih dari 1)</label>
                                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem'}}>
                                    {['Simpan', 'Hutang', 'Belanja', 'Penjualan', 'Biaya', 'Piutang', 'Cek', 'Lainnya'].map(cat => (
                                        <label key={cat} style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer'}}>
                                            <input 
                                                type="checkbox" 
                                                checked={(editModal.item.categories || []).includes(cat)}
                                                onChange={(e) => {
                                                    const current = editModal.item.categories || [];
                                                    const updated = e.target.checked 
                                                        ? [...current, cat]
                                                        : current.filter(c => c !== cat);
                                                    setEditModal({...editModal, item: {...editModal.item, categories: updated}});
                                                }}
                                            />
                                            <span>{cat}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div className="id-logic-grid">
                                <CurrencyInput 
                                    label="Debit"
                                    value={editModal.item.debit}
                                    onChange={(val) => setEditModal({ ...editModal, item: { ...editModal.item, debit: val } })}
                                />
                                <CurrencyInput 
                                    label="Kredit"
                                    value={editModal.item.credit}
                                    onChange={(val) => setEditModal({ ...editModal, item: { ...editModal.item, credit: val } })}
                                />
                            </div>
                            <div className="modal-actions">
                                <button type="submit" className="submit-btn">Simpan Perubahan</button>
                                <button type="button" className="secondary-btn" onClick={() => setEditModal({ visible: false, item: null })}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <header className="kas-header">
                <div className="title-group">
                    <h1>📖 Buku Kas Harian</h1>
                    <p>Catatan keuangan terperinci (Gunakan Klik Kanan untuk Edit/Hapus).</p>
                </div>
                
                <div className="kas-controls">
                    <div style={{display: 'flex', gap: '0.5rem'}}>
                        <select 
                            value={selectedYear} 
                            onChange={e => setSelectedYear(e.target.value)} 
                            className="filter-select"
                        >
                            <option value="All">Semua Tahun</option>
                            {Array.from({length: 11}, (_, i) => (2020+i).toString()).map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                        <select 
                            value={selectedMonth} 
                            onChange={e => setSelectedMonth(e.target.value)} 
                            className="filter-select"
                        >
                            <option value="All">Semua Bulan</option>
                            {months.map(m => <option key={m.val} value={m.val}>{m.name}</option>)}
                        </select>
                        <select 
                            value={selectedCategory} 
                            onChange={e => setSelectedCategory(e.target.value)} 
                            className="filter-select"
                        >
                            <option value="All">Semua Kategori</option>
                            {['Simpan', 'Hutang', 'Belanja', 'Penjualan', 'Biaya', 'Piutang', 'Cek', 'Lainnya'].map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                    </div>    <button className="download-btn" onClick={() => handleDownloadPDF(null)}>📥 PDF</button>
                </div>
            </header>

            {/* Floating Action Button for Input */}
            <div 
                className="kas-input-fab" 
                onClick={() => setShowInputModal(true)}
                title="Tambah Transaksi Baru"
            >
                <span className="fab-icon">➕</span>
                <span className="fab-text">Transaksi Baru</span>
            </div>





            {/* INPUT MODAL WITH DYNAMIC TRANSPARENCY */}
            {showInputModal && (
                <div className="modal-overlay" onClick={() => setShowInputModal(false)}>
                    <div 
                        className="modal-content card animate-zoomIn" 
                        onClick={(e) => e.stopPropagation()} 
                        onMouseEnter={() => setModalHover(true)}
                        onMouseLeave={() => setModalHover(false)}
                        style={{
                            maxWidth: '700px',
                            // Dynamic Background: Transparent by default, Solid on hover
                            background: modalHover ? 'rgba(30, 41, 59, 0.95)' : 'rgba(30, 41, 59, 0.65)',
                            backdropFilter: 'blur(12px)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                            color: 'white',
                            transition: 'background 0.3s ease, transform 0.2s',
                            transform: modalHover ? 'scale(1.005)' : 'scale(1)'
                        }}
                    >
                        <h3 style={{
                            display: 'flex', alignItems: 'center', gap: '10px',
                            borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem'
                        }}>
                            ➕ Input Transaksi Baru
                            {!modalHover && <span style={{fontSize:'0.7rem', fontWeight:'normal', opacity:0.7}}>(Arahkan kursor untuk memperjelas)</span>}
                        </h3>
                        <form onSubmit={handleAddTransaction} className="smart-form">
                            <div style={{display: 'grid', gridTemplateColumns: '1fr 2fr 1.5fr', gap: '1rem'}}>
                                <div className="form-group">
                                    <label>ID Urutan (No)</label>
                                    <input 
                                        type="number" 
                                        placeholder="Auto" 
                                        value={newTrans.seq} 
                                        onChange={e => setNewTrans({...newTrans, seq: e.target.value})} 
                                        title="Jika diisi 36, data 36 lama akan bergeser ke 37"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Tanggal</label>
                                    <input type="date" value={newTrans.date} onChange={e => setNewTrans({...newTrans, date: e.target.value})} required />
                                </div>
                                <div className="form-group">
                                    <label>ID Anggota</label>
                                    <input placeholder="Opsional" value={newTrans.memberId} onChange={e => setNewTrans({...newTrans, memberId: e.target.value})} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Keterangan</label>
                                <input placeholder="Uraian transaksi" value={newTrans.description} onChange={e => setNewTrans({...newTrans, description: e.target.value})} required />
                            </div>
                            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                                <CurrencyInput 
                                    label="Debit (Masuk)"
                                    placeholder="0"
                                    value={newTrans.debit}
                                    onChange={(val) => setNewTrans({...newTrans, debit: val})}
                                />
                                <CurrencyInput 
                                    label="Kredit (Keluar)"
                                    placeholder="0"
                                    value={newTrans.credit}
                                    onChange={(val) => setNewTrans({...newTrans, credit: val})}
                                />
                            </div>
                            <div className="form-group">
                                <label>Atribut Transaksi (Bisa Pilih Lebih dari 1)</label>
                                <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.8rem', marginTop: '0.5rem'}}>
                                    {['Simpan', 'Hutang', 'Belanja', 'Penjualan', 'Biaya', 'Piutang', 'Cek', 'Lainnya'].map(cat => (
                                        <label key={cat} style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', background: 'rgba(255,255,255,0.03)', padding: '0.5rem', borderRadius: '6px', border: newTrans.categories.includes(cat) ? '2px solid var(--primary)' : '1px solid rgba(255,255,255,0.1)'}}>
                                            <input 
                                                type="checkbox" 
                                                checked={newTrans.categories.includes(cat)}
                                                onChange={() => handleCategoryToggle(cat)}
                                            />
                                            <span style={{fontSize: '0.85rem'}}>{cat}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div className="modal-actions" style={{marginTop: '1.5rem'}}>
                                <button type="submit" className="submit-btn">💾 Simpan Transaksi</button>
                                <button type="button" className="secondary-btn" onClick={() => setShowInputModal(false)}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className="kas-summary-ribbon">
                <div className="summary-item"><span className="label">Awal</span><span className="value">Rp {summary.beginning.toLocaleString('id-ID')}</span></div>
                <div className="summary-item plus"><span className="label">Masuk</span><span className="value">+ Rp {summary.debit.toLocaleString('id-ID')}</span></div>
                <div className="summary-item minus"><span className="label">Keluar</span><span className="value">- Rp {summary.credit.toLocaleString('id-ID')}</span></div>
                <div className="summary-item highlight"><span className="label">Akhir</span><span className="value">Rp {summary.ending.toLocaleString('id-ID')}</span></div>
            </div>

            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', padding: '0 1rem'}}>
                <button className="download-btn" onClick={() => handleDownloadPDF(null)} style={{background: 'var(--secondary)', height: '40px'}}>
                    📥 Cetak PDF
                </button>
                <div className="search-mini" style={{maxWidth: '400px', flex: 1}}>
                    <span>🔍</span>
                    <input 
                        placeholder="Cari Data / Tanya AI (Enter)..." 
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        style={{width: '100%'}}
                    />
                </div>
            </div>

            <div className="excel-like-table-wrapper">
                <table className="excel-styled-table">
                    <thead>
                        <tr>
                            <th width="40">No</th>
                            <th width="110">Tanggal</th>
                            <th width="90">Atribut</th>
                            <th>Keterangan</th>
                            <th width="130">Debit</th>
                            <th width="130">Kredit</th>
                            <th width="150">Saldo</th>
                        </tr>
                    </thead>
                    <tbody>
                        {transactions.map((t, idx) => (
                            <tr 
                                key={t._id} 
                                onContextMenu={(e) => handleContextMenu(e, t)}
                                onDoubleClick={() => handleDelete(t._id)}
                                style={{cursor: 'context-menu'}}
                                title="Klik Kanan untuk opsi, Double Klik untuk hapus cepat"
                            >
                                <td className="cell-center" style={{fontWeight: 'bold', color: 'var(--primary)'}}>{t.seq || idx + 1}</td>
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
                                <td className="cell-desc">{t.description} {t.memberId && <span className="member-tag">{t.memberId}</span>}</td>
                                <td className="amount-cell text-success">{t.debit > 0 ? t.debit.toLocaleString('id-ID') : '-'}</td>
                                <td className="amount-cell text-danger">{t.credit > 0 ? t.credit.toLocaleString('id-ID') : '-'}</td>
                                <td className="amount-cell bold">{t.balance?.toLocaleString('id-ID')}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="table-footer-summary">
                        <tr>
                            <td colSpan="4" style={{textAlign: 'right', fontWeight: '800', paddingRight: '20px', background: 'rgba(255,255,255,0.05)'}}>
                                TOTAL ({selectedMonth === 'All' ? 'Tahun ' + selectedYear : months.find(m => m.val === selectedMonth).name + ' ' + selectedYear})
                            </td>
                            <td className="amount-cell total-debit" style={{fontWeight: '900', color: 'var(--secondary)', fontSize: '1.1rem'}}>
                                Rp {summary.debit.toLocaleString('id-ID')}
                            </td>
                            <td className="amount-cell total-credit" style={{fontWeight: '900', color: 'var(--danger)', fontSize: '1.1rem'}}>
                                Rp {summary.credit.toLocaleString('id-ID')}
                            </td>
                            <td className="amount-cell total-balance" style={{fontWeight: '900', fontSize: '1.1rem'}}>
                                Rp {summary.ending.toLocaleString('id-ID')}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* AI Popup */}
            {showAiPopup && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0,0,0,0.5)', zIndex: 100000,
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                }} onClick={() => setShowAiPopup(false)}>
                    <div style={{
                        background: 'rgba(30, 41, 59, 0.85)', // Semi transparent dark
                        backdropFilter: 'blur(12px)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        padding: '2rem', borderRadius: '1rem',
                        width: '500px', maxWidth: '90%',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                        color: 'white'
                    }} onClick={e => e.stopPropagation()}>
                        <h3 style={{marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                            🤖 Tanya MAIA
                        </h3>
                        <p style={{color: '#94a3b8', marginBottom: '1.5rem'}}>{aiQuestion}</p>
                        
                        {!aiResponse && !aiLoading && (
                           <div style={{display: 'flex', gap: '1rem', justifyContent: 'flex-end'}}>
                               <button className="secondary-btn" onClick={() => setShowAiPopup(false)}>Batal</button>
                               <button className="submit-btn" onClick={handleAskAI}>🚀 Analisis Sekarang</button>
                           </div>
                        )}
                        
                        {aiLoading && (
                            <div style={{textAlign: 'center', padding: '2rem'}}>
                                <div className="spinner"></div>
                                <p>Sedang menganalisis data...</p>
                            </div>
                        )}
                        
                        {aiResponse && (
                            <div className="animate-fadeIn">
                                <div style={{
                                    background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '0.5rem',
                                    maxHeight: '300px', overflowY: 'auto', lineHeight: '1.6'
                                }}>
                                    {aiResponse.split('\n').map((line, i) => (
                                        <p key={i} style={{marginBottom: '0.5rem'}}>{line}</p>
                                    ))}
                                </div>
                                <button className="submit-btn" style={{width: '100%', marginTop: '1rem'}} onClick={() => {
                                    setShowAiPopup(false);
                                    setAiResponse('');
                                }}>Tutup</button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="smart-check-footer">
                <div className="smart-badge">⚡ Smart Verification Active</div>
                <p>Klik Kanan pada baris manapun untuk tindakan cepat (Edit/Hapus).</p>
            </div>
        </div>
    );
}

export default BukuKasPage;
