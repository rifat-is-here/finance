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

function OperationalExpensePage() {
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(false);
    
    // Filters & Search
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedYear, setSelectedYear] = useState('All');
    const [selectedMonth, setSelectedMonth] = useState('All');
    
    // Attributes
    const [dbAttributes, setDbAttributes] = useState([]);
    const [showAttrManager, setShowAttrManager] = useState(false);
    const [newAttrInput, setNewAttrInput] = useState('');
    const [activeCategoryFilter, setActiveCategoryFilter] = useState(null);
    const [settings, setSettings] = useState(null);

    const [form, setForm] = useState({ 
        seq: '',
        date: new Date().toISOString().split('T')[0], 
        ref: '',
        item_name: '', 
        amount: '', 
        description: '',
        categories: [],
        row_color: '#ffffff'
    });

    const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, item: null });
    const [editModal, setEditModal] = useState({ visible: false, item: null });

    useEffect(() => {
        fetchExpenses();
        fetchAttributes();
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await axios.get(`${API_URL}/settings`);
            setSettings(res.data);
        } catch (e) { console.error(e); }
    };

    const fetchExpenses = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/expenses`);
            const data = res.data.filter(e => e.category === 'Biaya');
            setExpenses(data);
        } catch (e) { console.error(e); } finally { setLoading(false); }
    };

    const fetchAttributes = async () => {
        try {
            const res = await axios.get(`${API_URL}/op-expense-categories`);
            setDbAttributes(res.data);
        } catch (e) { console.error(e); }
    };

    const handleAddAttribute = async () => {
        if(!newAttrInput.trim()) return;
        try { 
            await axios.post(`${API_URL}/op-expense-categories`, { name: newAttrInput }); 
            setNewAttrInput(''); 
            fetchAttributes(); 
        } catch (e) { alert(`Gagal: ${e.message}`); }
    };

    const handleDeleteAttribute = async (id) => {
        if(!window.confirm('Hapus kategori?')) return;
        try { await axios.delete(`${API_URL}/op-expense-categories/${id}`); fetchAttributes(); } catch (e) {}
    };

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
        try {
            await axios.post(`${API_URL}/expenses`, { ...form, category: 'Biaya' });
            setForm({ seq: '', date: new Date().toISOString().split('T')[0], ref: '', item_name: '', amount: '', description: '', categories: [], row_color: '#ffffff' });
            fetchExpenses();
            alert('✅ Biaya tersimpan!');
        } catch (e) { alert('Gagal simpan biaya'); }
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            await axios.put(`${API_URL}/expenses/${editModal.item._id}`, editModal.item);
            setEditModal({ visible: false, item: null });
            fetchExpenses();
        } catch (e) { alert('Gagal update'); }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Hapus data biaya ini?')) return;
        try {
            await axios.delete(`${API_URL}/expenses/${id}`);
            fetchExpenses();
            setContextMenu({ visible: false, item: null });
        } catch (e) { alert('Gagal'); }
    };

    const handleDuplicate = (item) => {
        setForm({ 
            seq: '',
            date: new Date().toISOString().split('T')[0],
            ref: item.ref || '',
            item_name: `${item.item_name} (Copy)`,
            amount: item.amount,
            description: item.description,
            categories: item.categories || [],
            row_color: item.row_color || '#ffffff'
        });
        setContextMenu({ visible: false, item: null });
        window.scrollTo({ top: 0, behavior: 'smooth' });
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

    // Filter Logic
    const years = Array.from({length: 23}, (_, i) => String(2032 - i)); // 2032 to 2010
    const months = [
        { val: '01', name: 'Januari' }, { val: '02', name: 'Februari' }, { val: '03', name: 'Maret' },
        { val: '04', name: 'April' }, { val: '05', name: 'Mei' }, { val: '06', name: 'Juni' },
        { val: '07', name: 'Juli' }, { val: '08', name: 'Agustus' }, { val: '09', name: 'September' },
        { val: '10', name: 'Oktober' }, { val: '11', name: 'November' }, { val: '12', name: 'Desember' }
    ];

    const filteredExpenses = expenses.filter(e => {
        if (!e.date) return false;
        // Year & Month Filter
        if (selectedYear !== 'All' && e.date.substring(0, 4) !== selectedYear) return false;
        if (selectedMonth !== 'All' && e.date.substring(5, 7) !== selectedMonth) return false;
        
        // Category Filter
        if (activeCategoryFilter && (!e.categories || !e.categories.includes(activeCategoryFilter))) return false;
        
        // Search Filter
        if (searchQuery) {
            const low = searchQuery.toLowerCase();
            const matches = 
                (e.item_name && e.item_name.toLowerCase().includes(low)) ||
                (e.ref && e.ref.toLowerCase().includes(low)) ||
                (e.description && e.description.toLowerCase().includes(low)) ||
                (e.categories && e.categories.some(c => c.toLowerCase().includes(low)));
            if (!matches) return false;
        }

        return true;
    });

    const totalBiaya = filteredExpenses.reduce((a, b) => a + (b.amount || 0), 0);

    // Convert hex to [r,g,b]
    const hexToRgb = (hex) => {
        if(!hex || hex.toLowerCase() === '#ffffff') return null;
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)] : null;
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
            doc.setFillColor(231, 76, 60);
            doc.rect(0, 0, 210, 20, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(14);
            doc.text("Laporan Biaya Operasional", 105, 12, { align: 'center' });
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
        doc.text("Laporan Biaya Operasional", 105, startY, { align: 'center' });
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        startY += 10;
        
        doc.text(`Total Biaya: Rp ${totalBiaya.toLocaleString('id-ID')}`, 14, startY);
        
        let filterText = [];
        if(selectedYear !== 'All') filterText.push(`Tahun: ${selectedYear}`);
        if(selectedMonth !== 'All') filterText.push(`Bulan: ${months.find(m=>m.val===selectedMonth)?.name}`);
        if(activeCategoryFilter) filterText.push(`Kategori: ${activeCategoryFilter}`);
        if(filterText.length > 0) doc.text(filterText.join(', '), 14, startY + 5);
        
        startY += 10;

        const tableColumn = ["No", "Tanggal", "Ref", "Uraian Biaya", "Kategori", "Nominal"];
        const tableRows = filteredExpenses.map((e, idx) => [
            e.seq || idx + 1,
            new Date(e.date).toLocaleDateString('id-ID'),
            e.ref || '-',
            e.item_name,
            (e.categories || []).join(', '),
            `Rp ${e.amount.toLocaleString('id-ID')}`
        ]);

        autoTable(doc, { 
            head: [tableColumn], 
            body: tableRows, 
            startY: startY,
            theme: 'grid',
            headStyles: { fillColor: [44, 62, 80] },
            columnStyles: { 5: { halign: 'right' } },
            didParseCell: function(data) {
                if(data.section === 'body') {
                    const rowIndex = data.row.index;
                    const item = filteredExpenses[rowIndex];
                    if (item && item.row_color && item.row_color.toLowerCase() !== '#ffffff') {
                        const rgb = hexToRgb(item.row_color);
                        if (rgb) {
                            data.cell.styles.fillColor = rgb;
                        }
                    }
                }
            }
        });
        doc.save(`Laporan_Biaya_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    // Helper for contrast in UI
    const isDark = (color) => {
        if(!color) return false;
        const hex = color.replace('#', '');
        const r = parseInt(hex.substr(0, 2), 16);
        const g = parseInt(hex.substr(2, 2), 16);
        const b = parseInt(hex.substr(4, 2), 16);
        return ((r * 299 + g * 587 + b * 114) / 1000) < 128; 
    };

    return (
        <div className="glass-panel expense-panel animate-fadeIn">
            
            {contextMenu.visible && createPortal(
                <>
                    <div style={{position: 'fixed', inset: 0, zIndex: 99998}} onClick={() => setContextMenu({ ...contextMenu, visible: false })} onContextMenu={(e) => { e.preventDefault(); setContextMenu({ ...contextMenu, visible: false }); }} />
                    <div className="custom-context-menu" style={{ position: 'fixed', top: contextMenu.y, left: contextMenu.x, zIndex: 99999 }}>
                        <div className="menu-item" onClick={() => { setEditModal({ visible: true, item: contextMenu.item }); setContextMenu({ ...contextMenu, visible: false }); }}>✏️ Edit Biaya</div>
                        <div className="menu-item" onClick={() => { handleDuplicate(contextMenu.item); }}>📋 Duplikat</div>
                        <div className="menu-item delete" onClick={() => { handleDelete(contextMenu.item._id); }}>🗑️ Hapus</div>
                    </div>
                </>,
                document.body
            )}

            <SmartTip pageId="op_expense" title="Warna & Kategori" message="Atribut untuk mendata Kategori. Warna Opsional untuk menandai visual baris." />

            {/* ATTR MANAGER */}
            {showAttrManager && createPortal(
                <div className="modal-overlay" onClick={()=>setShowAttrManager(false)}>
                     <div className="modal-content card" onClick={e=>e.stopPropagation()} style={{maxWidth: '450px'}}>
                        <h3>⚙️ Kelola Kategori (Atribut)</h3>
                        <div style={{display:'flex', gap:'0.5rem', marginBottom:'1rem', alignItems:'center'}}>
                            <input value={newAttrInput} onChange={e => setNewAttrInput(e.target.value)} placeholder="Nama Kategori Baru..." className="std-input" />
                            <button onClick={handleAddAttribute} className="small-btn success-bg">Tambah</button>
                        </div>
                        <ul className="attr-list">
                            {dbAttributes.length === 0 ? <li style={{color:'#aaa', fontStyle:'italic'}}>Belum ada kategori.</li> : dbAttributes.map(a => (
                                <li key={a._id} style={{display:'flex', justifyContent:'space-between', padding:'0.5rem', borderBottom:'1px solid #eee'}}>
                                    {a.name}
                                    <button onClick={() => handleDeleteAttribute(a._id)} className="text-red">x</button>
                                </li>
                            ))}
                        </ul>
                        <button onClick={() => setShowAttrManager(false)} className="close-btn-big">Tutup</button>
                     </div>
                </div>,
                document.body
            )}

            {editModal.visible && createPortal(
                <div className="modal-overlay" onClick={() => setEditModal({visible: false, item: null})}>
                    <div className="modal-content card animate-zoomIn" onClick={(e) => e.stopPropagation()}>
                        <h3>✏️ Edit Biaya Operasional</h3>
                        <form onSubmit={handleEditSave} className="smart-form">
                            <div className="form-group"><label>Tanggal</label><input type="date" value={editModal.item.date} onChange={e => setEditModal({...editModal, item: {...editModal.item, date: e.target.value}})} /></div>
                            <div className="form-group"><label>Ref</label><input value={editModal.item.ref} onChange={e => setEditModal({...editModal, item: {...editModal.item, ref: e.target.value}})} /></div>
                            <div className="form-group"><label>Jenis Biaya</label><input value={editModal.item.item_name} onChange={e => setEditModal({...editModal, item: {...editModal.item, item_name: e.target.value}})} /></div>
                            
                            <div className="form-group">
                                <label>Kategori</label>
                                <div className="category-tags">
                                    {dbAttributes.map(cat => (
                                        <span 
                                            key={cat._id} 
                                            className={`tag-choice ${editModal.item.categories?.includes(cat.name) ? 'active' : ''}`} 
                                            onClick={() => toggleEditCategory(cat.name)}
                                        >
                                            {cat.name}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Warna Penanda Baris</label>
                                <div style={{display:'flex', gap:'10px', alignItems:'center'}}>
                                    <input type="color" value={editModal.item.row_color || '#ffffff'} onChange={e => setEditModal({...editModal, item: {...editModal.item, row_color: e.target.value}})} style={{height:'40px', width:'60px', padding:0, border:'none', cursor:'pointer'}} />
                                    <button type="button" className="small-btn" onClick={() => setEditModal({...editModal, item: {...editModal.item, row_color: '#ffffff'}})}>Reset</button>
                                </div>
                            </div>
                            
                            <CurrencyInput label="Nominal" value={editModal.item.amount} onChange={(val) => setEditModal({...editModal, item: {...editModal.item, amount: val}})} />
                            <div className="modal-actions">
                                <button type="submit" className="submit-btn risk-bg">Update</button>
                                <button type="button" className="secondary-btn" onClick={() => setEditModal({visible: false, item: null})}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            <header className="panel-header">
                <div>
                    <h1>🏢 Biaya Operasional</h1>
                    <div className="filter-nav">
                        <span className={`filter-pill ${activeCategoryFilter === null ? 'active' : ''}`} onClick={() => setActiveCategoryFilter(null)}>Semua Kategori</span>
                        {dbAttributes.map(cat => (
                            <span 
                                key={cat._id} 
                                className={`filter-pill ${activeCategoryFilter === cat.name ? 'active' : ''}`} 
                                onClick={() => setActiveCategoryFilter(cat.name)}
                            >
                                {cat.name}
                            </span>
                        ))}
                        <button className="settings-icon-btn" onClick={() => setShowAttrManager(true)}>⚙️ Kategori</button>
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
                    <button className="export-btn-small" onClick={() => handleExportPDF(null)} style={{background:'#e74c3c'}}>📥 PDF</button>
                </div>
            </header>

            <div className="member-layout">
                <div className="form-section card">
                    <h3>Input Biaya Baru</h3>
                    <form onSubmit={handleSubmit} className="smart-form">
                        <div style={{display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem'}}>
                            <div className="form-group"><label>Nomor (Auto)</label><input type="number" placeholder="Auto" value={form.seq} onChange={e => setForm({...form, seq: e.target.value})} /></div>
                            <div className="form-group"><label>Tanggal</label><input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} required /></div>
                        </div>
                        <div className="form-group"><label>Ref</label><input placeholder="Kode Ref..." value={form.ref} onChange={e => setForm({...form, ref: e.target.value})} /></div>
                        <div className="form-group"><label>Jenis Biaya</label><input placeholder="Contoh: Listrik, Gaji" value={form.item_name} onChange={e => setForm({...form, item_name: e.target.value})} required /></div>
                        
                        <div className="form-group">
                            <label>Kategori (Atribut)</label>
                            <div className="category-tags">
                                {dbAttributes.length === 0 && <small style={{color:'#aaa'}}>Belum ada kategori. Klik ⚙️ di atas.</small>}
                                {dbAttributes.map(cat => (
                                    <span 
                                        key={cat._id} 
                                        className={`tag-choice ${form.categories.includes(cat.name) ? 'active' : ''}`} 
                                        onClick={() => toggleCategory(cat.name)}
                                    >
                                        {cat.name}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Warna Penanda Baris (Opsional)</label>
                            <div style={{display:'flex', alignItems:'center', gap:'1rem'}}>
                                <input type="color" value={form.row_color} onChange={e => setForm({...form, row_color: e.target.value})} style={{height:'40px', width:'80px', border:'none', cursor:'pointer'}} title="Klik untuk pilih warna baris" />
                                <span style={{fontSize:'0.9rem', color:'#666'}}>Baris tabel akan diwarnai sesuai pilihan.</span>
                            </div>
                        </div>

                        <CurrencyInput label="Nominal" placeholder="0" value={form.amount} onChange={(val) => setForm({...form, amount: val})} />
                        <button type="submit" className="submit-btn risk-bg">💾 Simpan Biaya</button>
                    </form>
                </div>

                <div className="table-section card">
                     {/* SEARCH MOVED HERE */}
                     <div style={{marginBottom:'1rem', display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                        <h3>Riwayat Biaya</h3>
                        <div className="search-box">
                            <span className="search-icon">🔍</span>
                            <input type="text" placeholder="Cari Data..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                        </div>
                    </div>

                    <div className="table-wrapper">
                        <table className="excel-styled-table">
                            <thead>
                                <tr>
                                    <th>No</th>
                                    <th>Ref</th>
                                    <th>Tanggal</th>
                                    <th>Uraian</th>
                                    <th>Kategori</th>
                                    <th>Nominal</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredExpenses.length === 0 ? <tr><td colSpan="6" align="center">Data kosong.</td></tr> : filteredExpenses.map((expense, idx) => {
                                    const bgColor = expense.row_color && expense.row_color.toLowerCase() !== '#ffffff' ? expense.row_color : 'transparent';
                                    const textColor = isDark(bgColor) ? 'white' : 'inherit';
                                    
                                    return (
                                        <tr 
                                            key={expense._id}
                                            onContextMenu={(e) => handleContextMenu(e, expense)}
                                            style={{cursor: 'pointer', backgroundColor: bgColor, color: textColor}}
                                        >
                                            <td style={{color: textColor}}>{expense.seq || idx + 1}</td>
                                            <td style={{color: textColor}}>{expense.ref || '-'}</td>
                                            <td style={{color: textColor}}>{new Date(expense.date).toLocaleDateString('id-ID')}</td>
                                            <td style={{color: textColor}}>
                                                <strong style={{fontWeight:'500'}}>{expense.item_name}</strong>
                                            </td>
                                            <td style={{color: textColor}}>
                                                {(expense.categories || []).join(', ')}
                                            </td>
                                            <td className="amount" style={{color: textColor === 'white' ? 'white' : undefined, fontWeight:'bold', textAlign:'right'}}>
                                                Rp {expense.amount.toLocaleString('id-ID')}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default OperationalExpensePage;
