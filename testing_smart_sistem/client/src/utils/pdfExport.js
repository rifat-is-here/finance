import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

export const exportToPDF = (title, headers, data, filename) => {
    const doc = new jsPDF();

    // Add Title
    doc.setFontSize(18);
    doc.text('KOPERASI KPT MAJU SEJAHTERA', 105, 15, { align: 'center' });
    
    doc.setFontSize(14);
    doc.text(title, 105, 25, { align: 'center' });
    
    doc.setFontSize(10);
    doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 14, 35);

    // Add Table
    doc.autoTable({
        startY: 40,
        head: [headers],
        body: data,
        theme: 'grid',
        headStyles: { fillColor: [41, 128, 185], textColor: 255 },
        styles: { fontSize: 8 },
        margin: { top: 40 }
    });

    doc.save(`${filename}.pdf`);
};

export const exportPHUToPDF = (phuData, expenses) => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.text('KOPERASI KPT MAJU SEJAHTERA', 105, 15, { align: 'center' });
    doc.setFontSize(14);
    doc.text('LAPORAN PERHITUNGAN HASIL USAHA (PHU)', 105, 25, { align: 'center' });

    // Summary Box
    doc.setDrawColor(0);
    doc.setFillColor(245, 245, 245);
    doc.rect(14, 35, 182, 50, 'F');
    
    doc.setFontSize(10);
    doc.setTextColor(0);
    doc.text(`Pendapatan Kas (Buku Harian): Rp ${phuData.cashIncome.toLocaleString('id-ID')}`, 20, 45);
    doc.text(`Pendapatan Unit Usaha (Penjualan): Rp ${phuData.salesIncome.toLocaleString('id-ID')}`, 20, 52);
    doc.text(`TOTAL PENDAPATAN: Rp ${phuData.income.toLocaleString('id-ID')}`, 20, 62);
    doc.text(`Total Pengeluaran (Operasional): Rp ${phuData.expense.toLocaleString('id-ID')}`, 20, 70);
    
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text(`SURPLUS / HASIL USAHA: Rp ${phuData.surplus.toLocaleString('id-ID')}`, 20, 80);
    doc.text(`STATUS: ${phuData.status.toUpperCase()}`, 150, 80);
    doc.setFont(undefined, 'normal');

    // Detail Expenses Table
    doc.setFontSize(12);
    doc.text('Rincian Biaya & Belanja:', 14, 95);

    const tableData = expenses.map(e => [
        e.date,
        e.category,
        e.item_name,
        `Rp ${e.amount.toLocaleString('id-ID')}`
    ]);

    doc.autoTable({
        startY: 100,
        head: [['Tanggal', 'Kategori', 'Uraian', 'Nominal']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [231, 76, 60] },
        styles: { fontSize: 8 }
    });

    doc.save('Laporan_PHU_KPT_Maju.pdf');
};
