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
const DEFAULT_ATTRIBUTES = ['Bibit', 'Pakan', 'Obat', 'Alat', 'ATK', 'Operasional'];

function PurchasePage() {
    const [purchases, setPurchases] = useState([]);
    const [loading, setLoading] = useState(false);
    
    // Filter State
    const [activeCategoryFilter, setActiveCategoryFilter] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');

    // Attributes State
    const [dbAttributes, setDbAttributes] = useState([]);
    const [showAttrManager, setShowAttrManager] = useState(false);
    const [newAttrInput, setNewAttrInput] = useState('');
    const [isSavingBtn, setIsSavingBtn] = useState(false);

    const [form, setForm] = useState({ 
        date: new Date().toISOString().split('T')[0], 
        item_name: '', 
        quantity: '', 
        price: '', 
        discount: '', 
        description: '',
        categories: []
    });

    const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, item: null });
    const [editModal, setEditModal] = useState({ visible: false, item: null });
    
    // AI Modal State
    const [aiModal, setAiModal] = useState({ visible: false, result: '', loading: false });

    useEffect(() => {
        fetchPurchases();
        fetchAttributes();
    }, []);

    const fetchPurchases = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/expenses`);
            const data = res.data.filter(e => e.category === 'Belanja');
            setPurchases(data);
        } catch (e) { console.error(e); } finally { setLoading(false); }
    };

    const fetchAttributes = async () => {
        try {
            const res = await axios.get(`${API_URL}/purchase-categories`);
            setDbAttributes(res.data);
        } catch (e) { console.error(e); }
    };

    const handleAddAttribute = async () => {
        if(!newAttrInput.trim()) return;
        try { await axios.post(`${API_URL}/purchase-categories`, { name: newAttrInput }); setNewAttrInput(''); fetchAttributes(); } catch (e) {}
    };
    
    const handleDeleteAttribute = async (id) => {
        if(!window.confirm('Hapus kategori?')) return;
        try { await axios.delete(`${API_URL}/purchase-categories/${id}`); fetchAttributes(); } catch (e) {}
    };

    const availableAttributes = [
        ...DEFAULT_ATTRIBUTES,
        ...dbAttributes.map(a => a.name)
    ].filter((v, i, a) => a.indexOf(v) === i);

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

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSavingBtn) return;
        setIsSavingBtn(true);
        try {
            const qty = Number(form.quantity) || 0;
            const price = Number(form.price) || 0;
            const discount = Number(form.discount) || 0;
            const amount = Math.max(0, (qty * price) - discount);

            // Double Check Duplicate
            const isDuplicate = purchases.some(p => 
                p.date === form.date && 
                p.item_name === form.item_name && 
                p.amount === amount
            );
            if (isDuplicate) {
                if (!window.confirm('⚠️ Data serupa terdeteksi! Lanjutkan simpan transaksi belanja?')) {
                    setIsSavingBtn(false);
                    return;
                }
            }

            await axios.post(`${API_URL}/expenses`, { 
                ...form, 
                category: 'Belanja',
                amount,
                discount
            });
            setForm({ date: form.date, item_name: '', quantity: '', price: '', discount: '', description: '', categories: [] });
            await fetchPurchases();
            alert('✅ Belanja tersimpan!');
        } catch (e) { 
            if (e.response && e.response.status === 409) {
                alert('⚠️ Gagal: Transaksi duplikat terdeteksi oleh server.');
            } else {
                alert('Gagal menyimpan: ' + (e.response?.data?.error || e.message)); 
            }
        } finally {
            setIsSavingBtn(false);
        }
    };

    const handleContextMenu = (e, item) => {
        e.preventDefault();
        e.stopPropagation();
        
        let x = e.clientX;
        let y = e.clientY;
        if (x + 150 > window.innerWidth) x -= 150;
        if (y + 100 > window.innerHeight) y -= 100;

        setContextMenu({ visible: true, x, y, item });
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Hapus belanja ini?')) return;
        try {
            await axios.delete(`${API_URL}/expenses/${id}`);
            setContextMenu({ visible: false, item: null }); 
            fetchPurchases();
        } catch (e) { alert('Gagal'); }
    };

    const handleDuplicate = (item) => {
        setForm({ 
            date: item.date ? item.date.split('T')[0] : new Date().toISOString().split('T')[0],
            item_name: `${item.item_name} (Copy)`,
            quantity: item.quantity,
            price: item.price,
            discount: item.discount || '',
            description: item.description,
            categories: item.categories || []
        });
        setContextMenu({ visible: false, item: null }); 
        window.scrollTo({ top: 0, behavior: 'smooth' });
        alert('Data disalin ke form input.');
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            const qty = Number(editModal.item.quantity) || 0;
            const price = Number(editModal.item.price) || 0;
            const discount = Number(editModal.item.discount) || 0;
            const amount = Math.max(0, (qty * price) - discount);

            await axios.put(`${API_URL}/expenses/${editModal.item._id}`, { ...editModal.item, amount, discount });
            setEditModal({ visible: false, item: null });
            fetchPurchases();
        } catch (e) { alert('Gagal update'); }
    };

    // AI Analysis Logic
    const handleAnalyzePurchases = async () => {
        setAiModal({ visible: true, loading: true, result: '' });
        try {
            const res = await axios.post(`${API_URL}/ai/analyze`, {
                data: filteredPurchases.slice(0, 50),
                context: `Analisis data belanja unit usaha. Identifikasi barang yang paling sering dibeli (restock), tren harga, supplier utama, dan saran efisiensi pengadaan.`
            });
            setAiModal({ visible: true, loading: false, result: res.data.analysis });
        } catch (e) {
            setAiModal({ visible: true, loading: false, result: '❌ Gagal melakukan analisis AI. Pastikan server terhubung.' });
        }
    };

    // Filter Logic
    const filteredPurchases = purchases.filter(p => {
        const matchesCategory = activeCategoryFilter ? (p.categories && p.categories.includes(activeCategoryFilter)) : true;
        const searchLower = searchQuery.toLowerCase();
        const matchesSearch = 
            (p.item_name && p.item_name.toLowerCase().includes(searchLower)) ||
            (p.description && p.description.toLowerCase().includes(searchLower)) ||
            (p.categories && p.categories.some(c => c.toLowerCase().includes(searchLower)));
        return matchesCategory && matchesSearch;
    });

    const totalSpent = filteredPurchases.reduce((a, b) => a + (b.amount || 0), 0);

    // Calculate Form Totals for Preview
    const formSubtotal = (Number(form.quantity) || 0) * (Number(form.price) || 0);
    const formTotal = Math.max(0, formSubtotal - (Number(form.discount) || 0));

    const [settings, setSettings] = useState(null);
    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const res = await axios.get(`${API_URL}/settings`);
                setSettings(res.data);
            } catch (e) { console.error(e); }
        };
        fetchSettings();
    }, []);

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
            doc.setFillColor(44, 62, 80);
            doc.rect(0, 0, 210, 20, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(14);
            doc.text("Laporan Pembelian & Belanja", 105, 12, { align: 'center' });
            startY = 35;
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

        doc.setTextColor(0, 0, 0);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text("Laporan Pembelian & Belanja", 105, startY, { align: 'center' });
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        startY += 10;
        
        doc.text(`Total Belanja: Rp ${totalSpent.toLocaleString('id-ID')}`, 14, startY);
        if(activeCategoryFilter) doc.text(`Kategori: ${activeCategoryFilter}`, 14, startY + 5);
        startY += 10;

        const tableColumn = ["Tanggal", "Supplier", "Barang", "Qty", "Harga", "Diskon", "Total"];
        const tableRows = filteredPurchases.map(p => [
            new Date(p.date).toLocaleDateString('id-ID'),
            p.description || '-',
            p.item_name,
            p.quantity,
            `Rp ${p.price?.toLocaleString('id-ID')}`,
            p.discount ? `Rp ${p.discount.toLocaleString('id-ID')}` : '-',
            `Rp ${p.amount.toLocaleString('id-ID')}`
        ]);

        autoTable(doc, { 
            head: [tableColumn], 
            body: tableRows, 
            startY: startY,
            theme: 'grid',
            headStyles: { fillColor: [44, 62, 80] },
            styles: { fontSize: 8 },
            alternateRowStyles: { fillColor: [240, 240, 240] },
            columnStyles: { 3: { halign: 'center' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } }
        });
        doc.save(`Laporan_Belanja_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
        <div className="glass-panel purchase-panel animate-fadeIn">
            
            {contextMenu.visible && createPortal(
                <>
                    <div style={{position: 'fixed', inset: 0, zIndex: 99998}} onClick={() => setContextMenu({ ...contextMenu, visible: false })} onContextMenu={(e) => { e.preventDefault(); setContextMenu({ ...contextMenu, visible: false }); }} />
                    <div className="custom-context-menu" style={{ position: 'fixed', top: contextMenu.y, left: contextMenu.x, zIndex: 99999 }}>
                        <div className="menu-item" onClick={(e) => { e.stopPropagation(); setEditModal({ visible: true, item: contextMenu.item }); setContextMenu({ ...contextMenu, visible: false }); }}>✏️ Edit Belanja</div>
                        <div className="menu-item" onClick={(e) => { e.stopPropagation(); handleDuplicate(contextMenu.item); }}>📋 Duplikat</div>
                        <div className="menu-item delete" onClick={(e) => { e.stopPropagation(); handleDelete(contextMenu.item._id); }}>🗑️ Hapus</div>
                    </div>
                </>,
                document.body
            )}

            <SmartTip pageId="purchase_stok" title="Edit/Hapus Belanja" message="Klik Kanan pada baris data untuk opsi Edit atau Duplikat." />

            {/* AI MODAL */}
            {aiModal.visible && createPortal(
                <div className="popup-overlay" onClick={() => setAiModal({...aiModal, visible: false})}>
                    <div className="popup-card shadow-xl animate-zoomIn" onClick={e => e.stopPropagation()} style={{maxWidth:'800px', width:'90%'}}>
                        <div className="popup-header" style={{background: 'linear-gradient(135deg, #2c3e50 0%, #4ca1af 100%)', color:'white', padding:'1rem', borderRadius:'12px 12px 0 0'}}>
                            <h2 style={{margin:0, display:'flex', alignItems:'center', gap:'10px'}}>🤖 AI Procurement Insight</h2>
                            <button onClick={() => setAiModal({...aiModal, visible: false})} style={{background:'transparent', border:'none', color:'white', fontSize:'1.5rem', cursor:'pointer'}}>×</button>
                        </div>
                        <div className="popup-body" style={{padding:'1.5rem', maxHeight:'70vh', overflowY:'auto'}}>
                            {aiModal.loading ? <div className="spinner"></div> : <div className="markdown-content" dangerouslySetInnerHTML={{__html: aiModal.result}} />}
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ATTRIB MANAGER MODAL */}
            {showAttrManager && createPortal(
                <div className="modal-overlay" onClick={()=>setShowAttrManager(false)}>
                     <div className="modal-content card" onClick={e=>e.stopPropagation()} style={{maxWidth: '400px'}}>
                        <h3>⚙️ Kelola Atribut (Kategori)</h3>
                        <div style={{display:'flex', gap:'0.5rem', marginBottom:'1rem'}}>
                            <input value={newAttrInput} onChange={e => setNewAttrInput(e.target.value)} placeholder="Nama Kategori..." className="std-input" />
                            <button onClick={handleAddAttribute} className="small-btn success-bg">+</button>
                        </div>
                        <ul className="attr-list">
                            {dbAttributes.map(a => (<li key={a._id} style={{display:'flex', justifyContent:'space-between', padding:'0.5rem', borderBottom:'1px solid #eee'}}>{a.name} <button onClick={() => handleDeleteAttribute(a._id)} className="text-red">x</button></li>))}
                        </ul>
                        <button onClick={() => setShowAttrManager(false)} className="close-btn-big">Tutup</button>
                     </div>
                </div>,
                document.body
            )}

            {/* EDIT MODAL */}
            {editModal.visible && createPortal(
                <div className="modal-overlay" onClick={() => setEditModal({visible: false, item: null})}>
                    <div className="modal-content card animate-zoomIn" onClick={e => e.stopPropagation()}>
                        <h3>✏️ Edit Belanja</h3>
                        <form onSubmit={handleEditSave} className="smart-form">
                            <div className="form-group"><label>Tanggal</label><input type="date" value={editModal.item.date} onChange={e => setEditModal({...editModal, item: {...editModal.item, date: e.target.value}})} /></div>
                            <div className="form-group"><label>Barang</label><input value={editModal.item.item_name} onChange={e => setEditModal({...editModal, item: {...editModal.item, item_name: e.target.value}})} /></div>
                            
                            <div className="form-group">
                                <label>Atribut Produk</label>
                                <div className="category-tags">
                                    {availableAttributes.map(cat => (
                                        <span key={cat} className={`tag-choice ${editModal.item.categories?.includes(cat) ? 'active' : ''}`} onClick={() => toggleEditCategory(cat)}>{cat}</span>
                                    ))}
                                </div>
                            </div>

                            <div className="id-logic-grid">
                                <div className="form-group"><label>Qty</label><input type="number" value={editModal.item.quantity} onChange={e => setEditModal({...editModal, item: {...editModal.item, quantity: e.target.value}})} /></div>
                                <CurrencyInput label="Harga" value={editModal.item.price} onChange={(val) => setEditModal({...editModal, item: {...editModal.item, price: val}})} />
                            </div>
                            <CurrencyInput label="Diskon (Rp)" value={editModal.item.discount} onChange={(val) => setEditModal({...editModal, item: {...editModal.item, discount: val}})} />
                            <div className="form-group"><label>Supplier</label><input value={editModal.item.description} onChange={e => setEditModal({...editModal, item: {...editModal.item, description: e.target.value}})} /></div>
                            
                            <div className="modal-actions">
                                <button type="submit" className="submit-btn blue-bg">Update</button>
                                <button type="button" className="secondary-btn" onClick={() => setEditModal({visible: false, item: null})}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            <header className="panel-header">
                <div>
                    <h1>🛒 Belanja & Stok</h1>
                    <div className="filter-nav">
                        <span className={`filter-pill ${activeCategoryFilter === null ? 'active' : ''}`} onClick={() => setActiveCategoryFilter(null)}>Semua</span>
                        {availableAttributes.map(cat => (<span key={cat} className={`filter-pill ${activeCategoryFilter === cat ? 'active' : ''}`} onClick={() => setActiveCategoryFilter(cat)}>{cat}</span>))}
                        <button className="settings-icon-btn" onClick={() => setShowAttrManager(true)}>⚙️</button>
                    </div>
                </div>
                <div className="header-stats">
                    <button className="analyze-btn-small" onClick={handleAnalyzePurchases} title="Analisis Pengadaan" style={{marginRight:'10px', background:'#8e44ad'}}>🤖 AI</button>
                    <button className="export-btn-small" onClick={() => handleExportPDF(null)} style={{marginRight:'10px', background:'#2980b9'}}>📥 PDF</button>
                    <div className="stat-badge blue-glow">
                        <span className="label">Total Belanja</span>
                        <span className="value">Rp {totalSpent.toLocaleString('id-ID')}</span>
                    </div>
                </div>
            </header>

            <div className="member-layout">
                <div className="form-section card">
                    <h3>Input Belanja Baru</h3>
                    <form onSubmit={handleSubmit} className="smart-form">
                        <div className="form-group"><label>Tanggal</label><input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} required /></div>
                        
                        <div className="form-group"><label>Supplier / Toko</label><input placeholder="Nama Supplier..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
                        <div className="form-group"><label>Nama Barang</label><input placeholder="Contoh: ATK, Sembako..." value={form.item_name} onChange={e => setForm({...form, item_name: e.target.value})} required /></div>
                        
                        <div className="form-group">
                            <label>Atribut / Kategori</label>
                            <div className="category-tags">
                                {availableAttributes.map(cat => (<span key={cat} className={`tag-choice ${form.categories.includes(cat) ? 'active' : ''}`} onClick={() => toggleCategory(cat)}>{cat}</span>))}
                            </div>
                        </div>

                        <div className="id-logic-grid">
                            <div className="form-group"><label>Qty</label><input type="number" placeholder="0" value={form.quantity} onChange={e => setForm({...form, quantity: e.target.value})} required /></div>
                            <CurrencyInput label="Harga Satuan" placeholder="0" value={form.price} onChange={(val) => setForm({...form, price: val})} />
                        </div>

                        <CurrencyInput label="Diskon (Opsional)" placeholder="0" value={form.discount} onChange={(val) => setForm({...form, discount: val})} />

                        {/* Live Total Preview */}
                        <div style={{background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '8px', margin: '10px 0', border: '1px solid rgba(255,255,255,0.1)'}}>
                            <div style={{display:'flex', justifyContent:'space-between', fontSize:'0.9rem', marginBottom:'5px'}}>
                                <span>Subtotal:</span>
                                <span>{formSubtotal.toLocaleString('id-ID')}</span>
                            </div>
                            <div style={{display:'flex', justifyContent:'space-between', fontSize:'0.9rem', marginBottom:'5px', color:'var(--danger)'}}>
                                <span>Diskon:</span>
                                <span>- {Number(form.discount || 0).toLocaleString('id-ID')}</span>
                            </div>
                            <div style={{display:'flex', justifyContent:'space-between', fontSize:'1.1rem', fontWeight:'bold', borderTop:'1px dashed #555', paddingTop:'5px'}}>
                                <span>Total Bayar:</span>
                                <span className={formTotal > 0 ? 'success-text' : ''}>Rp {formTotal.toLocaleString('id-ID')}</span>
                            </div>
                        </div>

                        <button type="submit" className="submit-btn blue-bg" disabled={isSavingBtn} style={{ opacity: isSavingBtn ? 0.7 : 1 }}>
                            {isSavingBtn ? '🛒 Memproses...' : '🛒 Simpan Belanja'}
                        </button>
                    </form>
                </div>

                <div className="list-section">
                    <h3>Riwayat Belanja</h3>
                    <div style={{marginBottom:'10px'}}>
                        <input className="std-input" placeholder="🔍 Cari Barang / Supplier / Kategori..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                    </div>
                    <div className="table-wrapper-small" style={{maxHeight:'600px', overflowY:'auto'}}>
                        <table className="excel-styled-table">
                            <thead>
                                <tr>
                                    <th style={{position:'sticky', top:0}}>Tgl</th>
                                    <th style={{position:'sticky', top:0}}>Barang</th>
                                    <th style={{position:'sticky', top:0}}>Qty & Harga</th>
                                    <th style={{position:'sticky', top:0}}>Diskon</th>
                                    <th style={{position:'sticky', top:0}}>Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredPurchases.length === 0 ? <tr><td colSpan="5" align="center">Data tidak ditemukan.</td></tr> : filteredPurchases.map(p => (
                                    <tr key={p._id} onContextMenu={(e) => handleContextMenu(e, p)} className="row-hover" style={{cursor: 'pointer'}}>
                                        <td>{new Date(p.date).toLocaleDateString('id-ID')}</td>
                                        <td>
                                            <strong>{p.item_name}</strong>
                                            {p.description && <div style={{fontSize:'0.8rem', color:'#aaa'}}>{p.description}</div>}
                                            {p.categories && p.categories.length > 0 && (
                                                <div style={{marginTop:'4px'}}>
                                                    {p.categories.map(c => <span key={c} className="mini-tag">{c}</span>)}
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            {p.quantity} x {p.price?.toLocaleString('id-ID')}
                                        </td>
                                        <td className="risk-text">
                                            {p.discount ? `- ${p.discount.toLocaleString('id-ID')}` : '-'}
                                        </td>
                                        <td className="amount" style={{fontWeight:'bold'}}>
                                            Rp {p.amount?.toLocaleString('id-ID')}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default PurchasePage;
