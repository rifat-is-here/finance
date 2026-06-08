import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SmartTip from './SmartTip';

const API_URL = 'http://localhost:4000/api';

function HeaderSettingsPage() {
    const [settings, setSettings] = useState({
        logo_koperasi: '',
        logo_kpt: '',
        header_lines: [],
        footer_text: '',
        shu_config: {
            jasa_modal_percent: 20,
            jasa_usaha_percent: 20,
            dana_cadangan_percent: 25,
            jasa_pengurus_percent: 15,
            jasa_karyawan_percent: 5,
            dana_sosial_percent: 10,
            dana_pendidikan_percent: 5,
            dana_pembangunan_percent: 5
        }
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await axios.get(`${API_URL}/settings`);
            setSettings(res.data);
        } catch (e) {
            console.error('Gagal memuat pengaturan', e);
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e, target) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setSettings({ ...settings, [target]: reader.result });
        };
        reader.readAsDataURL(file);
    };

    const handleHeaderLineChange = (index, value) => {
        const newLines = [...settings.header_lines];
        newLines[index] = value;
        setSettings({ ...settings, header_lines: newLines });
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await axios.post(`${API_URL}/settings`, settings);
            alert('✅ Pengaturan berhasil disimpan!');
        } catch (e) {
            const errorMsg = e.response?.data?.error || e.message;
            alert(`❌ Gagal menyimpan pengaturan: ${errorMsg}`);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="spinner-container"><div className="spinner"></div></div>;

    const totalShuPercent = Object.values(settings.shu_config).reduce((a, b) => a + b, 0);

    return (
        <div className="glass-panel settings-panel animate-fadeIn" style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <SmartTip
                pageId="header_settings"
                title="Konfigurasi Sistem & Kop Surat"
                message="Atur Logo, Teks Header, dan Persentase SHU di sini. Semua perubahan akan langsung berdampak pada laporan PDF dan kalkulasi otomatis."
            />

            <header className="panel-header">
                <div>
                    <h1>⚙️ Pengaturan Sistem</h1>
                    <p className="subtitle">Kustomisasi Kop Surat & Logika Keuangan</p>
                </div>
                <button
                    className={`submit-btn ${saving ? 'loading' : ''}`}
                    onClick={handleSave}
                    disabled={saving}
                    style={{ background: 'var(--success)', minWidth: '150px' }}
                >
                    {saving ? 'Menyimpan...' : '💾 Simpan Perubahan'}
                </button>
            </header>

            <div className="settings-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginTop: '1.5rem' }}>

                {/* Visual Settings: Kop Surat */}
                <section className="card">
                    <h3>🖼️ Identitas & Kop Surat</h3>
                    <div className="logo-upload-zone" style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
                        <div className="logo-box">
                            <label>Logo Koperasi (Kiri)</label>
                            <div className="preview-circle">
                                {settings.logo_koperasi ? <img src={settings.logo_koperasi} alt="Logo" /> : <span>No Logo</span>}
                            </div>
                            <input type="file" onChange={(e) => handleFileChange(e, 'logo_koperasi')} accept="image/*" />
                        </div>
                        <div className="logo-box">
                            <label>Logo KPT (Kanan)</label>
                            <div className="preview-circle">
                                {settings.logo_kpt ? <img src={settings.logo_kpt} alt="Logo" /> : <span>No Logo</span>}
                            </div>
                            <input type="file" onChange={(e) => handleFileChange(e, 'logo_kpt')} accept="image/*" />
                        </div>
                    </div>

                    <div className="header-text-zone">
                        <label>Baris Teks Header (Centered)</label>
                        {settings.header_lines.map((line, idx) => (
                            <input
                                key={idx}
                                className="glass-input mb-2"
                                value={line}
                                onChange={(e) => handleHeaderLineChange(idx, e.target.value)}
                                placeholder={`Baris ${idx + 1}`}
                                style={{ fontSize: idx < 2 ? '1.1rem' : '0.9rem', fontWeight: idx < 2 ? 'bold' : 'normal' }}
                            />
                        ))}
                    </div>

                    <div className="form-group mt-3">
                        <label>Teks Kaki (Footer)</label>
                        <input
                            className="glass-input"
                            value={settings.footer_text}
                            onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
                        />
                    </div>
                </section>

                {/* Financial Logic Settings: SHU Distribution */}
                <section className="card">
                    <h3>🧮 Parameter Pembagian SHU</h3>
                    <p className="text-muted small mb-4">Pastikan total persentase adalah 100% agar sinkron dengan standar pelaporan.</p>

                    <div className="shu-config-form" style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: '1rem', alignItems: 'center' }}>
                        <label>Jasa Modal (Simpanan) %</label>
                        <input type="number" value={settings.shu_config.jasa_modal_percent} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, jasa_modal_percent: Number(e.target.value) } })} />

                        <label>Jasa Usaha (Transaksi) %</label>
                        <input type="number" value={settings.shu_config.jasa_usaha_percent} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, jasa_usaha_percent: Number(e.target.value) } })} />

                        <div style={{ gridColumn: 'span 2', height: '1px', background: 'rgba(255,255,255,0.1)', margin: '10px 0' }} />

                        <label>Dana Cadangan %</label>
                        <input type="number" value={settings.shu_config.dana_cadangan_percent} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, dana_cadangan_percent: Number(e.target.value) } })} />

                        <label>Jasa Pengurus %</label>
                        <input type="number" value={settings.shu_config.jasa_pengurus_percent} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, jasa_pengurus_percent: Number(e.target.value) } })} />

                        <label>Jasa Karyawan %</label>
                        <input type="number" value={settings.shu_config.jasa_karyawan_percent || 0} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, jasa_karyawan_percent: Number(e.target.value) } })} />

                        <label>Dana Sosial %</label>
                        <input type="number" value={settings.shu_config.dana_sosial_percent} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, dana_sosial_percent: Number(e.target.value) } })} />

                        <label>Dana Pendidikan %</label>
                        <input type="number" value={settings.shu_config.dana_pendidikan_percent} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, dana_pendidikan_percent: Number(e.target.value) } })} />

                        <label>Dana Pembangunan Lingkungan %</label>
                        <input type="number" value={settings.shu_config.dana_pembangunan_percent} onChange={(e) => setSettings({ ...settings, shu_config: { ...settings.shu_config, dana_pembangunan_percent: Number(e.target.value) } })} />
                    </div>

                    <div className="total-indicator" style={{
                        marginTop: '2rem',
                        padding: '1rem',
                        borderRadius: '12px',
                        textAlign: 'center',
                        background: totalShuPercent === 100 ? 'rgba(76, 175, 80, 0.1)' : 'rgba(244, 67, 54, 0.1)',
                        border: `1px solid ${totalShuPercent === 100 ? '#4caf50' : '#f44336'}`
                    }}>
                        <span style={{ fontSize: '1rem', fontWeight: 'bold' }}>TOTAL ALOKASI: {totalShuPercent}%</span>
                        {totalShuPercent !== 100 && <p className="small text-red">⚠️ Total harus berjumlah 100%!</p>}
                    </div>

                    <div className="alert-info mt-4">
                        <small>💡 <strong>Info:</strong> Parameter ini akan digunakan di halaman <em>Shu Calculator</em> dan <em>Laporan SHU</em> untuk membagi surplus secara adil.</small>
                    </div>
                </section>
            </div>

            <style jsx>{`
                .preview-circle {
                    width: 100px;
                    height: 100px;
                    border: 2px dashed rgba(255,255,255,0.2);
                    border-radius: 50%;
                    overflow: hidden;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin: 10px 0;
                    background: rgba(255,255,255,0.05);
                }
                .preview-circle img {
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                }
                .logo-box {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                }
                .logo-box label {
                    font-size: 0.8rem;
                    color: var(--text-secondary);
                }
                input[type="file"] {
                    font-size: 0.7rem;
                    width: 100%;
                }
                .text-red { color: #f44336; }
            `}</style>
        </div>
    );
}

export default HeaderSettingsPage;
