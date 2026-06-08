import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';
import CurrencyInput from './CurrencyInput';
import jsPDF from 'jspdf';
import { createPortal } from 'react-dom';
import autoTable from 'jspdf-autotable';
import PDFExportModal from './PDFExportModal';

const API_URL = 'http://localhost:4000/api';
const DEFAULT_ATTRIBUTES = ['Sapi', 'Daging', 'Bahan Konsentrat', 'Pupuk', 'Obat-obatan', 'Jasa'];

function SalesPage() {
    // Data State
    const [sales, setSales] = useState([]);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    
    // Filter State
    const [selectedYear, setSelectedYear] = useState('All');
    const [selectedMonth, setSelectedMonth] = useState('All');
    const [activeCategoryFilter, setActiveCategoryFilter] = useState(null);

    // Agunan Sitaan
    const [agunanList, setAgunanList] = useState([]);
    const [isSellingAgunan, setIsSellingAgunan] = useState(false);
    const [selectedAgunanId, setSelectedAgunanId] = useState('');

    // Attributes State
    const [dbAttributes, setDbAttributes] = useState([]);
    const [showAttrManager, setShowAttrManager] = useState(false);
    const [newAttrInput, setNewAttrInput] = useState('');

    // Context Menu & Modals
    const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, item: null });
    const [editModal, setEditModal] = useState({ visible: false, item: null });
    const [aiModal, setAiModal] = useState({ visible: false, result: '', loading: false });
    const [showPDFModal, setShowPDFModal] = useState(false);

    // New Transaction Form
    const [showStockManager, setShowStockManager] = useState(false);
    const [settings, setSettings] = useState(null);
    const [buyerMode, setBuyerMode] = useState('member');
    const [form, setForm] = useState({ 
        seq: '',
        date: new Date().toISOString().split('T')[0], 
        item_name: '', 
        quantity: '', 
        price: '', 
        buyer_name: '',
        categories: []
    });

    useEffect(() => {
        fetchSales();
        fetchAttributes();
        fetchMembers();
        fetchSettings();
        fetchAgunanSitaan();
    }, []);

    const fetchAgunanSitaan = async () => {
        try {
            const res = await axios.get(`${API_URL}/agunan`);
            // Only keep seized assets
            setAgunanList(res.data.filter(a => a.status === 'Disita'));
        } catch (e) { console.error("Error fetching agunan sitaan", e); }
    };

    const fetchSales = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/sales`);
            setSales(res.data);
        } catch (e) { console.error(e); } finally { setLoading(false); }
    };

    const fetchAttributes = async () => {
        try {
            const res = await axios.get(`${API_URL}/sales-categories`);
            setDbAttributes(res.data);
        } catch (e) { console.error("Error fetching attributes", e); }
    };

    const fetchMembers = async () => {
        try {
            const res = await axios.get(`${API_URL}/members`);
            setMembers(res.data);
        } catch (e) { console.error("Error fetching members", e); }
    };

    const fetchSettings = async () => {
        try {
            const res = await axios.get(`${API_URL}/settings`);
            setSettings(res.data);
        } catch (e) { console.error("Error fetching settings", e); }
    };

    // Filter Logic
    const availableAttributes = [
        ...DEFAULT_ATTRIBUTES,
        ...dbAttributes.map(a => a.name)
    ].filter((v, i, a) => a.indexOf(v) === i);

    const years = Array.from({length: 21}, (_, i) => String(2030 - i)); // 2030 - 2010
    const months = [
        { val: '01', name: 'Januari' }, { val: '02', name: 'Februari' }, { val: '03', name: 'Maret' },
        { val: '04', name: 'April' }, { val: '05', name: 'Mei' }, { val: '06', name: 'Juni' },
        { val: '07', name: 'Juli' }, { val: '08', name: 'Agustus' }, { val: '09', name: 'September' },
        { val: '10', name: 'Oktober' }, { val: '11', name: 'November' }, { val: '12', name: 'Desember' }
    ];

    const filteredSales = sales.filter(s => {
        if(!s.date) return false;
        if(selectedYear !== 'All' && s.date.substring(0, 4) !== selectedYear) return false;
        if(selectedMonth !== 'All' && s.date.substring(5, 7) !== selectedMonth) return false;

        const searchLower = searchQuery.toLowerCase();
        const matchesSearch = 
            (s.item_name && s.item_name.toLowerCase().includes(searchLower)) ||
            (s.buyer_name && s.buyer_name.toLowerCase().includes(searchLower)) ||
            (s.categories && s.categories.some(c => c.toLowerCase().includes(searchLower)));
        
        const matchesCategory = activeCategoryFilter ? (s.categories && s.categories.includes(activeCategoryFilter)) : true;
        
        return matchesSearch && matchesCategory;
    });

    const totalRevenue = filteredSales.reduce((a, b) => a + (b.total || 0), 0);

    // Calculate Form Total
    const formTotal = (Number(form.quantity) || 0) * (Number(form.price) || 0);

    // Handlers
    const toggleCategory = (cat) => {
        setForm(prev => {
            const exists = prev.categories.includes(cat);
            return { ...prev, categories: exists ? prev.categories.filter(c => c !== cat) : [...prev.categories, cat] };
        });
    };
    
    const toggleEditCategory = (cat) => {
        setEditModal(prev => {
            const currentCats = prev.item.categories || [];
            const exists = currentCats.includes(cat);
            return { ...prev, item: { ...prev.item, categories: exists ? currentCats.filter(c => c !== cat) : [...currentCats, cat] } };
        });
    };

    const handleContextMenu = (e, item) => {
        e.preventDefault();
        e.stopPropagation();
        
        let x = e.clientX;
        let y = e.clientY;
        if (x + 180 > window.innerWidth) x -= 180;
        if (y + 100 > window.innerHeight) y -= 100;

        setContextMenu({ visible: true, x, y, item });
    };

    const handleAnalyzeSales = async () => {
        setAiModal({ visible: true, loading: true, result: '' });
        try {
            const res = await axios.post(`${API_URL}/ai/analyze`, {
                data: filteredSales.slice(0, 50),
                context: `Analisis data penjualan. Identifikasi produk terlaris, waktu tersibuk, dan berikan strategi diskon/stok.`
            });
            setAiModal({ visible: true, loading: false, result: res.data.analysis });
        } catch (e) {
            setAiModal({ visible: true, loading: false, result: '❌ Gagal melakukan analisis AI.' });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // --- SMART DUPLICATE DETECTION ---
        const isDuplicate = sales.some(s => 
            s.date === form.date && 
            s.buyer_name === form.buyer_name && 
            s.item_name.toLowerCase() === form.item_name.toLowerCase() &&
            Number(s.price) === Number(form.price) &&
            Number(s.quantity) === Number(form.quantity)
        );

        if (isDuplicate) {
            if (!window.confirm('⚠️ DATA DUPLIKAT TERDETEKSI!\n\nTransaksi dengan Tanggal, Pembeli, Item, dan Harga yang SAMA PERSIS sudah ada. Tetap Simpan?')) {
                return;
            }
        }

        try {
            await axios.post(`${API_URL}/sales`, { 
                ...form, 
                total: formTotal,
                agunanId: isSellingAgunan ? selectedAgunanId : undefined 
            });
            alert('✅ Penjualan Berhasil Dicatat!');
            setForm({ seq: '', date: new Date().toISOString().split('T')[0], item_name: '', quantity: '', price: '', buyer_name: '', categories: [] });
            setIsSellingAgunan(false);
            setSelectedAgunanId('');
            fetchSales();
            fetchAgunanSitaan();
        } catch (e) { 
            if (e.response && e.response.status === 409) {
                alert('⚠️ Gagal: Transaksi duplikat sudah ada di database.');
            } else {
                alert('❌ Gagal mencatat penjualan: ' + (e.response?.data?.error || e.message)); 
            }
        }
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            const tot = Number(editModal.item.quantity) * Number(editModal.item.price);
            await axios.put(`${API_URL}/sales/${editModal.item._id}`, { ...editModal.item, total: tot });
            setEditModal({ visible: false, item: null });
            fetchSales();
        } catch (e) { alert('Gagal update'); }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Hapus data penjualan ini?')) return;
        try {
            await axios.delete(`${API_URL}/sales/${id}`);
            setContextMenu({ visible: false, item: null }); 
            fetchSales();
        } catch (e) { alert('Gagal menghapus'); }
    };

    const handleResetData = async () => {
        if (window.confirm('⚠️ MENGHAPUS SEMUA DATA PENJUALAN?')) {
            try { await axios.delete(`${API_URL}/sales-reset`); fetchSales(); alert('Dihapus.'); } catch (e) {}
        }
    };

    const handleExportPDF = (letterData) => {
        const doc = new jsPDF();
        let startY = 15;

        // --- DRAW OFFICIAL KOP SURAT ---
        if (settings) {
            if (settings.logo_koperasi) {
                doc.addImage(settings.logo_koperasi, 'PNG', 14, 10, 20, 20);
            }
            if (settings.logo_kpt) {
                doc.addImage(settings.logo_kpt, 'PNG', 170, 10, 25, 25);
            }

            doc.setFont('helvetica', 'bold');
            (settings.header_lines || []).forEach((line, idx) => {
                doc.setFontSize(idx < 2 ? 14 : 9);
                doc.text(line, 105, 15 + (idx * 5), { align: 'center' });
            });

            doc.setLineWidth(0.5);
            doc.line(14, 45, 196, 45);
            startY = 55;
        } else {
            doc.setFontSize(14);
            doc.text(`Laporan Penjualan - ${selectedYear}/${selectedMonth}`, 14, 15);
            startY = 25;
        }
        
        if (letterData && (letterData.nomor || letterData.kepada)) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            const today = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
            const tempatTanggal = `${letterData.tempat || 'Tanjungsari'}, ${today}`;
            
            doc.text(tempatTanggal, 196, startY, { align: 'right' });
            
            doc.text(`Nomor     : ${letterData.nomor || '-'}`, 14, startY + 5);
            doc.text(`Lampiran  : ${letterData.lampiran || '-'}`, 14, startY + 10);
            doc.text(`Perihal     : ${letterData.perihal || '-'}`, 14, startY + 15);
            
            const recipientX = 140;
            doc.text('Kepada Yth.', recipientX, startY + 5);
            const kepadaLines = (letterData.kepada || '-').split('\n');
            let kepY = startY + 10;
            kepadaLines.forEach(line => {
                doc.text(line, recipientX, kepY);
                kepY += 5;
            });
            doc.text('di Tempat', recipientX, kepY);
            
            startY = Math.max(startY + 35, kepY + 10);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.text("Laporan Penjualan Anggota", 105, startY, { align: 'center' });
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        startY += 10;
        
        doc.text(`Total Omset: Rp ${totalRevenue.toLocaleString('id-ID')}`, 14, startY);
        startY += 7;
        
        const tableColumn = ["Tanggal", "Item", "Pembeli", "Qty", "Harga", "Total"];
        const tableRows = filteredSales.map(s => [
            s.date,
            s.item_name,
            s.buyer_name,
            s.quantity,
            `Rp ${s.price?.toLocaleString('id-ID')}`,
            `Rp ${s.total?.toLocaleString('id-ID')}`
        ]);

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: startY,
            theme: 'grid',
            headStyles: { fillColor: [44, 62, 80] },
            columnStyles: { 3: { halign: 'center' }, 4: { halign: 'right' }, 5: { halign: 'right' } }
        });
        doc.save(`Laporan_Penjualan_${selectedYear}_${selectedMonth}.pdf`);
    };

    const handleAddAttribute = async () => {
        if(!newAttrInput.trim()) return;
        try { await axios.post(`${API_URL}/sales-categories`, { name: newAttrInput }); setNewAttrInput(''); fetchAttributes(); } catch (e) {}
    };
    const handleDeleteAttribute = async (id) => {
        if(!window.confirm('Hapus?')) return;
        try { await axios.delete(`${API_URL}/sales-categories/${id}`); fetchAttributes(); } catch (e) {}
    };

    return (
        <div className="glass-panel sales-panel animate-fadeIn">
            
            
            {contextMenu.visible && createPortal(
                <>
                    <div 
                        style={{position: 'fixed', inset: 0, zIndex: 99998, cursor: 'default'}} 
                        onClick={() => setContextMenu({ ...contextMenu, visible: false })}
                        onContextMenu={(e) => { e.preventDefault(); setContextMenu({ ...contextMenu, visible: false }); }}
                    />
                    <div className="custom-context-menu" style={{ position: 'fixed', top: contextMenu.y, left: contextMenu.x, zIndex: 99999 }}>
                        <div className="menu-item" onClick={(e) => { e.stopPropagation(); setEditModal({ visible: true, item: contextMenu.item }); setContextMenu({ ...contextMenu, visible: false }); }}>✏️ Edit Penjualan</div>
                        <div className="menu-item delete" onClick={(e) => { e.stopPropagation(); handleDelete(contextMenu.item._id); setContextMenu({ ...contextMenu, visible: false }); }}>🗑️ Hapus</div>
                    </div>
                </>,
                document.body
            )}

            {aiModal.visible && createPortal(
                <div className="popup-overlay" onClick={() => setAiModal({...aiModal, visible: false})}>
                    <div className="popup-card shadow-xl animate-zoomIn" onClick={e => e.stopPropagation()} style={{maxWidth:'800px', width:'90%'}}>
                        <div className="popup-header" style={{background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', color:'white', padding:'1rem', borderRadius:'12px 12px 0 0'}}>
                            <h2 style={{margin:0, display:'flex', alignItems:'center', gap:'10px'}}>🤖 AI Sales Intelligence</h2>
                            <button onClick={() => setAiModal({...aiModal, visible: false})} style={{background:'transparent', border:'none', color:'white', fontSize:'1.5rem', cursor:'pointer'}}>×</button>
                        </div>
                        <div className="popup-body" style={{padding:'1.5rem', maxHeight:'70vh', overflowY:'auto'}}>
                            {aiModal.loading ? <div className="spinner"></div> : <div className="markdown-content" dangerouslySetInnerHTML={{__html: aiModal.result}} />}
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {showAttrManager && (
                <div className="modal-overlay">
                     <div className="modal-content card" style={{maxWidth: '400px'}}>
                        <h3>⚙️ Kelola Atribut</h3>
                        <div style={{display:'flex', gap:'0.5rem', marginBottom:'1rem'}}>
                            <input value={newAttrInput} onChange={e => setNewAttrInput(e.target.value)} placeholder="Nama Kategori..." className="std-input" />
                            <button onClick={handleAddAttribute} className="small-btn success-bg">+</button>
                        </div>
                        <ul className="attr-list">
                            {dbAttributes.map(a => (<li key={a._id} style={{display:'flex', justifyContent:'space-between', padding:'0.5rem', borderBottom:'1px solid #eee'}}>{a.name} <button onClick={() => handleDeleteAttribute(a._id)} className="text-red">x</button></li>))}
                        </ul>
                        <button onClick={() => setShowAttrManager(false)} className="close-btn-big">Tutup</button>
                     </div>
                </div>
            )}

            {editModal.visible && createPortal(
                <div className="modal-overlay">
                    <div className="modal-content card shadow-xl animate-zoomIn" onClick={e => e.stopPropagation()}>
                        <h3>✏️ Edit Penjualan</h3>
                        <form onSubmit={handleEditSave} className="smart-form">
                            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                                <div className="form-group">
                                    <label>Tanggal</label>
                                    <input type="date" value={editModal.item.date} onChange={e => setEditModal({ ...editModal, item: { ...editModal.item, date: e.target.value } })} />
                                </div>
                                <div className="form-group">
                                    <label>Pembeli</label>
                                    <input value={editModal.item.buyer_name} onChange={e => setEditModal({ ...editModal, item: { ...editModal.item, buyer_name: e.target.value } })} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Item</label>
                                <input value={editModal.item.item_name} onChange={e => setEditModal({ ...editModal, item: { ...editModal.item, item_name: e.target.value } })} />
                            </div>
                             <div className="form-group">
                                <label>Atribut Produk</label>
                                <div className="category-tags">
                                    {availableAttributes.map(cat => (
                                        <span key={cat} className={`tag-choice ${editModal.item.categories?.includes(cat) ? 'active' : ''}`} onClick={() => toggleEditCategory(cat)}>{cat}</span>
                                    ))}
                                </div>
                            </div>
                            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                                <div className="form-group">
                                    <label>Qty</label>
                                    <input type="number" value={editModal.item.quantity} onChange={e => setEditModal({ ...editModal, item: { ...editModal.item, quantity: e.target.value } })} />
                                </div>
                                <CurrencyInput label="Harga" value={editModal.item.price} onChange={(val) => setEditModal({ ...editModal, item: { ...editModal.item, price: val } })} />
                            </div>
                            <div className="preview-box success-text">
                                Total Baru: Rp {(editModal.item.quantity * editModal.item.price).toLocaleString('id-ID')}
                            </div>

                            <div className="modal-actions">
                                <button type="submit" className="submit-btn success-bg">Simpan</button>
                                <button type="button" className="secondary-btn" onClick={() => setEditModal({ visible: false, item: null })}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            <SmartTip pageId="sales_page" title="Manajemen Penjualan" message="Gunakan fitur Diskon untuk memberikan potongan harga kepada anggota KPT yang berhak."/>

            <header className="panel-header">
                <div>
                    <h1>📈 Penjualan Unit Usaha</h1>
                    <div className="filter-nav">
                        <span className={`filter-pill ${activeCategoryFilter === null ? 'active' : ''}`} onClick={() => setActiveCategoryFilter(null)}>Semua</span>
                        {availableAttributes.map(cat => (<span key={cat} className={`filter-pill ${activeCategoryFilter === cat ? 'active' : ''}`} onClick={() => setActiveCategoryFilter(cat)}>{cat}</span>))}
                        <button className="settings-icon-btn" onClick={() => setShowAttrManager(true)}>⚙️</button>
                    </div>
                </div>
                <div className="header-actions">
                    <div className="filter-group">
                        <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)}>
                            <option value="All">Semua Tahun</option>
                            {years.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                        <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}>
                            <option value="All">Semua Bulan</option>
                            {months.map(m => <option key={m.val} value={m.val}>{m.name}</option>)}
                        </select>
                    </div>
                    <button className="analyze-btn-small" onClick={handleAnalyzeSales} title="Analisis Cerdas AI">🤖 AI Insight</button>
                    <button className="export-btn-small" onClick={() => handleExportPDF(null)} style={{background: '#2ecc71'}}>📥 PDF</button>
                    <button className="danger-btn-small" onClick={handleResetData}>🗑️ Reset</button>
                    
                    <div className="stat-badge success-glow">
                        <span className="label">Total Omset</span>
                        <span className="value">Rp {totalRevenue.toLocaleString('id-ID')}</span>
                    </div>
                </div>
            </header>

            <div className="member-layout">
                <div className="form-section card">
                    <h3>➕ Catat Transaksi</h3>
                    <form onSubmit={handleSubmit} className="smart-form">
                        <div style={{display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.8rem'}}>
                            <div className="form-group">
                                <label>No Urut</label>
                                <input type="number" placeholder="Auto" value={form.seq} onChange={e => setForm({...form, seq: e.target.value})} />
                            </div>
                            <div className="form-group">
                                <label>Tanggal</label>
                                <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} required />
                            </div>
                        </div>

                        <div className="form-group" style={{padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)'}}>
                            <label style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom: '0.8rem'}}>
                                <span style={{fontWeight: 'bold'}}>👤 Pilih Pembeli</span>
                                <div style={{fontSize:'0.85rem', display:'flex', gap:'15px', background: 'rgba(0,0,0,0.2)', padding: '5px 12px', borderRadius: '20px'}}>
                                    <label style={{cursor:'pointer', color: buyerMode === 'member' ? '#818cf8' : '#94a3b8', display: 'flex', alignItems: 'center', gap: '5px'}}><input type="radio" checked={buyerMode === 'member'} onChange={() => setBuyerMode('member')} /> Anggota</label>
                                    <label style={{cursor:'pointer', color: buyerMode === 'manual' ? '#818cf8' : '#94a3b8', display: 'flex', alignItems: 'center', gap: '5px'}}><input type="radio" checked={buyerMode === 'manual'} onChange={() => { setBuyerMode('manual'); setForm(f => ({...f, buyer_name: ''})); }} /> Umum/Manual</label>
                                </div>
                            </label>
                            
                            <div style={{display: 'flex', justifyContent: 'center', width: '100%'}}>
                                {buyerMode === 'member' ? (
                                    <select className="std-input" value={form.buyer_name} onChange={e => setForm({...form, buyer_name: e.target.value})} required style={{width: '100%', maxWidth: '100%', textAlign: 'center'}}>
                                        <option value="">-- Cari & Pilih Anggota --</option>
                                        {members.map(m => (<option key={m._id} value={`${m.nama_lengkap} (${m.nomor_anggota_string || m.memberId})`}>{m.nama_lengkap} - {m.nomor_anggota_string}</option>))}
                                    </select>
                                ) : (
                                    <div style={{display: 'flex', gap: '0.5rem', width: '100%', alignItems: 'stretch'}}>
                                        <input value={form.buyer_name} onChange={e => setForm({...form, buyer_name: e.target.value})} placeholder="Ketik Nama Pembeli..." required style={{flex:1, textAlign: 'center'}} />
                                        <label className="checkbox-label" style={{background: 'rgba(255,255,255,0.05)', padding: '0 15px', borderRadius: '8px', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:'8px', border: '1px solid rgba(255,255,255,0.1)'}}>
                                            <input type="checkbox" onChange={e => e.target.checked ? setForm(f => ({...f, buyer_name: 'Masyarakat Umum'})) : ''} style={{margin: 0}} /> <small>Umum</small>
                                        </label>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="form-group" style={{background: 'rgba(0, 0, 0, 0.2)', padding: '10px', borderRadius: '8px', marginBottom: '10px'}}>
                            <label style={{display:'flex', alignItems:'center', gap:'10px', cursor:'pointer', color:'#f1c40f', fontWeight:'bold', marginBottom:'0.5rem'}}>
                                <input 
                                    type="checkbox" 
                                    checked={isSellingAgunan} 
                                    onChange={(e) => {
                                        setIsSellingAgunan(e.target.checked);
                                        if(!e.target.checked) {
                                            setSelectedAgunanId('');
                                            setForm(f => ({...f, item_name: ''}));
                                        }
                                    }} 
                                />
                                ⚠️ Jual Barang Sitaan Koperasi
                            </label>
                            
                            {isSellingAgunan && (
                                <select 
                                    className="std-input" 
                                    value={selectedAgunanId}
                                    onChange={(e) => {
                                        const agId = e.target.value;
                                        setSelectedAgunanId(agId);
                                        const ag = agunanList.find(a => a._id === agId);
                                        if(ag) {
                                            setForm(f => ({...f, item_name: `Agunan Sita: ${ag.item_name} (eks. ${ag.memberName})`}));
                                        } else {
                                            setForm(f => ({...f, item_name: ''}));
                                        }
                                    }}
                                    required
                                    style={{width: '100%', marginBottom: '10px'}}
                                >
                                    <option value="">-- Pilih Barang Sitaan --</option>
                                    {agunanList.map(a => (
                                        <option key={a._id} value={a._id}>{a.item_name} - {a.memberName} (Hutang: Rp {(a.assetValue + (a.admin_fee||0) + (a.assetValue*((a.interest_rate||0)/100)*(a.installment_count||1)) - (a.total_paid||0)).toLocaleString('id-ID')})</option>
                                    ))}
                                </select>
                            )}

                            {!isSellingAgunan ? (
                                <>
                                    <label>Nama Item / Produk</label>
                                    <input value={form.item_name} onChange={e => setForm({...form, item_name: e.target.value})} placeholder="Contoh: Pupuk Organik" required />
                                </>
                            ) : (
                                <>
                                    <label>Nama Item (Otomatis)</label>
                                    <input value={form.item_name} readOnly disabled style={{background: 'rgba(255,255,255,0.05)', color: '#aaa'}} />
                                </>
                            )}
                        </div>
                        
                        <div className="form-group">
                            <label>Atribut / Kategori</label>
                            <div className="category-tags">
                                {availableAttributes.map(cat => (<span key={cat} className={`tag-choice ${form.categories.includes(cat) ? 'active' : ''}`} onClick={() => toggleCategory(cat)}>{cat}</span>))}
                            </div>
                        </div>

                        <div className="id-logic-grid">
                            <div className="form-group">
                                <label>Qty</label>
                                <input type="number" value={form.quantity} onChange={e => setForm({...form, quantity: e.target.value})} required />
                            </div>
                            <CurrencyInput label="Harga" value={form.price} onChange={(val) => setForm({...form, price: val})} />
                        </div>
                        
                        <div className="preview-box success-text" style={{display:'flex', justifyContent:'space-between'}}>
                            <span>Total Bayar:</span>
                            <strong>Rp {formTotal.toLocaleString('id-ID')}</strong>
                        </div>

                        <button type="submit" className="submit-btn success-bg" style={{marginTop:'1rem'}}>Simpan Transaksi</button>
                    </form>
                </div>

                <div className="list-section">
                    <div className="list-header" style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom: '1rem', gap:'1rem'}}>
                        <div className="search-box sales-search-list" style={{flex: 1, position:'relative'}}>
                            <span className="search-icon" style={{position:'absolute', left:'15px', top:'50%', transform:'translateY(-50%)'}}>🔍</span>
                            <input type="text" placeholder="Cari Berdasarkan Nama Pembeli atau Nama Item..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{width:'100%', paddingLeft:'45px', borderRadius: '12px'}} />
                        </div>
                    </div>
                    <div className="table-wrapper-small" style={{height: '600px', overflowY: 'auto'}}>
                        <table className="excel-styled-table">
                            <thead>
                                <tr>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}} width="50">No</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}}>Tanggal & Pembeli</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}}>Item / Qty</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}}>Harga Satuan</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}}>Total Bayar</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSales.length === 0 ? (
                                    <tr><td colSpan="6" align="center">Data tidak ditemukan.</td></tr>
                                ) : (
                                    filteredSales.map((s, idx) => (
                                        <tr key={s._id} className="row-hover" onContextMenu={(e) => handleContextMenu(e, s)} onDoubleClick={() => setEditModal({ visible: true, item: s })} style={{cursor: 'pointer'}} title="Klik Kanan: Menu, Double Klik: Detail">
                                            <td className="cell-center" style={{fontWeight:'bold', color: '#64748b'}}>{s.seq || idx + 1}</td>
                                            <td>
                                                <div style={{fontWeight:'bold'}}>{s.date}</div>
                                                <div style={{fontSize:'0.85rem', color:'#64748b'}}>👤 {s.buyer_name || '-'}</div>
                                            </td>
                                            <td>
                                                <div style={{fontSize:'0.95rem'}}>{s.item_name}</div>
                                                <div className="mini-tag" style={{display:'inline-block', marginTop:'4px'}}>{s.quantity} Unit</div>
                                                {s.categories && s.categories.length > 0 && (
                                                    <div style={{marginTop:'4px', display:'flex', gap:'4px', flexWrap:'wrap'}}>
                                                        {s.categories.map(c => <span key={c} className="mini-tag" style={{background:'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)'}}>{c}</span>)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="amount">Rp {Number(s.price || 0).toLocaleString('id-ID')}</td>
                                            <td className="amount success-text highlight" style={{fontSize:'1.1rem'}}>Rp {Number(s.total || 0).toLocaleString('id-ID')}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default SalesPage;
