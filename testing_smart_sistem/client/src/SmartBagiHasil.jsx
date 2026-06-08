import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './SmartBagiHasil.css';
import SmartTip from './SmartTip';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import PDFExportModal from './PDFExportModal';

const API_URL = 'http://localhost:4000/api';

function SmartBagiHasil() {
    const [members, setMembers] = useState([]);
    const [mapping, setMapping] = useState({}); // Excel ID -> System ID mapping
    const [config, setConfig] = useState({
        totalSHU: 0,
        jasaModalPercent: 40,
        jasaUsahaPercent: 30,
        cadanganPercent: 20,
        pengurusPercent: 5,
        sosialPercent: 5
    });
    const [distributions, setDistributions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [phuSummary, setPhuSummary] = useState(null);
    const [dateRange, setDateRange] = useState({
        startDate: '',
        endDate: ''
    });

    const [sysSettings, setSysSettings] = useState(null);
    useEffect(() => {
        fetchPhuSummary();
        fetchMembers();
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await axios.get(`${API_URL}/settings`);
            setSysSettings(res.data);
            setConfig(prev => ({
                ...prev,
                jasaModalPercent: res.data.shu_config.jasa_modal_percent,
                jasaUsahaPercent: res.data.shu_config.jasa_usaha_percent
            }));
        } catch (e) { console.error("Error fetching settings:", e); }
    };

    const fetchPhuSummary = async () => {
        try {
            const res = await axios.get(`${API_URL}/phu/calculate`);
            setPhuSummary(res.data);
            setConfig(prev => ({ ...prev, totalSHU: res.data.surplus }));
        } catch (e) { console.error("Error phu:", e); }
    };

    const fetchMembers = async () => {
        try {
            const res = await axios.get(`${API_URL}/members`);
            setMembers(res.data);
        } catch (e) { console.error("Error members:", e); }
    };

    const handleCalculate = async () => {
        setLoading(true);
        try {
            const payload = {
                ...config,
                startDate: dateRange.startDate || null,
                endDate: dateRange.endDate || null
            };
            const res = await axios.post(`${API_URL}/calculator/smart-shu-dist`, payload);
            setDistributions(res.data.distributions);
        } catch (e) {
            alert("Gagal menghitung pembagian: " + e.message);
        } finally {
            setLoading(false);
        }
    };

    const formatRp = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val);

    const handleExportPDF = (letterData) => {
        const doc = new jsPDF();
        let startY = 15;
        
        // --- DRAW OFFICIAL KOP SURAT ---
        if (sysSettings) {
            if (sysSettings.logo_koperasi) {
                doc.addImage(sysSettings.logo_koperasi, 'PNG', 14, 10, 20, 20);
            }
            if (sysSettings.logo_kpt) {
                doc.addImage(sysSettings.logo_kpt, 'PNG', 170, 10, 25, 25);
            }

            doc.setFont('helvetica', 'bold');
            (sysSettings.header_lines || []).forEach((line, idx) => {
                doc.setFontSize(idx < 2 ? 14 : 9);
                doc.text(line, 105, 15 + (idx * 5), { align: 'center' });
            });

            doc.setLineWidth(0.5);
            doc.line(14, 45, 196, 45);
            startY = 55;
        } else {
            doc.setFillColor(41, 128, 185);
            doc.rect(0, 0, 210, 20, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(14);
            doc.text("Laporan Pembagian SHU Pintar - KPT Maju Sejahtera", 105, 12, { align: 'center' });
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
        doc.text("Laporan Pembagian SHU Pintar", 105, startY, { align: 'center' });
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        startY += 10;

        const periodStr = (dateRange.startDate && dateRange.endDate) 
            ? `${dateRange.startDate} s/d ${dateRange.endDate}` 
            : "Semua Waktu";
        doc.text(`Periode Kalkulasi: ${periodStr}`, 14, startY);
        doc.text(`Total SHU Dibagi: ${formatRp(config.totalSHU)}`, 14, startY + 5);
        doc.text(`Porsi Modal: ${config.jasaModalPercent}% | Porsi Usaha: ${config.jasaUsahaPercent}%`, 14, startY + 10);
        startY += 15;

        const tableColumn = ["ID Anggota", "Nama", "Simpanan", "Transaksi", "SHU Modal", "SHU Usaha", "Total SHU"];
        const tableRows = distributions.map(d => [
            d.memberId,
            d.memberName,
            formatRp(d.totalSavings),
            formatRp(d.totalTransactions),
            formatRp(d.shuModal),
            formatRp(d.shuUsaha),
            formatRp(d.totalSHU)
        ]);

        doc.autoTable({
            head: [tableColumn],
            body: tableRows,
            startY: startY,
            theme: 'grid',
            headStyles: { fillColor: [41, 128, 185] },
            styles: { fontSize: 8 },
            alternateRowStyles: { fillColor: [240, 248, 255] }
        });

        doc.save(`Laporan_SHU_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
        <div className="smart-shu-container animate-fadeIn">
            <SmartTip 
                pageId="smart_shu"
                title="Sistem Bagi Hasil Pintar"
                message="Sistem ini secara otomatis memetakan saldo simpanan (Modal) dan keaktifan belanja (Usaha) setiap anggota untuk menentukan porsi SHU yang adil."
            />

            <div className="shu-dashboard">
                <div className="config-card glass-card">
                    <h2>⚙️ Konfigurasi SHU</h2>
                    <div className="form-grid">
                        <div className="input-group">
                            <label>Total SHU Tersedia (Rp)</label>
                            <input 
                                type="number" 
                                value={config.totalSHU} 
                                onChange={e => setConfig({...config, totalSHU: parseFloat(e.target.value)})}
                            />
                            <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.5rem'}}>
                                <input 
                                    type="date" 
                                    value={dateRange.startDate} 
                                    onChange={e => setDateRange({...dateRange, startDate: e.target.value})}
                                    title="Tanggal Awal"
                                />
                                <input 
                                    type="date" 
                                    value={dateRange.endDate} 
                                    onChange={e => setDateRange({...dateRange, endDate: e.target.value})}
                                    title="Tanggal Akhir"
                                />
                            </div>
                        </div>
                        <div className="input-range-group">
                            <div className="range-header">
                                <label>Jasa Modal (Simpanan)</label>
                                <span>{config.jasaModalPercent}% (Mengikuti Pengaturan)</span>
                            </div>
                        </div>
                        <div className="input-range-group">
                            <div className="range-header">
                                <label>Jasa Usaha (Belanja)</label>
                                <span>{config.jasaUsahaPercent}% (Mengikuti Pengaturan)</span>
                            </div>
                        </div>
                    </div>

                    <div className="allocation-preview">
                        <div className="alloc-item">
                            <span className="dot modal"></span>
                            <span className="label">Jasa Modal:</span>
                            <span className="value">{formatRp(config.totalSHU * config.jasaModalPercent / 100)}</span>
                        </div>
                        <div className="alloc-item">
                            <span className="dot usaha"></span>
                            <span className="label">Jasa Usaha:</span>
                            <span className="value">{formatRp(config.totalSHU * config.jasaUsahaPercent / 100)}</span>
                        </div>
                        <div className="alloc-item total">
                            <span className="label">Total Terbagi:</span>
                            <span className="value">{(config.jasaModalPercent + config.jasaUsahaPercent)}%</span>
                        </div>
                    </div>

                    <button 
                        className="calculate-btn pulse" 
                        onClick={handleCalculate}
                        disabled={loading}
                    >
                        {loading ? 'Menghitung...' : '🚀 Jalankan Kalkulasi Pintar'}
                    </button>
                </div>

                <div className="summary-card glass-card">
                    <h2>📊 Ringkasan PHU Berjalan</h2>
                    <div className="phu-mini-stats">
                        <div className="mini-stat">
                            <span className="label">Pendapatan</span>
                            <span className="value green-text">{formatRp(phuSummary?.income || 0)}</span>
                        </div>
                        <div className="mini-stat">
                            <span className="label">Biaya / Beban</span>
                            <span className="value red-text">{formatRp(phuSummary?.expense || 0)}</span>
                        </div>
                        <div className="mini-stat big">
                            <span className="label">Sisa Hasil Usaha (Bersih)</span>
                            <span className="value gold-text">{formatRp(phuSummary?.surplus || 0)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {distributions.length > 0 && (
                <div className="distribution-table-container glass-card animate-slideUp">
                    <div className="table-header">
                        <h3>📋 Rencana Distribusi Per Anggota</h3>
                        <button className="export-btn" onClick={() => handleExportPDF(null)}>📥 Cetak Rincian (PDF)</button>
                    </div>
                    <div className="table-wrapper">
                        <table className="smart-table">
                            <thead>
                                <tr>
                                    <th>ID Anggota</th>
                                    <th>Nama Anggota</th>
                                    <th className="amount">Total Simpanan</th>
                                    <th className="amount">Total Transaksi</th>
                                    <th className="amount">SHU Modal</th>
                                    <th className="amount">SHU Usaha</th>
                                    <th className="amount highlight">Total SHU</th>
                                </tr>
                            </thead>
                            <tbody>
                                {distributions.map((d, i) => (
                                    <tr key={i} className="row-hover">
                                        <td className="id-cell">
                                            {d.memberId}
                                            <span className="index-tag">ID Match</span>
                                        </td>
                                        <td className="name-cell">{d.memberName}</td>
                                        <td className="amount">{formatRp(d.totalSavings)}</td>
                                        <td className="amount">{formatRp(d.totalTransactions)}</td>
                                        <td className="amount modal-color">+{formatRp(d.shuModal)}</td>
                                        <td className="amount usaha-color">+{formatRp(d.shuUsaha)}</td>
                                        <td className="amount total-cell">{formatRp(d.totalSHU)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            {loading && (
                <div className="modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
                    <div className="glass-card animate-zoomIn" style={{ padding: '3rem', textAlign: 'center', minWidth: '300px' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '1rem' }} className="spin-animation">🤖</div>
                        <h3>MENGKALKULASI PORSI...</h3>
                        <p style={{ marginTop: '0.5rem', opacity: 0.8 }}>Menganalisa Data Simpanan & Transaksi</p>
                    </div>
                </div>
            )}
        </div>
    );
}

export default SmartBagiHasil;
