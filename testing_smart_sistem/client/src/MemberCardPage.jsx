import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './MemberCard.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function MemberCardPage({ defaultMemberId }) {
    const [members, setMembers] = useState([]);
    const [selectedMember, setSelectedMember] = useState(null);
    const [photo, setPhoto] = useState(null);
    const [photoPreview, setPhotoPreview] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const memberId = defaultMemberId || urlParams.get('id');
        fetchMembers(memberId);
    }, [defaultMemberId]);

    const fetchMembers = async (autoSelectId) => {
        try {
            const res = await axios.get(`${API_URL}/members`);
            setMembers(res.data);
            
            if (autoSelectId) {
                const auto = res.data.find(m => m.nomor_anggota_string === autoSelectId);
                if (auto) setSelectedMember(auto);
            }
        } catch (e) {
            console.error('Error fetching members:', e);
        }
    };

    const handlePhotoUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            setPhoto(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setPhotoPreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    const filteredMembers = members.filter(m =>
        m.nama_lengkap?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.nomor_anggota_string?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.nik?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="member-card-container animate-fadeIn">
            <div className="no-print">
                <SmartTip 
                    pageId="card_print"
                    message="Pilih anggota dari list di bawah, upload foto jika ada, lalu tekan Cetak Kartu. Gunakan browser Print (Ctrl+P) dan pastikan Background Graphics dicentang."
                />

                <header className="card-header">
                    <div className="title-group">
                        <h1>🎴 Cetak Kartu Anggota</h1>
                        <p>Generate Kartu Identitas Digital & Fisik Premium</p>
                    </div>
                </header>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem'}}>
                    {/* Column 1: Selection */}
                    <div className="card">
                        <h3>📋 Pilih Anggota</h3>
                        <div className="search-box" style={{margin: '1rem 0'}}>
                            <input 
                                type="text" 
                                placeholder="Cari nama atau ID..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                style={{background: 'rgba(255,255,255,0.05)', color: 'white', border: '1px solid var(--glass-border)'}}
                            />
                        </div>

                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr',
                            gap: '0.8rem',
                            maxHeight: '400px',
                            overflowY: 'auto',
                            paddingRight: '0.5rem'
                        }}>
                            {filteredMembers.map(member => (
                                <div 
                                    key={member.id}
                                    onClick={() => setSelectedMember(member)}
                                    className={`member-select-item ${selectedMember?.id === member.id ? 'active' : ''}`}
                                    style={{
                                        padding: '1rem',
                                        background: selectedMember?.id === member.id 
                                            ? 'linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%)'
                                            : 'rgba(255,255,255,0.03)',
                                        border: '1px solid var(--glass-border)',
                                        borderRadius: '12px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    <div style={{fontWeight: 'bold', fontSize: '1.1rem'}}>{member.nama_lengkap}</div>
                                    <div style={{fontSize: '0.85rem', opacity: 0.7, fontFamily: 'monospace'}}>{member.nomor_anggota_string}</div>
                                    <div style={{fontSize: '0.8rem', marginTop: '0.4rem'}}>
                                        <span className="badge-type other" style={{background: 'rgba(0,0,0,0.2)'}}>{member.nama_jabatan}</span>
                                        <span style={{marginLeft: '0.5rem'}}>{member.nama_kelompok}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Column 2: Photo & Actions */}
                    {selectedMember ? (
                        <div className="card">
                            <h3>📸 Kustomisasi Kartu</h3>
                            <div className="form-group" style={{marginTop: '1.5rem'}}>
                                <label>Upload Foto Anggota</label>
                                <input 
                                    type="file" 
                                    accept="image/*"
                                    onChange={handlePhotoUpload}
                                    className="file-input"
                                />
                                <p style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem'}}>Rekomendasi ukuran: 3x4 atau 4x6 (Potret)</p>
                            </div>

                            <div className="action-panel" style={{marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--glass-border)'}}>
                                <button className="btn-primary" onClick={handlePrint} style={{width: '100%', padding: '1rem'}}>
                                    🖨️ Cetak Kartu Sekarang
                                </button>
                                <button className="btn-ghost" onClick={() => setSelectedMember(null)} style={{width: '100%', marginTop: '1rem'}}>
                                    Batal Pilih
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="card" style={{display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', opacity: 0.6}}>
                            <div>
                                <div style={{fontSize: '4rem', marginBottom: '1rem'}}>👈</div>
                                <h3>Silahkan pilih anggota terlebih dahulu</h3>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Printable Card Section */}
            {selectedMember && (
                <div className="print-area">
                    <div className="member-id-card">
                        <div className="card-front">
                            <div className="card-accent-blobs"></div>
                            <div className="card-content">
                                <div className="card-header-main">
                                    <div className="logo-box">🐄</div>
                                    <div className="org-text">
                                        <div className="org-title">KOPERASI PRODUKSI TERNAK</div>
                                        <div className="org-subtitle">MAJU SEJAHTERA BERSAMA</div>
                                    </div>
                                </div>

                                <div className="card-body-main">
                                    <div className="card-photo-wrapper">
                                        {photoPreview ? (
                                            <img src={photoPreview} alt="Member" className="member-photo-actual" />
                                        ) : (
                                            <div className="photo-placeholder-print">
                                                <span>👤</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="card-info-print">
                                        <div className="info-item">
                                            <span className="i-label">NAMA LENGKAP</span>
                                            <span className="i-value">{selectedMember.nama_lengkap.toUpperCase()}</span>
                                        </div>
                                        <div className="info-item">
                                            <span className="i-label">NOMOR ANGGOTA</span>
                                            <span className="i-value highlight">{selectedMember.nomor_anggota_string}</span>
                                        </div>
                                        <div className="info-item">
                                            <span className="i-label">NIK</span>
                                            <span className="i-value">{selectedMember.nik || '-'}</span>
                                        </div>
                                        <div className="info-item" style={{marginTop: '0.5rem'}}>
                                            <span className="i-label">JABATAN</span>
                                            <span className="i-value">{selectedMember.nama_jabatan || selectedMember.kode_jabatan || 'Anggota'}</span>
                                        </div>
                                        <div className="info-item">
                                            <span className="i-label">KELOMPOK TERNAK</span>
                                            <span className="i-value" style={{fontSize: '0.8rem', whiteSpace: 'normal', lineHeight: '1.2', display: 'block'}}>{selectedMember.nama_kelompok || selectedMember.kode_kelompok || '-'}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="card-footer-print">
                                    <div className="qr-box">
                                        {/* Mock QR */}
                                        <svg width="45" height="45" viewBox="0 0 45 45">
                                            <rect width="45" height="45" fill="white"/>
                                            <rect x="2" y="2" width="10" height="10" fill="#1e293b"/>
                                            <rect x="33" y="2" width="10" height="10" fill="#1e293b"/>
                                            <rect x="2" y="33" width="10" height="10" fill="#1e293b"/>
                                            <rect x="15" y="15" width="15" height="15" fill="#1e293b"/>
                                        </svg>
                                    </div>
                                    <div className="validity-box">
                                        <span className="v-label">Berlaku Hingga:</span>
                                        <span className="v-value">Desember {new Date().getFullYear() + 5}</span>
                                    </div>
                                    <div className="official-stamp">
                                        <div className="stamp-circle">TERVERIFIKASI</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MemberCardPage;
