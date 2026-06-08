const XLSX = require('xlsx');
const path = require('path');

const filePath = 'd:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx';

try {
    const workbook = XLSX.readFile(filePath);
    
    ['Agunan', 'belanja', 'biaya', 'phu'].forEach(name => {
        const worksheet = workbook.Sheets[name];
        if (worksheet) {
            const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            console.log(`\n--- Sheet: ${name} ---`);
            // Show header and first few rows
            data.slice(0, 5).forEach((row, idx) => {
                console.log(`${idx}:`, row);
            });
        }
    });
} catch (err) {
    console.error('Error reading excel:', err.message);
}
