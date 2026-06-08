import React from 'react';

/**
 * Currency Input Component with Thousand Separator
 * Format: 1.000.000 (Indonesian style)
 */
function CurrencyInput({ value, onChange, placeholder = "0", label, ...props }) {
    
    // Format number to string with thousand separator
    // Format number to string with thousand separator
    const formatNumber = (num) => {
        if (!num && num !== 0) return '';
        const str = num.toString();
        const isNegative = str.startsWith('-');
        const cleanStr = str.replace(/\D/g, ''); 
        
        if (!cleanStr) return isNegative ? '-' : '';

        const formatted = parseInt(cleanStr).toLocaleString('id-ID');
        return isNegative ? '-' + formatted : formatted;
    };

    // Parse formatted string to number
    const parseNumber = (str) => {
        if (!str) return '';
        const isNegative = str.startsWith('-');
        
        // Remove everything that is not a digit
        const cleaned = str.replace(/\D/g, '');
        
        if (!cleaned) return isNegative ? '-' : '';
        
        // Return raw numeric string with dash if negative
        return isNegative ? '-' + cleaned : cleaned;
    };

    const handleChange = (e) => {
        const inputValue = e.target.value;
        const numericValue = parseNumber(inputValue);
        onChange(numericValue);
    };

    const displayValue = formatNumber(value);

    return (
        <div className="form-group">
            {label && <label>{label}</label>}
            <input
                type="text"
                inputMode="numeric"
                value={displayValue}
                onChange={handleChange}
                placeholder={placeholder}
                {...props}
            />
        </div>
    );
}

export default CurrencyInput;
