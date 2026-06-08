import React, { useState, useEffect } from 'react'; // SwSsPage.jsx
import axios from 'axios';
import './SwSsPage.css'; // Reuse BukuKas styles if needed, or specific SwSsPage.css
import SmartTip from './SmartTip';
import CurrencyInput from './CurrencyInput';

import { getContextMenuPosition } from './utils/contextMenuPosition';
import { createPortal } from 'react-dom';
import PDFExportModal from './PDFExportModal';

const API_URL = 'http://localhost:4000/api';

function SwSsPage() {
    const [allSavings, setAllSavings] = useState([]);
    const [filteredData, setFilteredData] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(false);
    
    // FILTER STATE
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
    const [selectedMonth, setSelectedMonth] = useState('All');

    const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, item: null });
    const [showInputModal, setShowInputModal] = useState(false);
    const [editModal, setEditModal] = useState({ visible: false, item: null });
    const [showPDFModal, setShowPDFModal] = useState(false);
    
    // FORM STATE
    const [newSaving, setNewSaving] = useState({
        memberId: '',
        date: new Date().toISOString().split('T')[0],
        type: 'wajib',
        amount: ''
    });
    const [members, setMembers] = useState([]);
    
    // AI STATE
    const [showAiPopup, setShowAiPopup] = useState(false);
    const [aiQuestion, setAiQuestion] = useState('');
    const [aiResponse, setAiResponse] = useState('');
    const [aiLoading, setAiLoading] = useState(false);

    useEffect(() => {
        fetchAllSavings();
        fetchMembers();
        
        const handleClick = () => setContextMenu(prev => ({ ...prev, visible: false }));
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);

    const fetchMembers = async () => {
        try {
            const res = await axios.get(`${API_URL}/members`);
            setMembers(res.data);
        } catch (e) {
            console.error('Error fetching members:', e);
        }
    };

    const fetchAllSavings = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/all-savings-report`);
            setAllSavings(res.data);
        } catch (e) { 
            console.error("Err:", e); 
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let data = [...allSavings];

        if (selectedYear !== 'All') {
            data = data.filter(s => s.date?.startsWith(selectedYear));
        }

        if (selectedMonth !== 'All') {
            data = data.filter(s => {
                const parts = s.date?.split('-');
                return parts && parts[1] === selectedMonth;
            });
        }

        const lowerQ = searchQuery.toLowerCase();
        if (lowerQ) {
            data = data.filter(s => 
                (s.memberName && s.memberName.toLowerCase().includes(lowerQ)) ||
                (s.memberId && s.memberId.toLowerCase().includes(lowerQ)) ||
                (s.type && s.type.toLowerCase().includes(lowerQ))
            );
        }

        // Ensure order by seq
        data.sort((a, b) => (a.seq || 0) - (b.seq || 0));
        setFilteredData(data);
    }, [searchQuery, allSavings, selectedYear, selectedMonth]);

    const handleContextMenu = (e, item) => {
        e.preventDefault();
        const { x, y } = getContextMenuPosition(e);
        setContextMenu({ visible: true, x, y, item });
    };

    const handleDelete = async (id) => {
        if (!window.confirm('⚠️ Hapus data simpanan ini? Urutan nomor akan diperbaiki secara otomatis.')) return;
        try {
            await axios.delete(`${API_URL}/savings/${id}`);
            fetchAllSavings();
        } catch (e) { alert('Gagal menghapus'); }
    };

    const handleAddSaving = async (e) => {
        e.preventDefault();
        if (!newSaving.memberId || !newSaving.amount) return alert('Lengkapi data!');
        try {
            await axios.post(`${API_URL}/savings`, newSaving);
            setNewSaving({
                memberId: '',
                date: new Date().toISOString().split('T')[0],
                type: 'wajib',
                amount: ''
            });
            setShowInputModal(false);
            fetchAllSavings();
            alert('✅ Berhasil menambah simpanan!');
        } catch (e) {
            if (e.response?.status === 409) alert('🚫 Data duplikat terdeteksi!');
            else alert('Gagal: ' + e.message);
        }
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            // Clean payload to ensure successful update
            const payload = {
                date: editModal.item.date,
                type: editModal.item.type,
                amount: editModal.item.amount,
                memberId: editModal.item.memberId
            };
            
            await axios.put(`${API_URL}/savings/${editModal.item._id}`, payload);
            setEditModal({ visible: false, item: null });
            await fetchAllSavings(); // Re-fetch to update UI without reload
            alert('✅ Data terupdate!');
        } catch (e) { 
            console.error(e);
            alert('Gagal update: ' + e.message); 
        }
    };

    const handleDuplicate = (item) => {
        setNewSaving({
            memberId: item.memberId,
            date: item.date,
            type: item.type,
            amount: item.amount
        });
        setShowInputModal(true);
    };

    const handleDownloadPDF = async (letterData) => {
        try {
            const params = { year: selectedYear, month: selectedMonth };
            if (letterData) {
                params.letterData = JSON.stringify(letterData);
            }
            const res = await axios.get(`${API_URL}/pdf/savings`, {
                params,
                responseType: 'blob'
            });
            const blob = new Blob([res.data], { type: 'application/pdf' });
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = `Laporan_Simpanan_${selectedYear}_${selectedMonth}.pdf`;
            link.click();
        } catch (e) {
            alert('Gagal mendownload PDF');
        }
    };

    const formatRupiah = (num) => (num || 0).toLocaleString('id-ID');

    // AI HANDLERS
    const handleAskAI = async () => {
        setAiLoading(true);
        setAiResponse('');
        try {
            // Prepare context from currently filtered data (top 20 to avoid payload size issues)
            const contextSummary = filteredData.slice(0, 30).map((s, i) => 
                `${i+1}. ${s.date} - ${s.memberName} (${s.memberId}): ${s.type} Rp ${s.amount}`
            ).join('\n');

            const fullContext = `
            DATA TRANSAKSI TERPILIH DI LAYAR (Top 30 dari ${filteredData.length} data):
            ${contextSummary}
            
            TOTAL RINGKASAN LAYAR:
            - Total Wajib: Rp ${formatRupiah(totalSW)}
            - Total Sukarela: Rp ${formatRupiah(totalSS)}
            - Total Pokok: Rp ${formatRupiah(totalPokok)}
            `;

            const res = await axios.post(`${API_URL}/ai/help-assistant`, {
                question: aiQuestion,
                userContext: fullContext // Sending the screen context
            });
            setAiResponse(res.data.answer);
        } catch (e) {
            setAiResponse('Maaf, AI sedang sibuk atau ada kesalahan error: ' + e.message);
        } finally {
            setAiLoading(false);
        }
    };

    const handleSearchKeyDown = (e) => {
        if (e.key === 'Enter') {
            if (searchQuery.length > 2) {
                setAiQuestion(searchQuery);
                setShowAiPopup(true);
            }
        }
    };

    const totalSW = filteredData.filter(s => s.type?.toLowerCase().includes('wajib')).reduce((a, b) => a + (b.amount || 0), 0);
    const totalSS = filteredData.filter(s => s.type?.toLowerCase().includes('sukarela')).reduce((a, b) => a + (b.amount || 0), 0);
    const totalPokok = filteredData.filter(s => s.type?.toLowerCase().includes('pokok')).reduce((a, b) => a + (b.amount || 0), 0);
    const totalSemua = totalSW + totalSS + totalPokok;

    const months = [
        {val: '01', name: 'Januari'}, {val: '02', name: 'Februari'}, {val: '03', name: 'Maret'},
        {val: '04', name: 'April'}, {val: '05', name: 'Mei'}, {val: '06', name: 'Juni'},
        {val: '07', name: 'Juli'}, {val: '08', name: 'Agustus'}, {val: '09', name: 'September'},
        {val: '10', name: 'Oktober'}, {val: '11', name: 'November'}, {val: '12', name: 'Desember'}
    ];

    const getTypeLabel = (type) => {
        if (!type) return '-';
        const t = type.toLowerCase();
        if (t === 'pokok') return 'Simpanan Pokok';
        if (t === 'wajib') return 'Simpanan Wajib';
        if (t === 'sukarela') return 'Simpanan Sukarela';
        return type.toUpperCase();
    };

    return (
        <div className="buku-kas-container animate-fadeIn">
            
            <SmartTip 
                pageId="savings_log"
                message="Gunakan Klik Kanan pada baris untuk menu Duplicate, Edit, atau Hapus. Urutan otomatis mengikuti standar Buku Kas."
            />

            <header className="kas-header">
                <div className="title-group">
                    <h1>💰 Log Simpanan Anggota</h1>
                    <p>Catatan transaksi simpanan per-anggota (Wajib & Sukarela)</p>
                </div>
                <div className="kas-controls">
                    <button className="download-btn" onClick={() => handleDownloadPDF(null)} style={{marginRight: '1rem', background: 'var(--secondary)'}}>
                        📥 Cetak PDF
                    </button>
                    <div className="search-mini">
                        <span>🔍</span>
                        <input 
                            placeholder="Cari Data / Tanya AI (Enter)..." 
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            onKeyDown={handleSearchKeyDown}
                        />
                    </div>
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
                    </div>
                </div>
            </header>

            <div className="kas-summary-ribbon">
                <div className="summary-item"><span className="label">Total Wajib</span><span className="value">Rp {formatRupiah(totalSW)}</span></div>
                <div className="summary-item plus"><span className="label">Total Sukarela</span><span className="value">Rp {formatRupiah(totalSS)}</span></div>
                <div className="summary-item minus"><span className="label">Total Pokok</span><span className="value">Rp {formatRupiah(totalPokok)}</span></div>
                <div className="summary-item highlight"><span className="label">Grand Total</span><span className="value">Rp {formatRupiah(totalSemua)}</span></div>
            </div>

            <div className="excel-like-table-wrapper">
                <table className="excel-styled-table">
                    <thead>
                        <tr>
                            <th width="50">No</th>
                            <th width="120">Tanggal</th>
                            <th>Anggota</th>
                            <th width="150">Jenis</th>
                            <th width="180">Nominal (Rp)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5" className="empty-row">🔄 Memuat data simpanan...</td></tr>
                        ) : filteredData.length === 0 ? (
                            <tr><td colSpan="5" className="empty-row">📭 Tidak ada data simpanan pada periode ini.</td></tr>
                        ) : (
                            filteredData.map((row) => (
                                <tr 
                                    key={row._id} 
                                    onContextMenu={(e) => handleContextMenu(e, row)}
                                    style={{cursor: 'context-menu'}}
                                    onDoubleClick={() => setEditModal({visible: true, item: row})}
                                >
                                    <td className="cell-center" style={{fontWeight: 'bold', color: 'var(--primary)'}}>{row.seq}</td>
                                    <td>{new Date(row.date).toLocaleDateString('id-ID')}</td>
                                    <td>
                                        <div style={{fontWeight: 'bold'}}>{row.memberName}</div>
                                        <div style={{fontSize: '0.75rem', color: 'var(--primary-light)'}}>{row.memberId}</div>
                                    </td>
                                    <td><span className={`badge-type ${row.type?.toLowerCase()}`}>{getTypeLabel(row.type)}</span></td>
                                    <td className="amount-cell bold" style={{color: 'white'}}>Rp {formatRupiah(row.amount)}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Context Menu - Reuse Logic */}
            {/* Context Menu - Reuse Logic */}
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
                    }}>✏️ Edit Data</div>
                    <div className="menu-item" onClick={() => {
                        handleDuplicate(contextMenu.item);
                        setContextMenu({ ...contextMenu, visible: false });
                    }}>📋 Duplicate</div>
                    <div className="menu-item delete" onClick={() => {
                        handleDelete(contextMenu.item._id);
                        setContextMenu({ ...contextMenu, visible: false });
                    }}>🗑️ Hapus</div>
                </div>,
                document.body
            )}

            {/* Input FAB */}
            <div className="kas-input-fab" onClick={() => setShowInputModal(true)}>
                <span className="fab-icon">➕</span>
                <span className="fab-text">Input Simpanan</span>
            </div>

            {/* Input Modal */}
            {showInputModal && (
                <div className="modal-overlay" onClick={() => setShowInputModal(false)}>
                    <div className="modal-content card animate-zoomIn" onClick={e => e.stopPropagation()} style={{maxWidth: '600px'}}>
                        <h3>➕ Input Simpanan Baru</h3>
                        <form onSubmit={handleAddSaving} className="smart-form">
                            <div className="form-group">
                                <label>Anggota *</label>
                                <select value={newSaving.memberId} onChange={e => setNewSaving({...newSaving, memberId: e.target.value})} required>
                                    <option value="">-- Pilih Anggota --</option>
                                    {members.map(m => <option key={m.nomor_anggota_string} value={m.nomor_anggota_string}>{m.nomor_anggota_string} - {m.nama_lengkap}</option>)}
                                </select>
                            </div>
                            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                                <div className="form-group">
                                    <label>Tanggal</label>
                                    <input type="date" value={newSaving.date} onChange={e => setNewSaving({...newSaving, date: e.target.value})} required />
                                </div>
                                <div className="form-group">
                                    <label>Jenis Simpanan</label>
                                    <select value={newSaving.type} onChange={e => setNewSaving({...newSaving, type: e.target.value})}>
                                        <option value="pokok">Simpanan Pokok</option>
                                        <option value="wajib">Simpanan Wajib</option>
                                        <option value="sukarela">Simpanan Sukarela</option>
                                    </select>
                                </div>
                            </div>
                            <CurrencyInput 
                                label="Nominal (Rp)"
                                value={newSaving.amount}
                                onChange={val => setNewSaving({...newSaving, amount: val})}
                            />
                            <div className="modal-actions">
                                <button type="submit" className="submit-btn">Simpan</button>
                                <button type="button" className="secondary-btn" onClick={() => setShowInputModal(false)}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {editModal.visible && (
                <div className="modal-overlay">
                    <div className="modal-content card animate-zoomIn" onClick={e => e.stopPropagation()}>
                        <h3>✏️ Edit Data Simpanan</h3>
                        <form onSubmit={handleEditSave} className="smart-form">
                            <div className="form-group">
                                <label>Nama Anggota</label>
                                <input value={editModal.item.memberName || editModal.item.memberId} disabled className="disabled-input" />
                            </div>
                             <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                                <div className="form-group">
                                    <label>Tanggal</label>
                                    <input type="date" value={editModal.item.date} onChange={e => setEditModal({...editModal, item: {...editModal.item, date: e.target.value}})} required />
                                </div>
                                <div className="form-group">
                                    <label>Jenis</label>
                                    <select value={editModal.item.type} onChange={e => setEditModal({...editModal, item: {...editModal.item, type: e.target.value}})}>
                                        <option value="pokok">Simpanan Pokok</option>
                                        <option value="wajib">Simpanan Wajib</option>
                                        <option value="sukarela">Simpanan Sukarela</option>
                                    </select>
                                </div>
                            </div>
                             <CurrencyInput 
                                label="Nominal (Rp)"
                                value={editModal.item.amount}
                                onChange={val => setEditModal({...editModal, item: {...editModal.item, amount: val}})}
                            />
                             <div className="modal-actions">
                                <button type="submit" className="submit-btn success-bg">Update Changes</button>
                                <button type="button" className="secondary-btn" onClick={() => setEditModal({ visible: false, item: null })}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* AI Popup */}
            {showAiPopup && (
                <div className="modal-overlay">
                    <div className="modal-content card animate-zoomIn" style={{maxWidth: '500px'}}>
                        <h3>🤖 Smart Assistant</h3>
                        <p style={{marginBottom: '1rem'}}>
                            <strong>Tanya:</strong> "{aiQuestion}"
                        </p>
                        
                        <div style={{background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px', minHeight: '100px', marginBottom: '1rem'}}>
                            {aiLoading ? 'Sedang menganalisis...' : (
                                <pre style={{whiteSpace: 'pre-wrap', fontFamily: 'inherit', color: '#e2e8f0'}}>{aiResponse}</pre>
                            )}
                        </div>

                        <div className="modal-actions">
                            {!aiResponse && <button onClick={handleAskAI} className="submit-btn" style={{background: '#8b5cf6'}}>🚀 Jawab Sekarang</button>}
                            <button className="secondary-btn" onClick={() => setShowAiPopup(false)}>Tutup</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default SwSsPage;
