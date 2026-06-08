import React, { useState, useEffect } from 'react';
import './SmartTip.css';

const SmartTip = ({ pageId, title, message }) => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        // const hasSeenTip = localStorage.getItem(`tip_seen_${pageId}`);
        // if (!hasSeenTip) {
        //     const timer = setTimeout(() => setIsVisible(true), 1500);
        //     return () => clearTimeout(timer);
        // }
        
        // Selalu tampilkan untuk keperluan screenshot laporan
        const timer = setTimeout(() => setIsVisible(true), 1500);
        return () => clearTimeout(timer);
    }, [pageId]);

    const handleGotIt = () => {
        setIsVisible(false);
        // localStorage.setItem(`tip_seen_${pageId}`, 'true');
    };

    if (!isVisible) return null;

    return (
        <div className="smart-tip-overlay">
            <div className="smart-tip-card animate-bounceIn">
                <div className="tip-header">
                    <span className="tip-icon">✨ Smart System Tip</span>
                    <button className="close-tip" onClick={() => setIsVisible(false)}>×</button>
                </div>
                <div className="tip-body">
                    <h4>{title}</h4>
                    <p>{message}</p>
                </div>
                <div className="tip-footer">
                    <button className="got-it-btn" onClick={handleGotIt}>Saya Mengerti</button>
                </div>
            </div>
        </div>
    );
};

export default SmartTip;
