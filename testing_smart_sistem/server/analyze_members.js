const XLSX = require('xlsx');

const workbook = XLSX.readFile('d:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx');
const sheet = workbook.Sheets['SW&SS'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

console.log('--- SAMPLE DATA SW&SS (ROWS 1-10) ---');
for(let i=0; i<15; i++) {
    console.log(`Row ${i}:`, JSON.stringify(data[i]));
}
