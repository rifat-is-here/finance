const XLSX = require('xlsx');

const workbook = XLSX.readFile('d:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx', { cellDates: true });
const data = XLSX.utils.sheet_to_json(workbook.Sheets['Buku Kas Harian'], { header: 1 });

console.log('CEK SEMUA TANGGAL DI ROW 7-75:\n');

for (let i = 7; i < 75; i++) {
    const row = data[i];
    if (row && row[1]) {
        const tgl = row[0];
        let dateInfo = '';
        
        if (tgl instanceof Date) {
            dateInfo = `${tgl.getFullYear()}-${String(tgl.getMonth() + 1).padStart(2, '0')}-${String(tgl.getDate()).padStart(2, '0')}`;
        } else {
            dateInfo = String(tgl);
        }
        
        const desc = String(row[1]).substring(0, 50);
        console.log(`Row ${String(i).padStart(3)}: ${dateInfo.padEnd(12)} | ${desc}`);
    }
}
