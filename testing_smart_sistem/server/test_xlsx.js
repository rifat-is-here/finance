const XLSX = require('xlsx');

const headers = ['A', 'B'];
const rows = [[1, 2]];
const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Transaksi");

XLSX.writeFile(wb, "test.xlsx");
console.log("File written");
