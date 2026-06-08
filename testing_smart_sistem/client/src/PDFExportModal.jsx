import React, { useState } from 'react';
import './PDFExportModal.css';

const PDFExportModal = ({ isOpen, onClose, onDownload }) => {
    const [letterData, setLetterData] = useState({
        nomor: '',
        lampiran: '-',
        perihal: 'Laporan Keuangan',
        kepada: 'Seluruh Anggota KPT Maju Sejahtera',
        tempat: 'Bandar Lampung'
    });

    if (!isOpen) return null;

    const handleChange = (e) => {
        setLetterData({ ...letterData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onDownload(letterData);
        onClose();
    };

    return (
        <div className="pdf-modal-overlay" onClick={onClose}>
            <div className="pdf-modal-content card animate-zoomIn" onClick={e => e.stopPropagation()}>
                <div className="pdf-modal-header">
                    <h3>📄 Cetak Pengantar Laporan</h3>
                    <p>Silakan lengkapi atribut surat (bebas dikosongkan jika tidak perlu).</p>
                </div>
                
                <form onSubmit={handleSubmit} className="smart-form pdf-form">
                    <div className="form-group">
                        <label>Nomor Surat</label>
                        <input name="nomor" value={letterData.nomor} onChange={handleChange} placeholder="Contoh: 001/KPT/2026" />
                    </div>
                    
                    <div className="form-group">
                        <label>Lampiran</label>
                        <input name="lampiran" value={letterData.lampiran} onChange={handleChange} placeholder="Contoh: 1 (Satu) Berkas" />
                    </div>
                    
                    <div className="form-group">
                        <label>Perihal</label>
                        <input name="perihal" value={letterData.perihal} onChange={handleChange} placeholder="Contoh: Laporan Keuangan" />
                    </div>
                    
                    <div className="form-group">
                        <label>Kepada Yth.</label>
                        <textarea name="kepada" value={letterData.kepada} onChange={handleChange} rows="3" placeholder="Contoh: Seluruh Anggota KPT Maju Sejahtera" />
                    </div>
                    
                    <div className="form-group">
                        <label>Tempat (Asal Surat)</label>
                        <input name="tempat" value={letterData.tempat} onChange={handleChange} placeholder="Contoh: Bandar Lampung" />
                    </div>
                    
                    <div className="pdf-modal-actions">
                        <button type="submit" className="submit-btn" style={{flex: 1}}>📥 Generate PDF</button>
                        <button type="button" className="secondary-btn" onClick={onClose}>Batal</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default PDFExportModal;
