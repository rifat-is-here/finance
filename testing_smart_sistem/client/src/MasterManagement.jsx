import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './BukuKasPage.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function MasterManagement() {
    const [masterData, setMasterData] = useState({ jabatan: [], kelompok: [], wilayah: [], tempat_tinggal: [] });
    const [activeTab, setActiveTab] = useState('jabatan');
    const [loading, setLoading] = useState(false);
    
    // Form & Edit states
    const [showAddModal, setShowAddModal] = useState(false);
    const [newMaster, setNewMaster] = useState({ kode: '', nama: '' });
    const [editId, setEditId] = useState(null);
    const [editValue, setEditValue] = useState('');

    useEffect(() => {
        fetchMasterData();
    }, []);

    const fetchMasterData = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/master-all`);
            setMasterData(res.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!newMaster.kode || !newMaster.nama) return alert('Lengkapi data!');
        try {
            await axios.post(`${API_URL}/master`, {
                category: activeTab,
                kode: newMaster.kode,
                nama: newMaster.nama
            });
            setShowAddModal(false);
            setNewMaster({ kode: '', nama: '' });
            fetchMasterData();
            alert('✅ Master data berhasil ditambahkan!');
        } catch (e) {
            alert('Gagal menambah data: ' + (e.response?.data?.error || e.message));
        }
    };

    const handleUpdate = async (kode) => {
        if (!editValue) return;
        try {
            await axios.put(`${API_URL}/master`, {
                category: activeTab,
                kode: kode,
                nama: editValue
            });
            setEditId(null);
            fetchMasterData();
        } catch (e) {
            alert('Gagal mengupdate data');
        }
    };

    const handleDelete = async (kode) => {
        if (!window.confirm(`Hapus data ${activeTab} dengan kode ${kode}?`)) return;
        try {
            await axios.delete(`${API_URL}/master/${activeTab}/${kode}`);
            fetchMasterData();
        } catch (e) {
            alert('Gagal menghapus: Master data ini mungkin sedang digunakan oleh Anggota.');
        }
    };

    const getNameField = (tab) => {
        if (tab === 'jabatan') return 'nama_jabatan';
        if (tab === 'kelompok') return 'nama_kelompok';
        if (tab === 'wilayah') return 'nama_wilayah';
        if (tab === 'tempat_tinggal') return 'nama_tempat';
        return '';
    };

    const currentList = masterData[activeTab] || [];

    return (
        <div className="buku-kas-container animate-fadeIn">
            <SmartTip 
                pageId="master_management"
                message="Master data ini digunakan sebagai referensi klasifikasi No. Anggota. Berhati-hatilah saat mengubah atau menghapus data yang sudah memiliki anggota."
            />

            <header className="kas-header">
                <div className="title-group">
                    <h1>⚙️ Pengaturan Master Data</h1>
                    <p>Kelola tabel referensi klasifikasi ID dan wilayah koperasi</p>
                </div>
                <div className="kas-controls">
                    <button className="download-btn" onClick={() => setShowAddModal(true)}>➕ Tambah Baru</button>
                </div>
            </header>

            {/* Tab Navigation */}
            <div className="nav-links card" style={{padding: '0.5rem', marginBottom: '2rem', display: 'flex', gap: '0.5rem', justifyContent: 'center', background: 'rgba(255,255,255,0.05)'}}>
                {['jabatan', 'kelompok', 'wilayah', 'tempat_tinggal'].map(tab => (
                    <button 
                                                key={tab}
                        className={activeTab === tab ? 'active' : 'secondary-btn'} 
                        style={{padding: '0.8rem 1.5rem', textTransform: 'capitalize'}}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab === 'tempat_tinggal' ? 'tempat' : tab.replace('_', ' ')}
                    </button>
                ))}
            </div>

            {/* Content Table */}
            <div className="excel-like-table-wrapper">
                <table className="excel-styled-table">
                    <thead>
                        <tr>
                            <th width="80">Kode</th>
                            <th>Keterangan / Nama {activeTab === 'tempat_tinggal' ? 'Tempat' : activeTab.replace('_', ' ')}</th>
                            <th width="200">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="3" className="empty-row">🔄 Memutar roda data...</td></tr>
                        ) : currentList.length === 0 ? (
                            <tr><td colSpan="3" className="empty-row">📭 Kategori ini masih kosong.</td></tr>
                        ) : (
                            currentList.map(item => (
                                <tr key={item.kode}>
                                    <td className="cell-center"><span className="badge-type other" style={{fontSize: '1rem'}}>{item.kode}</span></td>
                                    <td>
                                        {editId === item.kode ? (
                                            <input 
                                                value={editValue} 
                                                onChange={e => setEditValue(e.target.value)}
                                                autoFocus
                                                style={{padding: '8px', width: '100%'}}
                                            />
                                        ) : (
                                            <span style={{fontWeight: '500'}}>{item[getNameField(activeTab)]}</span>
                                        )}
                                    </td>
                                    <td>
                                        {editId === item.kode ? (
                                            <div style={{display: 'flex', gap: '0.5rem'}}>
                                                <button className="submit-btn" onClick={() => handleUpdate(item.kode)} style={{padding: '5px 12px', fontSize: '0.85rem'}}>💾 Simpan</button>
                                                <button className="secondary-btn" onClick={() => setEditId(null)} style={{padding: '5px 12px', fontSize: '0.85rem'}}>Batal</button>
                                            </div>
                                        ) : (
                                            <div style={{display: 'flex', gap: '0.5rem'}}>
                                                <button className="secondary-btn" onClick={() => {
                                                    setEditId(item.kode);
                                                    setEditValue(item[getNameField(activeTab)]);
                                                }} style={{padding: '5px 12px', fontSize: '0.85rem'}}>✏️ Edit</button>
                                                <button className="secondary-btn" onClick={() => handleDelete(item.kode)} style={{padding: '5px 12px', fontSize: '0.85rem', color: 'var(--danger)'}}>🗑️ Hapus</button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Add Modal */}
            {showAddModal && (
                <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
                    <div className="modal-content card animate-zoomIn" onClick={e => e.stopPropagation()} style={{maxWidth: '500px'}}>
                        <h3>➕ Tambah {activeTab === 'tempat_tinggal' ? 'Tempat' : activeTab.replace('_', ' ')}</h3>
                        <form onSubmit={handleAdd} className="smart-form">
                            <div className="form-group">
                                <label>Kode * (Contoh: 01, 02)</label>
                                <input 
                                    placeholder="2 Digit Kode" 
                                    value={newMaster.kode} 
                                    onChange={e => setNewMaster({...newMaster, kode: e.target.value})} 
                                    maxLength={2}
                                    required 
                                />
                            </div>
                            <div className="form-group">
                                <label>Nama / Keterangan *</label>
                                <input 
                                    placeholder={`Nama ${activeTab}...`} 
                                    value={newMaster.nama} 
                                    onChange={e => setNewMaster({...newMaster, nama: e.target.value})} 
                                    required 
                                />
                            </div>
                            <div className="modal-actions" style={{marginTop: '1.5rem'}}>
                                <button type="submit" className="submit-btn">💾 Simpan Data</button>
                                <button type="button" className="secondary-btn" onClick={() => setShowAddModal(false)}>Batal</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MasterManagement;
