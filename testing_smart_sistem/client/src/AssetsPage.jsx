import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';
import CurrencyInput from './CurrencyInput'; // Added
import jsPDF from 'jspdf';
import { createPortal } from 'react-dom';
import 'jspdf-autotable';
import PDFExportModal from './PDFExportModal';

const API_URL = 'http://localhost:4000/api';

function AssetsPage({ onNavigate }) {
    const [agunan, setAgunan] = useState([]);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(false);
    
    // Filter State
    const [selectedYear, setSelectedYear] = useState('2023');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedMonth, setSelectedMonth] = useState('');
    const [showPDFModal, setShowPDFModal] = useState(false);
    
    const [form, setForm] = useState({
        memberId: '', memberName: '', assetType: 'Sertifikat', description: '',
        marketValue: 0, assetValue: 0, voluntarySavingsValue: 0,
        admin_fee: 0, interest_rate: 0, installment_count: 0,
        applicationDate: new Date().toISOString().split('T')[0],
        date: new Date().toISOString().split('T')[0]
    });

    const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, item: null });
    const [editModal, setEditModal] = useState({ visible: false, item: null });
    const [paymentModal, setPaymentModal] = useState({ visible: false, item: null, amount: 0, date: new Date().toISOString().split('T')[0] });

    useEffect(() => {
        fetchData();
        fetchMembers();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/agunan`);
            setAgunan(res.data);
        } catch (e) { console.error('Error loading agunan', e); }
        finally { setLoading(false); }
    };

    const fetchMembers = async () => {
        try {
            const res = await axios.get(`${API_URL}/members`);
            setMembers(res.data);
        } catch (e) { console.error(e); }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const mem = members.find(m => m.nomor_anggota_string === form.memberId);
            const payload = { 
                ...form, 
                memberName: mem ? mem.nama_lengkap : '',
                market_value: form.marketValue // Fix implicit casing drop
            };
            await axios.post(`${API_URL}/agunan`, payload);
            fetchData();
            alert('Agunan berhasil disimpan');
        } catch (e) { alert('Gagal simpan'); }
    };
    
    // Helper Data
    const months = [
        {name: 'Januari', val: '01'}, {name: 'Februari', val: '02'}, {name: 'Maret', val: '03'},
        {name: 'April', val: '04'}, {name: 'Mei', val: '05'}, {name: 'Juni', val: '06'},
        {name: 'Juli', val: '07'}, {name: 'Agustus', val: '08'}, {name: 'September', val: '09'},
        {name: 'Oktober', val: '10'}, {name: 'November', val: '11'}, {name: 'Desember', val: '12'}
    ];
    
    const years = ['2020', '2021', '2022', '2023', '2024', '2025', '2026'];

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
        if (!window.confirm('⚠️ Hapus data agunan ini secara permanen?')) return;
        try {
            await axios.delete(`${API_URL}/agunan/${id}`);
            setContextMenu({ visible: false, item: null }); 
            fetchData();
        } catch (e) { alert('Gagal menghapus'); }
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            await axios.put(`${API_URL}/agunan/${editModal.item._id}`, editModal.item);
            setEditModal({ visible: false, item: null });
            fetchData();
            alert('✅ Agunan berhasil diperbarui');
        } catch (e) { alert('Gagal update agunan'); }
    };
    
    const handlePaymentSubmit = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.post(`${API_URL}/agunan/payment`, {
                agunanId: paymentModal.item._id,
                paymentAmount: paymentModal.amount,
                paymentDate: paymentModal.date
            });
            setPaymentModal({ visible: false, item: null, amount: 0, date: new Date().toISOString().split('T')[0] });
            fetchData();
            alert(`✅ Pembayaran berhasil!\nCicilan Pokok: Rp ${res.data.cicilan.toLocaleString('id-ID')}\nMasuk Sukarela (Susuk): Rp ${res.data.surplus.toLocaleString('id-ID')}`);
        } catch (e) { alert(e.response?.data?.error || 'Gagal memproses pembayaran'); }
    };
    
    const toggleStatus = async (item) => {
        const newStatus = item.status === 'Tertebus' ? 'Stored' : 'Tertebus';
        try {
            const updatePayload = { ...item, status: newStatus };
            
            if (newStatus === 'Tertebus') {
                const today = new Date().toISOString().split('T')[0];
                const nilaiPenebusan = Number(item.assetValue) + Number(item.admin_fee||0) + (Number(item.assetValue) * (Number(item.interest_rate||0)/100) * Number(item.installment_count||1));
                const cicilanBulanan = item.installment_count > 0 ? nilaiPenebusan / Number(item.installment_count) : nilaiPenebusan;
                const currentInstallment = item.total_paid ? Math.round(Number(item.total_paid) / cicilanBulanan) : 1;
                
                updatePayload.redemption_date = today;
                updatePayload.redemption_installment = currentInstallment === 0 ? 1 : currentInstallment;
            }

            // Optimistic update
            const updatedList = agunan.map(a => a._id === item._id ? updatePayload : a);
            setAgunan(updatedList);
            
            await axios.put(`${API_URL}/agunan/${item._id}`, updatePayload);
        } catch (e) {
            console.error(e);
            fetchData(); // Revert on error
            alert('Gagal update status');
        }
    };

    const handleSeize = async (item) => {
        const totalPenebusan = item.assetValue + (item.admin_fee || 0) + (item.assetValue * ((item.interest_rate || 0)/100) * (item.installment_count || 1));
        const sisaHutang = totalPenebusan - (item.total_paid || 0);
        
        const confirmMsg = `⚠️ PERINGATAN SITA JAMINAN\n\nSisa Hutang Rp ${sisaHutang.toLocaleString('id-ID')} atas nama ${item.memberName} akan dianggap lunas, dan SETELAH disita barang ini otomatis menjadi aset Koperasi (KPT) untuk dijual.\n\nApakah Anda yakin ingin menyita agunan ini?`;
        
        if (!window.confirm(confirmMsg)) return;
        
        try {
            await axios.post(`${API_URL}/agunan/seize`, { agunanId: item._id });
            setContextMenu({ visible: false, item: null }); 
            fetchData();
            alert(`✅ Jaminan berhasil disita dan telah beralih menjadi aset Koperasi KPT.`);
        } catch (e) {
            alert(e.response?.data?.error || 'Gagal menyita jaminan.');
        }
    };

    // Updated Filter Logic
    const filteredAgunan = agunan.filter(item => {
        // Robust Date Check
        const matchesDate = (() => {
            if (selectedYear === 'All') return true;
            
            // Safely get date string
            let dateStr = '';
            try {
                const rawDate = item.application_date || item.date;
                if (!rawDate) return false;
                
                // Convert to string safely
                if (typeof rawDate === 'string') {
                    dateStr = rawDate;
                } else if (rawDate instanceof Date) {
                    dateStr = rawDate.toISOString();
                } else {
                    dateStr = String(rawDate);
                }
            } catch (err) {
                console.error('Date conversion error:', err);
                return false;
            }

            // Check Year
            if (!dateStr.includes(selectedYear)) return false;

            // Check Month
            if (selectedMonth) {
                return dateStr.includes(`-${selectedMonth}-`);
            }
            return true;
        })();

        const matchesSearch = (() => {
            if (!searchTerm) return true;
            const term = searchTerm.toLowerCase();
            return (
                (item.memberName || '').toLowerCase().includes(term) ||
                (item.memberId || '').toLowerCase().includes(term) ||
                (item.description || '').toLowerCase().includes(term) ||
                (item.assetType || '').toLowerCase().includes(term)
            );
        })();

        return matchesDate && matchesSearch;
    });

    const totalTaksiran = filteredAgunan.reduce((acc, curr) => acc + (Number(curr.assetValue) || 0), 0);
    const totalPasar = filteredAgunan.reduce((acc, curr) => acc + (Number(curr.market_value) || 0), 0);

    const formatRp = (val) => 'Rp ' + (Number(val) || 0).toLocaleString('id-ID');

    const handleExportPDF = async (letterData) => {
        // ... (keep existing) ...
        try {
            const params = { year: selectedYear, month: selectedMonth };
            if (letterData) {
                params.letterData = JSON.stringify(letterData);
            }
            const res = await axios.get(`${API_URL}/pdf/assets`, { params, responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Laporan_Agunan_${selectedYear}_${selectedMonth||'All'}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
        } catch (e) { alert('Gagal download PDF.'); }
    };
    // ... totals calculation (remains same) ...

    return (
        <div className="glass-panel assets-panel animate-fadeIn">
            
            
            {/* CONTEXT MENU PORTAL */}
            {contextMenu.visible && createPortal(
                <>
                    <div 
                        style={{position: 'fixed', inset: 0, zIndex: 99998, cursor: 'default'}} 
                        onClick={() => setContextMenu({ ...contextMenu, visible: false })}
                        onContextMenu={(e) => { e.preventDefault(); setContextMenu({ ...contextMenu, visible: false }); }}
                    />
                    <div className="custom-context-menu" style={{ position: 'fixed', top: contextMenu.y, left: contextMenu.x, zIndex: 99999 }}>
                        <div className="menu-item" onClick={(e) => { e.stopPropagation(); setPaymentModal({ visible: true, item: contextMenu.item, amount: 0, date: new Date().toISOString().split('T')[0] }); setContextMenu({ ...contextMenu, visible: false }); }}>💵 Bayar Cicilan</div>
                        <div className="menu-item" onClick={(e) => { e.stopPropagation(); setEditModal({ visible: true, item: contextMenu.item }); setContextMenu({ ...contextMenu, visible: false }); }}>✏️ Edit Agunan</div>
                        <div className="menu-item delete" onClick={(e) => { e.stopPropagation(); handleSeize(contextMenu.item); setContextMenu({ ...contextMenu, visible: false }); }}>⚠️ Sita Jaminan</div>
                        <div className="menu-item delete" onClick={(e) => { e.stopPropagation(); handleDelete(contextMenu.item._id); setContextMenu({ ...contextMenu, visible: false }); }}>🗑️ Hapus Agunan</div>
                    </div>
                </>,
                document.body
            )}

            {/* PAYMENT MODAL PORTAL */}
            {paymentModal.visible && createPortal(
                <div className="modal-overlay" onClick={() => setPaymentModal({visible: false, item: null, amount: 0, date: new Date().toISOString().split('T')[0]})}>
                    <div className="modal-content card animate-zoomIn" onClick={e => e.stopPropagation()} style={{maxWidth: '450px'}}>
                        <h3>💵 Bayar Cicilan Agunan</h3>
                        <p style={{marginBottom: '15px', color: '#aaa', fontSize: '0.9rem'}}>
                            Sistem akan otomatis memotong sesuai kewajiban cicilan per bulan. Jika ada uang kembalian (susuk), akan langsung dimasukkan ke <b>Simpanan Sukarela</b> milik {paymentModal.item.memberName}.
                        </p>
                        <form onSubmit={handlePaymentSubmit} className="smart-form">
                            <div className="form-group">
                                <label>Tanggal Pembayaran</label>
                                <input type="date" value={paymentModal.date} onChange={e => setPaymentModal({...paymentModal, date: e.target.value})} required />
                            </div>
                            <CurrencyInput 
                                label="Uang Diterima (Rp)" 
                                value={paymentModal.amount} 
                                onChange={(val) => setPaymentModal({...paymentModal, amount: val})} 
                            />
                            
                            <div className="modal-actions" style={{marginTop: '20px'}}>
                                <button type="submit" className="submit-btn gold-bg">Proses Pembayaran</button>
                                <button type="button" className="secondary-btn" onClick={() => setPaymentModal({visible: false, item: null, amount: 0, date: new Date().toISOString().split('T')[0]})}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* EDIT MODAL PORTAL */}
            {editModal.visible && createPortal(
                <div className="modal-overlay" onClick={() => setEditModal({visible: false, item: null})}>
                    <div className="modal-content card animate-zoomIn" onClick={e => e.stopPropagation()} style={{maxHeight: '90vh', overflowY: 'auto', maxWidth: '600px'}}>
                        <h3>✏️ Edit Data Agunan</h3>
                        <form onSubmit={handleEditSave} className="smart-form">
                            <div className="form-group">
                                <label>Pemilik (Anggota)</label>
                                <input value={editModal.item.memberName} disabled style={{opacity: 0.7}} />
                            </div>
                            
                            <div className="id-logic-grid">
                                <div className="form-group">
                                    <label>Tipe Agunan</label>
                                    <select value={editModal.item.assetType} onChange={e => setEditModal({...editModal, item: {...editModal.item, assetType: e.target.value}})}>
                                        <option value="Sertifikat">Sertifikat Tanah/Rumah</option>
                                        <option value="BPKB">BPKB Kendaraan</option>
                                        <option value="Emas">Logam Mulia / Emas</option>
                                        <option value="Lainnya">Lainnya</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Tgl. Pengajuan</label>
                                    <input type="date" value={editModal.item.application_date ? editModal.item.application_date.split('T')[0] : (editModal.item.date ? editModal.item.date.split('T')[0] : '')} onChange={e => setEditModal({...editModal, item: {...editModal.item, application_date: e.target.value}})} />
                                </div>
                            </div>

                            <CurrencyInput label="Nilai Pasar (Market)" value={editModal.item.market_value} onChange={(val) => setEditModal({...editModal, item: {...editModal.item, market_value: val}})} />

                            <div className="id-logic-grid">
                                <CurrencyInput label="Taksiran System" value={editModal.item.assetValue} onChange={(val) => setEditModal({...editModal, item: {...editModal.item, assetValue: val}})} />
                                <CurrencyInput label="Simp. Sukarela" value={editModal.item.voluntary_savings_value || 0} onChange={(val) => setEditModal({...editModal, item: {...editModal.item, voluntary_savings_value: val}})} />
                            </div>

                            <div className="id-logic-grid" style={{marginTop: '10px', background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '8px'}}>
                                <CurrencyInput label="Biaya Admin" value={editModal.item.admin_fee} onChange={(val) => setEditModal({...editModal, item: {...editModal.item, admin_fee: val}})} />
                                <div className="form-group">
                                    <label>Bunga (%)</label>
                                    <input type="number" className="glass-input" value={editModal.item.interest_rate} onChange={e => setEditModal({...editModal, item: {...editModal.item, interest_rate: e.target.value}})} />
                                </div>
                                <div className="form-group">
                                    <label>Tenor (Bulan)</label>
                                    <input type="number" className="glass-input" value={editModal.item.installment_count} onChange={e => setEditModal({...editModal, item: {...editModal.item, installment_count: e.target.value}})} />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Deskripsi Detail</label>
                                <textarea placeholder="Detail barang jaminan..." value={editModal.item.description} onChange={e => setEditModal({...editModal, item: {...editModal.item, description: e.target.value}})} rows="2"/>
                            </div>
                            
                            <div className="modal-actions">
                                <button type="submit" className="submit-btn blue-bg">Update Agunan</button>
                                <button type="button" className="secondary-btn" onClick={() => setEditModal({visible: false, item: null})}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
            
            {/* Header ... */}
            <header className="panel-header">
                <div>
                    <h1>🏠 Manajemen Agunan & Jaminan</h1>
                    <div className="filter-nav" style={{marginTop:'10px'}}>
                        <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)}>
                            {years.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                        <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}>
                            <option value="">Semua Bulan</option>
                            {months.map(m => <option key={m.val} value={m.val}>{m.name}</option>)}
                        </select>
                    </div>
                    <small>Total Data: {agunan.length}</small>
                </div>
                <div className="header-actions">
                    <button className="download-btn" onClick={() => handleExportPDF(null)} style={{background: 'var(--secondary)', padding: '0.5rem 1rem'}}>
                        📥 Cetak PDF
                    </button>
                </div>
            </header>

            <div className="member-layout">
                {/* Form Section (unchanged) */}
                <div className="form-section card">
                   {/* ... form content ... */}
                   <h3>Registrasi Agunan Baru</h3>
                    <form onSubmit={handleSubmit} className="smart-form">
                        <div className="form-group">
                            <label>Pemilik (Anggota)</label>
                            <select value={form.memberId} onChange={(e) => setForm({...form, memberId: e.target.value})} required>
                                <option value="">-- Pilih Anggota --</option>
                                {members.map(m => (
                                    <option key={m.id} value={m.nomor_anggota_string}>{m.nomor_anggota_string} - {m.nama_lengkap}</option>
                                ))}
                            </select>
                        </div>
                        {/* ... Rest of form ... */}
                        <div className="id-logic-grid">
                            <div className="form-group">
                                <label>Tipe Agunan</label>
                                <select value={form.assetType} onChange={e => setForm({...form, assetType: e.target.value})}>
                                    <option value="Sertifikat">Sertifikat Tanah/Rumah</option>
                                    <option value="BPKB">BPKB Kendaraan</option>
                                    <option value="Emas">Logam Mulia / Emas</option>
                                    <option value="Lainnya">Lainnya</option>
                                </select>
                            </div>
                             <div className="form-group">
                                <label>Tgl. Pengajuan</label>
                                <input type="date" value={form.applicationDate} onChange={e => setForm({...form, applicationDate: e.target.value})} />
                            </div>
                        </div>
                        
                        <CurrencyInput 
                            label="Nilai Pasar (Market)" 
                            value={form.marketValue} 
                            onChange={(val) => setForm({...form, marketValue: val})} 
                        />

                        <div className="id-logic-grid">
                            <CurrencyInput 
                                label="Taksiran System" 
                                value={form.assetValue} 
                                onChange={(val) => setForm({...form, assetValue: val})} 
                            />
                            <CurrencyInput 
                                label="Simp. Sukarela" 
                                value={form.voluntarySavingsValue} 
                                onChange={(val) => setForm({...form, voluntarySavingsValue: val})} 
                            />
                        </div>

                        <div className="id-logic-grid" style={{marginTop: '10px', background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '8px'}}>
                            <CurrencyInput 
                                label="Biaya Admin" 
                                value={form.admin_fee} 
                                onChange={(val) => setForm({...form, admin_fee: val})} 
                            />
                            <div className="form-group">
                                <label>Bunga (%)</label>
                                <input 
                                    type="number" 
                                    className="glass-input" 
                                    value={form.interest_rate} 
                                    onChange={e => setForm({...form, interest_rate: e.target.value})} 
                                />
                            </div>
                            <div className="form-group">
                                <label>Tenor (Bulan)</label>
                                <input 
                                    type="number" 
                                    className="glass-input" 
                                    value={form.installment_count} 
                                    onChange={e => setForm({...form, installment_count: e.target.value})} 
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Deskripsi Detail</label>
                            <textarea placeholder="Detail barang jaminan..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows="2"/>
                        </div>
                        
                        <div className="form-group">
                            <label>Tgl. Terima Fisik</label>
                            <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} required />
                        </div>

                        {/* Rincian Cicilan / Penebusan */}
                        {Number(form.assetValue) > 0 && Number(form.installment_count) > 0 && (
                            <div style={{background: 'rgba(46, 204, 113, 0.1)', border: '1px solid rgba(46, 204, 113, 0.3)', padding: '15px', borderRadius: '8px', marginTop: '15px', marginBottom: '15px'}}>
                                <h4 style={{margin: '0 0 10px 0', color: '#2ecc71', fontSize: '1rem'}}>📊 Rincian Penebusan & Cicilan</h4>
                                
                                <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '5px'}}>
                                    <span style={{color: '#aaa'}}>Pinjaman Pokok (Taksiran System):</span>
                                    <span>{formatRp(form.assetValue)}</span>
                                </div>
                                <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '5px'}}>
                                    <span style={{color: '#aaa'}}>Biaya Admin:</span>
                                    <span>+ {formatRp(form.admin_fee)}</span>
                                </div>
                                <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '8px', borderBottom: '1px dashed #555', paddingBottom: '8px'}}>
                                    <span style={{color: '#aaa'}}>Total Bunga Flat ({form.interest_rate}% x {form.installment_count} bln):</span>
                                    <span>+ {formatRp(Number(form.assetValue) * (Number(form.interest_rate)/100) * Number(form.installment_count))}</span>
                                </div>
                                
                                <div style={{display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1.05rem', marginBottom: '10px'}}>
                                    <span>Total Harus Ditebus:</span>
                                    <span style={{color: '#f1c40f'}}>{formatRp(Number(form.assetValue) + Number(form.admin_fee) + (Number(form.assetValue) * (Number(form.interest_rate)/100) * Number(form.installment_count)))}</span>
                                </div>

                                <div style={{display: 'flex', justifyContent: 'space-between', background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '6px', fontWeight: 'bold'}}>
                                    <span>Cicilan Pokok per Bulan ({form.installment_count}x):</span>
                                    <span style={{color: '#2ecc71'}}>{formatRp((Number(form.assetValue) + Number(form.admin_fee) + (Number(form.assetValue) * (Number(form.interest_rate)/100) * Number(form.installment_count))) / Number(form.installment_count))} / bln</span>
                                </div>
                            </div>
                        )}

                        <button type="submit" className="submit-btn gold-bg" style={{marginTop:'1rem'}}>📥 Simpan Agunan</button>
                    </form>
                </div>

                {/* List Section */}
                <div className="list-section">
                    <div style={{marginBottom: '10px', display: 'flex', gap: '10px'}}>
                        <input 
                            type="text" 
                            placeholder="🔍 Cari Agunan (Nama, ID, Aset)..." 
                            className="glass-input"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{width: '100%'}}
                        />
                    </div>

                    <div className="table-wrapper-small" style={{maxHeight:'600px', overflowY:'auto'}}>
                        <table className="excel-styled-table">
                            <thead>
                                <tr>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8', width:'40px'}}>✓</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}}>Anggota</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}}>Detail Jaminan</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8'}}>Valuasi Aset</th>
                                    <th style={{position:'sticky', top:0, zIndex:10, background:'#1e293b', color:'#94a3b8', width:'50px'}}>Edit</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredAgunan.length === 0 ? (
                                    <tr><td colSpan="5" align="center">Belum ada data agunan untuk periode ini.</td></tr>
                                ) : (
                                    filteredAgunan.map(item => (
                                        <tr 
                                            key={item._id} 
                                            onContextMenu={(e) => handleContextMenu(e, item)} 
                                            className="row-hover" 
                                            style={{
                                                cursor: 'pointer',
                                                opacity: item.status === 'Tertebus' ? 0.6 : (item.status === 'Disita' ? 0.8 : 1),
                                                background: item.status === 'Tertebus' ? 'rgba(0,255,0,0.05)' : (item.status === 'Disita' ? 'rgba(231,76,60,0.08)' : 'transparent')
                                            }}
                                        >
                                            <td style={{textAlign: 'center'}}>
                                                <input 
                                                    type="checkbox" 
                                                    checked={item.status === 'Tertebus'} 
                                                    onChange={() => toggleStatus(item)}
                                                    style={{transform: 'scale(1.2)', cursor: 'pointer'}}
                                                    title="Tandai Tertebus"
                                                />
                                            </td>
                                            <td>
                                                <div style={{fontWeight:'bold', textDecoration: item.status === 'Tertebus' || item.status === 'Disita' ? 'line-through' : 'none', display: 'flex', alignItems: 'center', gap: '8px'}}>
                                                    {item.memberName}
                                                    {item.status === 'Disita' && <span style={{fontSize:'0.65rem', padding:'2px 6px', background:'#e74c3c', color:'white', borderRadius:'12px', textDecoration: 'none'}}>DISITA</span>}
                                                </div>
                                                <div className="mini-text">{item.memberId}</div>
                                            </td>
                                            <td>
                                                <span className={`badge-type ${item.assetType?.toLowerCase() || 'other'}`}>{item.assetType}</span>
                                                {item.status === 'Tertebus' && (
                                                    <span className="badge-type" style={{background:'#10B981', marginLeft:'5px'}}>
                                                        TERTEBUS
                                                        {item.redemption_date && ` (${new Date(item.redemption_date).toLocaleDateString('id-ID')})`}
                                                    </span>
                                                )}
                                                <div style={{fontSize:'0.85rem', marginTop:'0.3rem', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{item.description}</div>
                                                {item.status === 'Tertebus' && item.redemption_installment && (
                                                    <div style={{fontSize:'0.75rem', marginTop:'0.2rem', color:'#10B981', fontStyle:'italic'}}>
                                                        Dilunasi pada cicilan ke-{item.redemption_installment}
                                                    </div>
                                                )}
                                            </td>
                                            <td>
                                                <div className="amount highlight" style={{fontSize: '0.9rem'}}>{formatRp(item.market_value)} <span style={{fontSize:'0.7rem', color:'#94a3b8'}}>(Pasar)</span></div>
                                                <div style={{fontSize: '0.8rem', color: '#64748b'}}>{formatRp(item.assetValue)} <span style={{fontSize:'0.7rem'}}>(Sistem)</span></div>
                                                <div style={{display: 'flex', gap: '5px', marginTop: '2px'}}>
                                                    {item.admin_fee > 0 && <span className="mini-text text-danger" style={{fontSize: '0.7rem', background: 'rgba(231, 76, 60, 0.1)', padding: '2px 4px', borderRadius: '3px'}}>Admin: {formatRp(item.admin_fee)}</span>}
                                                    {item.interest_rate > 0 && <span className="mini-text" style={{fontSize: '0.7rem', background: 'rgba(52, 152, 219, 0.1)', color: '#3498db', padding: '2px 4px', borderRadius: '3px'}}>Bunga: {item.interest_rate}% / {item.installment_count} bln</span>}
                                                </div>
                                                
                                                {/* Cicilan Sub-list Breakdown */}
                                                {item.assetValue > 0 && item.installment_count > 0 && (
                                                    <div style={{marginTop: '6px', padding: '6px', background: 'rgba(241, 196, 15, 0.05)', borderRadius: '4px', borderLeft: '3px solid #f1c40f', fontSize: '0.75rem'}}>
                                                        <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '2px'}}>
                                                            <span style={{color: '#aaa'}}>Bunga ({item.installment_count} bln):</span>
                                                            <span>{formatRp(Number(item.assetValue) * (Number(item.interest_rate)/100) * Number(item.installment_count))}</span>
                                                        </div>
                                                        <div style={{display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', color: '#f1c40f', marginBottom: '3px'}}>
                                                            <span>Penebusan:</span>
                                                            <span>{formatRp(Number(item.assetValue) + Number(item.admin_fee) + (Number(item.assetValue) * (Number(item.interest_rate)/100) * Number(item.installment_count)))}</span>
                                                        </div>
                                                        <div style={{display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', color: '#2ecc71', background: 'rgba(46, 204, 113, 0.1)', padding: '2px 4px', borderRadius: '2px', marginBottom: '5px'}}>
                                                            <span>Cicilan:</span>
                                                            <span>{formatRp((Number(item.assetValue) + Number(item.admin_fee) + (Number(item.assetValue) * (Number(item.interest_rate)/100) * Number(item.installment_count))) / Number(item.installment_count))} / bln</span>
                                                        </div>
                                                        
                                                        {/* Progress Bar of Payments */}
                                                        <div style={{marginTop: '8px', borderTop: '1px dashed rgba(255,255,255,0.1)', paddingTop: '5px'}}>
                                                            <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#94a3b8', marginBottom: '3px'}}>
                                                                <span>Telah Dibayar:</span>
                                                                <span style={{color: '#fff', fontWeight: 'bold'}}>{formatRp(item.total_paid || 0)}</span>
                                                            </div>
                                                            <div style={{width: '100%', background: 'rgba(255,255,255,0.1)', height: '6px', borderRadius: '3px', overflow: 'hidden'}}>
                                                                <div style={{
                                                                    height: '100%', 
                                                                    background: (item.total_paid || 0) >= (Number(item.assetValue) + Number(item.admin_fee) + (Number(item.assetValue) * (Number(item.interest_rate)/100) * Number(item.installment_count))) ? '#2ecc71' : '#f39c12',
                                                                    width: `${Math.min(100, ((item.total_paid || 0) / (Number(item.assetValue) + Number(item.admin_fee) + (Number(item.assetValue) * (Number(item.interest_rate)/100) * Number(item.installment_count)))) * 100)}%`
                                                                }} />
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </td>
                                            <td style={{textAlign: 'center'}}>
                                                <button 
                                                    className="icon-btn" 
                                                    onClick={(e) => { e.stopPropagation(); setEditModal({visible: true, item: item}); }}
                                                    title="Edit Data"
                                                >
                                                    ✏️
                                                </button>
                                            </td>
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

export default AssetsPage;
