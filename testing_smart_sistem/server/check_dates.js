const XLSX = require('xlsx');

const workbook = XLSX.readFile('d:/testing_smart_sistem/1A. Laporan keuangan 2023 c.xlsx', { cellDates: true });
const data = XLSX.utils.sheet_to_json(workbook.Sheets['Buku Kas Harian'], { header: 1 });

console.log('CEK TANGGAL ROW 7-10:\n');

for (let i = 7; i < 11; i++) {
    const row = data[i];
    if (row) {
        const tgl = row[0];
        console.log(`\nRow ${i}:`);
        console.log(`  Tanggal raw: ${tgl}`);
        console.log(`  Type: ${typeof tgl}`);
        if (tgl instanceof Date) {
            console.log(`  Year: ${tgl.getFullYear()}`);
            console.log(`  Month: ${tgl.getMonth() + 1}`);
            console.log(`  ISO: ${tgl.toISOString()}`);
        }
        console.log(`  Keterangan: ${row[1]}`);
    }
}
