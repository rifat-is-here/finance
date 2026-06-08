import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './HelpCenter.css';

const API_URL = 'http://localhost:4000/api';

const HelpCenter = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchType, setSearchType] = useState('auto'); // auto, knowledge, ai, command

    useEffect(() => {
        if (isOpen && query.length > 1) {
            const delayDebounceFn = setTimeout(() => {
                handleSmartSearch();
            }, 300);
            return () => clearTimeout(delayDebounceFn);
        } else if (query.length <= 1) {
            setResults([]);
            setSearchType('auto');
        }
    }, [query, isOpen]);

    const parseCommand = (q) => {
        const lower = q.toLowerCase();
        
        // Pattern: "cari member [ID]" atau "carikan member [ID]"
        const memberPattern = /(?:cari|carikan|tampilkan|lihat)\s+(?:member|anggota|data member)\s+(?:dengan\s+)?(?:id\s+)?(\S+)/i;
        const memberMatch = q.match(memberPattern);
        if (memberMatch) {
            return { type: 'member', id: memberMatch[1] };
        }
        
        // Pattern: "cari transaksi [tanggal/id/keyword]"
        const transPattern = /(?:cari|carikan|tampilkan)\s+(?:transaksi|kas)\s+(.+)/i;
        const transMatch = q.match(transPattern);
        if (transMatch) {
            return { type: 'transaction', keyword: transMatch[1] };
        }
        
        // Pattern: "total [kategori]" atau "berapa [kategori]"
        const totalPattern = /(?:total|berapa|jumlah)\s+(simpanan|hutang|biaya|penjualan|belanja|piutang)/i;
        const totalMatch = q.match(totalPattern);
        if (totalMatch) {
            return { type: 'total', category: totalMatch[1] };
        }
        
        return null;
    };

    const executeCommand = async (command) => {
        setLoading(true);
        setSearchType('command');
        
        try {
            if (command.type === 'member') {
                const res = await axios.get(`${API_URL}/members`);
                const member = res.data.find(m => 
                    m.nomor_anggota_string?.toLowerCase() === command.id.toLowerCase() ||
                    m.name?.toLowerCase().includes(command.id.toLowerCase())
                );
                
                if (member) {
                    setResults([{
                        type: 'member_detail',
                        data: member,
                        message: `Ditemukan anggota: ${member.name}`
                    }]);
                } else {
                    setResults([{
                        type: 'error',
                        message: `Anggota dengan ID "${command.id}" tidak ditemukan.`
                    }]);
                }
            } else if (command.type === 'transaction') {
                const res = await axios.get(`${API_URL}/transactions`);
                const keyword = command.keyword.toLowerCase();
                const filtered = res.data.filter(t => 
                    t.description?.toLowerCase().includes(keyword) ||
                    t.date?.includes(keyword)
                ).slice(0, 10);
                
                if (filtered.length > 0) {
                    setResults([{
                        type: 'transactions',
                        data: filtered,
                        message: `Ditemukan ${filtered.length} transaksi`
                    }]);
                } else {
                    setResults([{
                        type: 'error',
                        message: `Tidak ditemukan transaksi dengan "${command.keyword}"`
                    }]);
                }
            } else if (command.type === 'total') {
                const res = await axios.get(`${API_URL}/transactions`);
                const categoryMap = {
                    'simpanan': 'Simpan',
                    'hutang': 'Hutang',
                    'biaya': 'Biaya',
                    'penjualan': 'Penjualan',
                    'belanja': 'Belanja',
                    'piutang': 'Piutang'
                };
                
                const targetCat = categoryMap[command.category.toLowerCase()];
                const filtered = res.data.filter(t => 
                    t.categories && t.categories.includes(targetCat)
                );
                
                const totalDebit = filtered.reduce((sum, t) => sum + (t.debit || 0), 0);
                const totalCredit = filtered.reduce((sum, t) => sum + (t.credit || 0), 0);
                
                setResults([{
                    type: 'summary',
                    category: targetCat,
                    count: filtered.length,
                    totalDebit,
                    totalCredit,
                    message: `Total ${targetCat}: ${filtered.length} transaksi`
                }]);
            }
        } catch (e) {
            setResults([{ type: 'error', message: 'Gagal mengeksekusi perintah: ' + e.message }]);
        } finally {
            setLoading(false);
        }
    };

    const handleSmartSearch = async () => {
        setLoading(true);
        
        // Step 1: Check for command pattern
        const command = parseCommand(query);
        if (command) {
            await executeCommand(command);
            return;
        }
        
        // Step 2: Search knowledge base (non-AI)
        try {
            const res = await axios.get(`${API_URL}/system/knowledge?q=${query}`);
            if (res.data && res.data.length > 0) {
                setSearchType('knowledge');
                setResults(res.data);
                setLoading(false);
                return;
            }
        } catch (e) {
            console.error('Knowledge search failed:', e);
        }
        
        // Step 3: Check if complex question needs AI
        const complexPatterns = [
            /bagaimana/i, /mengapa/i, /kenapa/i, /jelaskan/i, /apa perbedaan/i,
            /cara/i, /analisa/i, /prediksi/i, /rekomendasi/i
        ];
        
        const needsAI = complexPatterns.some(pattern => pattern.test(query));
        
        if (needsAI) {
            // Use AI for complex questions
            try {
                const res = await axios.post(`${API_URL}/ai/help-assistant`, {
                    question: query
                });
                setSearchType('ai');
                setResults([{
                    type: 'ai_answer',
                    content: res.data.answer,
                    source: 'AI Assistant'
                }]);
            } catch (e) {
                setResults([{ type: 'error', message: 'AI tidak tersedia saat ini.' }]);
            }
        } else {
            setResults([{ 
                type: 'no_results', 
                message: 'Tidak ditemukan hasil. Coba perintah seperti:\n• "Cari member ID xxx"\n• "Total biaya"\n• "Carikan transaksi januari"' 
            }]);
        }
        
        setLoading(false);
    };

    const renderResult = (item, i) => {
        if (item.type === 'member_detail') {
            return (
                <div key={i} className="help-item command-result animate-fadeIn">
                    <div style={{background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '1rem', borderRadius: '8px'}}>
                        <h4>👤 {item.data.name}</h4>
                        <p><strong>ID:</strong> {item.data.nomor_anggota_string}</p>
                        <p><strong>No KTP:</strong> {item.data.ktp || '-'}</p>
                        <p><strong>Jabatan:</strong> {item.data.jabatan || '-'}</p>
                        <p><strong>Kelompok:</strong> {item.data.kelompok || '-'}</p>
                        <p><strong>Alamat:</strong> {item.data.tempat_tinggal || '-'}</p>
                    </div>
                </div>
            );
        }
        
        if (item.type === 'transactions') {
            return (
                <div key={i} className="help-item command-result animate-fadeIn">
                    <h4>📝 {item.message}</h4>
                    <div style={{maxHeight: '300px', overflowY: 'auto'}}>
                        {item.data.map((t, idx) => (
                            <div key={idx} style={{padding: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)'}}>
                                <div><strong>{new Date(t.date).toLocaleDateString('id-ID')}</strong> - {t.description}</div>
                                <small>Debit: Rp {(t.debit || 0).toLocaleString('id-ID')} | Kredit: Rp {(t.credit || 0).toLocaleString('id-ID')}</small>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (item.type === 'summary') {
            return (
                <div key={i} className="help-item command-result animate-fadeIn">
                    <div style={{background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', color: 'white', padding: '1.5rem', borderRadius: '8px'}}>
                        <h4>📊 {item.category}</h4>
                        <p><strong>Total Transaksi:</strong> {item.count}</p>
                        <p><strong>Total Debit:</strong> Rp {item.totalDebit.toLocaleString('id-ID')}</p>
                        <p><strong>Total Kredit:</strong> Rp {item.totalCredit.toLocaleString('id-ID')}</p>
                        <p><strong>Selisih:</strong> Rp {(item.totalDebit - item.totalCredit).toLocaleString('id-ID')}</p>
                    </div>
                </div>
            );
        }
        
        if (item.type === 'ai_answer') {
            return (
                <div key={i} className="help-item ai-result animate-fadeIn">
                    <span className="category-tag ai">🤖 AI Assistant</span>
                    <div style={{marginTop: '0.5rem', whiteSpace: 'pre-wrap'}}>{item.content}</div>
                </div>
            );
        }
        
        if (item.type === 'error') {
            return (
                <div key={i} className="help-item error-result animate-fadeIn">
                    <p>⚠️ {item.message}</p>
                </div>
            );
        }
        
        if (item.type === 'no_results') {
            return (
                <div key={i} className="no-results animate-fadeIn">
                    <p style={{whiteSpace: 'pre-wrap'}}>{item.message}</p>
                </div>
            );
        }
        
        // Knowledge base result
        return (
            <div key={i} className="help-item animate-fadeIn">
                <span className={`category-tag ${item.category?.toLowerCase()}`}>{item.category}</span>
                <h4>{item.topic}</h4>
                <p>{item.content}</p>
            </div>
        );
    };

    return (
        <>
            {/* Floating Button */}
            <div className={`help-fab ${isOpen ? 'active' : ''}`} onClick={() => setIsOpen(!isOpen)}>
                <span className="help-icon">{isOpen ? '×' : '❓'}</span>
                <span className="help-text">Bantuan AI</span>
            </div>

            {/* Help Modal */}
            {isOpen && (
                <div className="help-modal-panel animate-slideInRight">
                    <div className="help-header">
                        <h3>🤖 Smart Assistant</h3>
                        <p>Cari data atau tanya AI</p>
                    </div>
                    
                    <div className="help-search-box">
                        <input 
                            type="text" 
                            placeholder='Coba: "Cari member ID xxx" atau "Total biaya"' 
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSmartSearch()}
                            autoFocus
                        />
                    </div>

                    <div className="help-results">
                        {loading && <div className="loading-dots">Memproses...</div>}
                        
                        {!loading && results.length > 0 && results.map((item, i) => renderResult(item, i))}

                        {!loading && query.length <= 1 && (
                            <div className="help-guide">
                                <h5>💡 Contoh Perintah:</h5>
                                <ul>
                                    <li><code>Cari member ID 001</code> - Lihat detail anggota</li>
                                    <li><code>Total biaya</code> - Ringkasan kategori</li>
                                    <li><code>Carikan transaksi januari</code> - Cari transaksi</li>
                                    <li><code>Bagaimana cara hitung SHU?</code> - Tanya AI</li>
                                </ul>
                                <h5 style={{marginTop: '1rem'}}>⚡ Fitur Cepat:</h5>
                                <ul>
                                    <li>💡 <b>Double-Click</b> pada tabel untuk edit</li>
                                    <li>🖱️ <b>Klik Kanan</b> untuk menu konteks</li>
                                    <li>🔍 <b>Cari Atribut</b> untuk filter kategori</li>
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};

export default HelpCenter;
