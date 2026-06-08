const XLSX = require('xlsx');

const workbook = XLSX.readFile('d:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx', { cellDates: true });
const data = XLSX.utils.sheet_to_json(workbook.Sheets['Buku Kas Harian'], { header: 1 });

console.log('DETAIL ROW 5-10:\n');

for (let i = 5; i < 11; i++) {
    console.log(`\n=== ROW ${i} ===`);
    const row = data[i];
    if (row) {
        for (let j = 0; j < 12; j++) {
            console.log(`  [${j}]: ${row[j]}`);
        }
    }
}
