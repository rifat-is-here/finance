import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import * as XLSX from 'xlsx';
import './BukuKasPage.css'; 
import SmartTip from './SmartTip';
import MemberDetailComponent from './MemberDetail';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import PDFExportModal from './PDFExportModal';

const API_URL = 'http://localhost:4000/api';

function MemberData({ onSelectMemberCard }) {
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [masterData, setMasterData] = useState({ jabatan: [], kelompok: [], wilayah: [], tempat_tinggal: [] });
    
    // Modal & Context Menu States
    const [showRegModal, setShowRegModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, item: null });
    const [showPDFModal, setShowPDFModal] = useState(false);
    const [selectedMemberId, setSelectedMemberId] = useState(null);
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [settings, setSettings] = useState(null);
    const fileInputRef = useRef(null);

    // Registration Form State
    const [formData, setFormData] = useState({ 
        kode_jabatan: '', kode_kelompok: '', kode_wilayah: '', kode_tempat_tinggal: '', 
        nama_lengkap: '', nik: '', nomor_telepon: '', alamat: '' 
    });
    const [nextSeq, setNextSeq] = useState('...');
    const [previewId, setPreviewId] = useState('00000000XXX');

    useEffect(() => {
        fetchMembers();
        fetchMasterData();
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await axios.get(`${API_URL}/settings`);
            setSettings(res.data);
        } catch (e) { console.error(e); }
    };

    useEffect(() => {
        const { kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal } = formData;
        if (kode_jabatan && kode_kelompok && kode_wilayah && kode_tempat_tinggal) {
            checkNextSequence(kode_jabatan, kode_kelompok, kode_wilayah, kode_tempat_tinggal);
        } else {
            setNextSeq('...');
            setPreviewId('00000000XXX');
        }
    }, [formData.kode_jabatan, formData.kode_kelompok, formData.kode_wilayah, formData.kode_tempat_tinggal]);

    useEffect(() => {
        const safe = (val) => val || '00';
        const s = nextSeq !== '...' ? String(nextSeq).padStart(3, '0') : 'XXX';
        setPreviewId(`${safe(formData.kode_jabatan)}${safe(formData.kode_kelompok)}${safe(formData.kode_wilayah)}${safe(formData.kode_tempat_tinggal)}${s}`);
    }, [formData, nextSeq]);

    const fetchMembers = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/members`);
            setMembers(res.data);
        } catch (e) { console.error(e); } finally { setLoading(false); }
    };

    const fetchMasterData = async () => {
        try {
            const res = await axios.get(`${API_URL}/master-all`);
            setMasterData(res.data);
        } catch (e) { console.error(e); }
    };

    const checkNextSequence = async (j, k, w, t) => {
        try {
            const res = await axios.post(`${API_URL}/members/check-sequence`, { 
                kode_jabatan: j, kode_kelompok: k, kode_wilayah: w, kode_tempat_tinggal: t 
            });
            setNextSeq(res.data.nextSequence);
        } catch (e) { console.error(e); }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (isEditMode) {
                await axios.put(`${API_URL}/members/${editingId}`, formData);
                alert('✅ Data anggota berhasil diperbarui!');
            } else {
                if (nextSeq === '...') return alert('Lengkapi klasifikasi ID!');
                await axios.post(`${API_URL}/members`, formData);
                alert('✅ Anggota baru berhasil terdaftar!');
            }
            setShowRegModal(false);
            setIsEditMode(false);
            setEditingId(null);
            setFormData({ kode_jabatan: '', kode_kelompok: '', kode_wilayah: '', kode_tempat_tinggal: '', nama_lengkap: '', nik: '', nomor_telepon: '', alamat: '' });
            fetchMembers();
        } catch (err) { alert('❌ Gagal: ' + err.message); }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('⚠️ Hapus permanen data anggota ini?')) return;
        try {
            await axios.delete(`${API_URL}/members/${id}`);
            fetchMembers();
            setContextMenu({ visible: false, item: null });
        } catch (e) { alert('Gagal menghapus'); }
    };

    const handleContextMenu = (e, item) => {
        e.preventDefault();
        e.stopPropagation();
        
        let x = e.clientX;
        let y = e.clientY;
        if (x + 150 > window.innerWidth) x -= 150;
        if (y + 150 > window.innerHeight) y -= 150;

        setContextMenu({ visible: true, x, y, item });
    };

    const handleEditClick = (item) => {
        setIsEditMode(true);
        setEditingId(item.nomor_anggota_string); // or item.id if using MySQL strictly
        setFormData({
            kode_jabatan: item.kode_jabatan || '',
            kode_kelompok: item.kode_kelompok || '',
            kode_wilayah: item.kode_wilayah || '',
            kode_tempat_tinggal: item.kode_tempat_tinggal || '',
            nama_lengkap: item.nama_lengkap || '',
            nik: item.nik || '',
            nomor_telepon: item.nomor_telepon || '',
            alamat: item.alamat || ''
        });
        setContextMenu({ visible: false, item: null });
        setShowRegModal(true);
    };

    const handleImportClick = () => {
        fileInputRef.current.click();
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const bstr = evt.target.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json(ws);
                processImportData(data);
            } catch (err) {
                alert('Gagal membaca file Excel. Pastikan format benar.');
            }
        };
        reader.readAsBinaryString(file);
        e.target.value = null; // Reset input
    };

    const processImportData = async (data) => {
        if (!window.confirm(`Ditemukan ${data.length} baris data. Proses import?`)) return;
        setLoading(true);
        let success = 0;
        let failed = 0;

        // Simple Loop for Import (Improvement: Batch Insert)
        for (const row of data) {
            try {
                // Mapping (Adjust keys based on likely Excel headers)
                // Fallback to "Nama", "NIK", "No HP"
                const payload = {
                    nama_lengkap: row['Nama'] || row['Nama Lengkap'] || row['nama_lengkap'],
                    nik: row['NIK'] || row['nik'] || '',
                    nomor_telepon: row['No HP'] || row['Telepon'] || row['nomor_telepon'] || '',
                    alamat: row['Alamat'] || row['alamat'] || '',
                    // Default / Fallback Codes (Important: Must be Valid in Master)
                    kode_jabatan: String(row['Kode Jabatan'] || '01').padStart(2, '0'),
                    kode_kelompok: String(row['Kode Kelompok'] || '01').padStart(2, '0'),
                    kode_wilayah: String(row['Kode Wilayah'] || '01').padStart(2, '0'),
                    kode_tempat_tinggal: String(row['Kode Tempat'] || '01').padStart(2, '0')
                };

                if (!payload.nama_lengkap) {
                    failed++; continue;
                }

                await axios.post(`${API_URL}/members`, payload);
                success++;
            } catch (e) {
                failed++;
            }
        }
        setLoading(false);
        alert(`Import Data Selesai!\n✅ Sukses: ${success}\n❌ Gagal: ${failed}`);
        fetchMembers();
    };

    const handleExportPDF = (letterData) => {
        const doc = new jsPDF();
        let startY = 15;

        // --- DRAW OFFICIAL KOP SURAT ---
        if (settings) {
            // Draw dual logos if available
            if (settings.logo_koperasi) {
                doc.addImage(settings.logo_koperasi, 'PNG', 14, 10, 20, 20);
            }
            if (settings.logo_kpt) {
                doc.addImage(settings.logo_kpt, 'PNG', 170, 10, 25, 25);
            }

            // Draw Header lines
            doc.setFont('helvetica', 'bold');
            (settings.header_lines || []).forEach((line, idx) => {
                doc.setFontSize(idx < 2 ? 14 : 9);
                doc.text(line, 105, 15 + (idx * 5), { align: 'center' });
            });

            // Draw thick line
            doc.setLineWidth(0.5);
            doc.line(14, 45, 196, 45);
            startY = 55;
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

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text("Data Anggota KPT Maju Sejahtera", 105, startY, { align: 'center' });
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        startY += 10;
        doc.text(`Total Anggota: ${filteredMembers.length}`, 14, startY);
        const tableColumn = ["ID", "Nama", "Jabatan", "Kelompok", "Wilayah", "No. HP"];
        const tableRows = filteredMembers.map(m => [
            m.nomor_anggota_string, m.nama_lengkap, m.nama_jabatan, m.nama_kelompok, m.nama_wilayah, m.nomor_telepon
        ]);
        doc.autoTable({ head: [tableColumn], body: tableRows, startY: startY + 5, theme: 'grid', headStyles: { fillColor: [44, 62, 80] }, styles: { fontSize: 8 } });
        doc.save("Data_Anggota.pdf");
    };

    const filteredMembers = members.filter(m => {
        const sq = searchQuery.toLowerCase();
        return (
            m.nama_lengkap?.toLowerCase().includes(sq) ||
            m.nomor_anggota_string?.toLowerCase().includes(sq) ||
            m.nik?.toLowerCase().includes(sq) ||
            m.nama_jabatan?.toLowerCase().includes(sq) ||
            m.nama_kelompok?.toLowerCase().includes(sq) ||
            m.nama_wilayah?.toLowerCase().includes(sq) ||
            m.nama_tempat?.toLowerCase().includes(sq) ||
            m.nomor_telepon?.toLowerCase().includes(sq)
        );
    });

    return (
        <div className="buku-kas-container animate-fadeIn">
            
            <SmartTip pageId="member_data" message="Klik + untuk daftar baru atau gunakan tombol 'Import Excel' untuk upload data massal." />

            {contextMenu.visible && createPortal(
                <>
                    <div style={{position:'fixed', inset:0, zIndex:99998}} onContextMenu={(e)=>{e.preventDefault(); setContextMenu({...contextMenu, visible:false})}} onClick={()=>setContextMenu({...contextMenu, visible:false})} />
                    <div className="custom-context-menu" style={{ position: 'fixed', top: contextMenu.y, left: contextMenu.x, zIndex: 99999 }}>
                        <div className="menu-item" onClick={() => { setSelectedMemberId(contextMenu.item.nomor_anggota_string); setShowDetailModal(true); setContextMenu({ visible: false, item: null }); }}>👤 Lihat Detail & ML</div>
                        <div className="menu-item" onClick={() => handleEditClick(contextMenu.item)}>✏️ Edit Anggota</div>
                        <div className="menu-item" onClick={() => { onSelectMemberCard(contextMenu.item.nomor_anggota_string); setContextMenu({ visible: false, item: null }); }}>🎴 Cetak Kartu</div>
                        <div className="menu-item delete" onClick={() => { handleDelete(contextMenu.item.id || contextMenu.item._id); }}>🗑️ Hapus Anggota</div>
                    </div>
                </>,
                document.body
            )}

            <header className="kas-header">
                <div className="title-group">
                    <h1>👥 Database Anggota</h1>
                    <p>Kelola data anggota koperasi</p>
                </div>
                <div className="kas-controls">
                     <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".xlsx, .xls" onChange={handleFileChange} />
                     <button className="secondary-btn" onClick={handleImportClick} style={{marginRight:'10px', display:'flex', alignItems:'center', gap:'0.5rem'}}>
                        📄 Import Excel
                     </button>
                    <button className="export-btn-small" onClick={() => handleExportPDF(null)} style={{marginLeft:'10px', background:'#e74c3c'}}>PDF</button>
                </div>
            </header>

            <div className="kas-summary-ribbon">
                <div className="summary-item"><span className="label">Total Anggota</span><span className="value">{members.length}</span></div>
                <div className="summary-item plus"><span className="label">Jabatan Terbanyak</span><span className="value">{masterData.jabatan[0]?.nama_jabatan || '-'}</span></div>
                <div className="summary-item highlight"><span className="label">Status</span><span className="value">ONLINE</span></div>
            </div>

            <div className="search-bar-container" style={{padding: '10px 0', display: 'flex', gap: '10px'}}>
                <div className="search-box" style={{flex: 1}}>
                    <span className="search-icon">🔍</span>
                    <input type="text" placeholder="Pencarian Cepat Semua Kolom (Nama, ID, Kelompok, Wilayah, dll)..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{width: '100%', borderRadius: '12px'}} />
                </div>
            </div>

            <div className="excel-like-table-wrapper">
                <table className="excel-styled-table">
                    <thead>
                        <tr>
                            <th width="50">No</th>
                            <th width="150">ID Anggota</th>
                            <th>Nama Lengkap</th>
                            <th width="150">Jabatan</th>
                            <th width="150">Kelompok</th>
                            <th width="150">Wilayah</th>
                            <th width="150">Tempat</th>
                            <th width="120">WhatsApp</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? <tr><td colSpan="8" className="empty-row">🔄 Memproses Data...</td></tr> : filteredMembers.map((m, idx) => (
                            <tr key={m._id || idx} onContextMenu={(e) => handleContextMenu(e, m)} onDoubleClick={() => { setSelectedMemberId(m.nomor_anggota_string); setShowDetailModal(true); }} style={{cursor: 'context-menu'}} className="row-hover">
                                <td className="cell-center">{idx + 1}</td>
                                <td><span className="badge-type other" style={{fontFamily: 'monospace'}}>{m.nomor_anggota_string}</span></td>
                                <td style={{fontWeight: 'bold'}}>{m.nama_lengkap}</td>
                                <td>{m.nama_jabatan}</td>
                                <td>{m.nama_kelompok}</td>
                                <td>{m.nama_wilayah}</td>
                                <td>{m.nama_tempat}</td>
                                <td>{m.nomor_telepon || '-'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="kas-input-fab" onClick={() => setShowRegModal(true)} title="Tambah Anggota Baru">
                <span className="fab-icon">➕</span>
            </div>

            {showRegModal && (
                <div className="modal-overlay" onClick={() => { setShowRegModal(false); setIsEditMode(false); }}>
                    <div className="modal-content card animate-zoomIn" onClick={e => e.stopPropagation()} style={{maxWidth: '800px'}}>
                        <div className="modal-header"><h3>{isEditMode ? '✏️ Edit Anggota' : '📝 Registrasi Anggota Baru'}</h3><button className="close-btn" onClick={() => { setShowRegModal(false); setIsEditMode(false); }}>×</button></div>
                        <form onSubmit={handleSubmit} className="smart-form">
                            <div className="preview-box-large" style={{marginBottom: '1rem', background: 'rgba(59, 130, 246, 0.1)', padding: '1rem', textAlign: 'center', borderRadius:'8px', border:'1px dashed #3b82f6'}}>
                                <div style={{fontSize: '1.5rem', fontWeight: 'bold'}}>{previewId}</div>
                            </div>
                            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                                <div>
                                    <h4 style={{marginBottom:'0.5rem'}}>Klasifikasi</h4>
                                    <div className="form-group"><label>Jabatan</label><select value={formData.kode_jabatan} onChange={e => setFormData({...formData, kode_jabatan: e.target.value})} required><option value="">Pilih Jabatan...</option>{masterData.jabatan.map(x=><option key={x.kode} value={x.kode}>{x.kode} - {x.nama_jabatan}</option>)}</select></div>
                                    <div className="form-group"><label>Kelompok</label><select value={formData.kode_kelompok} onChange={e => setFormData({...formData, kode_kelompok: e.target.value})} required><option value="">Pilih Kelompok...</option>{masterData.kelompok.map(x=><option key={x.kode} value={x.kode}>{x.kode} - {x.nama_kelompok}</option>)}</select></div>
                                    <div className="form-group"><label>Wilayah Kerja</label><select value={formData.kode_wilayah} onChange={e => setFormData({...formData, kode_wilayah: e.target.value})} required><option value="">Pilih Wilayah...</option>{masterData.wilayah.map(x=><option key={x.kode} value={x.kode}>{x.kode} - {x.nama_wilayah}</option>)}</select></div>
                                    <div className="form-group"><label>Tempat</label><select value={formData.kode_tempat_tinggal} onChange={e => setFormData({...formData, kode_tempat_tinggal: e.target.value})} required><option value="">Pilih Tempat...</option>{masterData.tempat_tinggal.map(x=><option key={x.kode} value={x.kode}>{x.kode} - {x.nama_tempat}</option>)}</select></div>
                                </div>
                                <div>
                                    <h4 style={{marginBottom:'0.5rem'}}>Data Kenaggotaan</h4>
                                    <div className="form-group"><label>Nama</label><input value={formData.nama_lengkap} onChange={e => setFormData({...formData, nama_lengkap: e.target.value})} required /></div>
                                    <div className="form-group"><label>NIK</label><input value={formData.nik} onChange={e => setFormData({...formData, nik: e.target.value})} maxLength={16} /></div>
                                    <div className="form-group"><label>HP</label><input value={formData.nomor_telepon} onChange={e => setFormData({...formData, nomor_telepon: e.target.value})} /></div>
                                    <div className="form-group"><label>Alamat</label><textarea value={formData.alamat} onChange={e => setFormData({...formData, alamat: e.target.value})} rows={2} /></div>
                                </div>
                            </div>
                            <div className="modal-actions" style={{marginTop:'1rem'}}>
                                <button type="submit" className="submit-btn" disabled={!isEditMode && nextSeq==='...'}>Simpan</button>
                                <button type="button" className="secondary-btn" onClick={() => { setShowRegModal(false); setIsEditMode(false); }}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showDetailModal && selectedMemberId && (
                <div className="modal-overlay" style={{padding: '2rem'}}>
                    <div className="modal-content card animate-zoomIn" style={{maxWidth: '1200px', width: '95%', height: '90vh', overflowY: 'auto', padding: 0}}>
                        <MemberDetailComponent memberId={selectedMemberId} onClose={() => { setShowDetailModal(false); setSelectedMemberId(null); }} />
                    </div>
                </div>
            )}
        </div>
    );
}

export default MemberData;
