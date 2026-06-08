import React, { useState } from 'react';
import SwSsPage from './SwSsPage';
import MemberSavingsMatrix from './MemberSavingsMatrix';

function SavingsManager() {
    const [view, setView] = useState('list'); // 'list' or 'matrix'

    return (
        <div className="savings-manager-container animate-fadeIn">
            <div className="nav-links" style={{marginBottom: '1rem', justifyContent: 'flex-start', background: 'rgba(255,255,255,0.05)', padding: '0.5rem', borderRadius: '15px'}}>
                <button 
                    className={view === 'list' ? 'active' : ''} 
                    onClick={() => setView('list')}
                >
                    📝 Detail Transaksi (Log)
                </button>
                <button 
                    className={view === 'matrix' ? 'active' : ''} 
                    onClick={() => setView('matrix')}
                >
                    📊 Matriks Bulanan (Rekap)
                </button>
            </div>

            {view === 'list' ? <SwSsPage /> : <MemberSavingsMatrix />}
        </div>
    );
}

export default SavingsManager;
