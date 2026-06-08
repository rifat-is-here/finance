const XLSX = require('xlsx');

const workbook = XLSX.readFile('d:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx', { cellDates: true });
const data = XLSX.utils.sheet_to_json(workbook.Sheets['Buku Kas Harian'], { header: 1 });

console.log('Mencari "Saldo Bulan Desember 2022"...\n');

for (let i = 0; i < 20; i++) {
    const row = data[i];
    if (row && row[1]) {
        const ket = String(row[1]);
        if (ket.includes('Saldo') || ket.includes('Desember')) {
            console.log(`Row ${i}: ${ket}`);
            console.log(`  Tanggal: ${row[0]}`);
            console.log(`  MASUK: ${row[2]}`);
            console.log(`  KELUAR: ${row[3]}`);
            console.log(`  SALDO: ${row[4]}`);
            console.log('');
        }
    }
}
