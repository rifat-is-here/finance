/**
 * 📄 PROFESSIONAL PDF EXPORT SERVICE
 * High-precision A4 Portrait layout with standard 1-inch margins (72pt)
 */

const PDFDocument = require('pdfkit');
const mongoose = require('mongoose');
const { SystemSettings } = require('../models');

class PDFExportService {
    constructor() {
        this.MARGIN = 72; // Standard 1 inch
        this.PAGE_WIDTH = 595.28; // A4 Portrait
        this.PAGE_HEIGHT = 841.89;
        this.CONTENT_WIDTH = this.PAGE_WIDTH - (this.MARGIN * 2);
    }

    /**
     * Add professional header
     */
    addHeader(doc, title, subtitle = '', letterData = null, settings = { header_lines: [] }) {

        const margin = this.MARGIN;
        const width = this.PAGE_WIDTH;
        let currentY = doc.y;

        // --- 2. Draw Logos (If present) ---
        if (settings.logo_koperasi) {
            try {
                const imgBuffer = Buffer.from(settings.logo_koperasi.split(',')[1] || settings.logo_koperasi, 'base64');
                doc.image(imgBuffer, margin, currentY - 5, { width: 50, height: 50 });
            } catch (e) { console.error('Error rendering logo_koperasi'); }
        }

        if (settings.logo_kpt) {
            try {
                const imgBuffer = Buffer.from(settings.logo_kpt.split(',')[1] || settings.logo_kpt, 'base64');
                doc.image(imgBuffer, width - margin - 50, currentY - 5, { width: 50, height: 50 });
            } catch (e) { console.error('Error rendering logo_kpt'); }
        }

        // --- 3. Draw Main Instancy Text (Center Bold) ---
        doc.font('Helvetica-Bold');
        const headerLines = settings.header_lines && settings.header_lines.length > 0 
            ? settings.header_lines 
            : ['KOPERASI PRODUKSI TERNAK', 'MAJU SEJAHTERA', 'Kecamatan Tanjungsari Kabupaten Lampung Selatan'];

        headerLines.forEach((line, idx) => {
            const fontSize = idx < 2 ? 14 : 9;
            doc.fontSize(fontSize).text(line, margin, currentY, { align: 'center', width: this.CONTENT_WIDTH });
            currentY += fontSize + 3;
        });

        // --- 4. Draw Thick Separator Line ---
        currentY += 5;
        doc.moveTo(margin, currentY)
           .lineTo(width - margin, currentY)
           .lineWidth(2)
           .stroke();
        
        currentY += 10;
        doc.y = currentY;

        // --- 5. Draw Letter Metadata (Date, Number, Recipient) ---
        if (letterData) {
            const rowY = doc.y;
            const today = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
            const tempatTanggal = `${letterData.tempat || 'Tanjungsari'}, ${today}`;
            
            doc.fontSize(10).font('Helvetica');
            
            // Date on Right
            doc.text(tempatTanggal, margin, rowY, { align: 'right' });
            
            const metadataY = rowY + 15;
            // Left Metadata
            doc.text(`Nomor     : ${letterData.nomor || '-'}`, margin, metadataY);
            doc.text(`Lampiran  : ${letterData.lampiran || '-'}`, margin, metadataY + 15);
            doc.text(`Perihal     : ${letterData.perihal || '-'}`, margin, metadataY + 30);
            
            // Recipient on Right (aligned with metadata block)
            const recipientX = margin + (this.CONTENT_WIDTH * 0.6);
            doc.text('Kepada Yth.', recipientX, metadataY);
            const kepadaLines = (letterData.kepada || 'Seluruh Anggota').split('\n');
            let kepY = metadataY + 15;
            kepadaLines.forEach(line => {
                doc.text(line, recipientX, kepY);
                kepY += 12;
            });
            doc.text('di Tempat', recipientX, kepY);

            doc.y = Math.max(metadataY + 50, kepY + 15);
            
            // --- X. Dynamic Opening Paragraph ---
            let openingText = "Bersama surat ini, kami sampaikan laporan terkait aktivitas Koperasi.";
            const tLower = title.toLowerCase();
            if (tLower.includes('buku kas')) {
                 openingText = `Sebagai bentuk transparansi dan pertanggungjawaban administratif Pengurus dan Bendahara Koperasi Produksi Ternak (KPT) Maju Sejahtera, bersama ini kami lampirkan dokumen ${title} untuk menjadi bahan periksa dan evaluasi bersama.`;
            } else if (tLower.includes('shu') || tLower.includes('hasil usaha')) {
                 openingText = `Sesuai dengan ketentuan Pasal 30 Undang-Undang Koperasi dan hasil pembukuan tahun berjalan, bersama ini kami sampaikan Rincian Sisa Hasil Usaha (SHU) KPT Maju Sejahtera. Laporan ini mencakup rincian pendapatan, biaya operasional, dan proporsi indeksasi pembagian kepada tiap anggota.`;
            } else if (tLower.includes('simpanan')) {
                 openingText = `Guna memberikan laporan mutasi keuangan yang transparan, berikut adalah rincian data Mutasi ${title} seluruh anggota KPT Maju Sejahtera yang tercatat hingga periode ini.`;
            } else if (tLower.includes('agunan') || tLower.includes('jaminan')) {
                 openingText = `Berikut adalah rincian inventarisasi aset dan jaminan (Agunan) anggota KPT Maju Sejahtera beserta nilai taksiran sistem yang terekam pada pembukuan.`;
            }
            
            doc.moveDown(1);
            doc.fontSize(10).font('Helvetica').text('Dengan hormat,', margin, doc.y);
            doc.moveDown(0.5);
            doc.text(openingText, { align: 'justify' });
            doc.moveDown(1);
        }

        // --- 6. Report Title ---
        doc.moveDown(1);
        doc.fontSize(16).font('Helvetica-Bold').text(title, { align: 'center' });
        if (subtitle) {
            doc.fontSize(10).font('Helvetica').text(subtitle, { align: 'center' });
        }
        doc.moveDown(1);
    }

    /**
     * Add professional footer
     */
    addFooter(doc, pageNumber) {
        const bottom = this.PAGE_HEIGHT - 40;
        
        doc.moveTo(this.MARGIN, bottom - 10)
           .lineTo(this.PAGE_WIDTH - this.MARGIN, bottom - 10)
           .lineWidth(0.5)
           .strokeColor('#cccccc')
           .stroke();

        doc.fontSize(8)
           .font('Helvetica')
           .fillColor('#666666')
           .text(
               `Generated: ${new Date().toLocaleString('id-ID')} | Halaman ${pageNumber}`,
               this.MARGIN,
               bottom,
               { align: 'center', width: this.CONTENT_WIDTH }
           );
    }

    /**
     * Format currency (Indonesian Rupiah)
     */
    formatCurrency(amount) {
        if (amount === 0) return 'Rp 0';
        if (!amount) return '-';
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(amount);
    }

    /**
     * Export Buku Kas Harian - Portrait A4
     */
    async exportBukuKas(startDate, endDate, letterData = null) {
        const Transaction = mongoose.model('Transaction');
        
        // Use string comparison since date in MongoDB is String
        const transactions = await Transaction.find({
            date: { 
                $gte: startDate, 
                $lte: endDate 
            }
        }).sort({ date: 1 });
        
        let settings = { header_lines: [] };
        try { settings = await SystemSettings.findOne() || { header_lines: [] }; } catch(e){}

        
        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({ 
                    size: 'A4',
                    margin: this.MARGIN,
                    info: { Title: 'Buku Kas Harian', Author: 'Smart Sistem KPT' }
                });
                
                const chunks = [];
                doc.on('data', chunk => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                
                let pageNumber = 1;
                this.addHeader(doc, 'LAPORAN BUKU KAS HARIAN', `Periode: ${startDate} s/d ${endDate}`, letterData, settings);
                
                // Table Configuration - Standard Portrait
                const colWidths = {
                    no: 25,
                    date: 65,
                    desc: 146,
                    in: 70,
                    out: 70,
                    bal: 75
                };
                
                // Table Header
                let x = this.MARGIN;
                const headerY = doc.y;
                doc.fontSize(9).font('Helvetica-Bold').fillColor('#000000');
                
                doc.text('No', x, headerY, { width: colWidths.no }); x += colWidths.no;
                doc.text('Tanggal', x, headerY, { width: colWidths.date }); x += colWidths.date;
                doc.text('Uraian Transaksi', x, headerY, { width: colWidths.desc }); x += colWidths.desc;
                doc.text('Debit (+)', x, headerY, { width: colWidths.in, align: 'right' }); x += colWidths.in;
                doc.text('Kredit (-)', x, headerY, { width: colWidths.out, align: 'right' }); x += colWidths.out;
                doc.text('Saldo', x, headerY, { width: colWidths.bal, align: 'right' });
                
                doc.moveDown(0.5);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(0.8).stroke();
                doc.moveDown(0.5);
                
                // Rows
                doc.font('Helvetica').fontSize(8);
                let totalDebit = 0;
                let totalCredit = 0;
                let lastBalance = 0;
                let i = 1;

                if (transactions.length === 0) {
                    doc.moveDown();
                    doc.text('TIDAK ADA DATA UNTUK PERIODE INI', { align: 'center' });
                }

                for (const tx of transactions) {
                    if (doc.y > 720) {
                        this.addFooter(doc, pageNumber++);
                        doc.addPage();
                        this.addHeader(doc, 'LAPORAN BUKU KAS HARIAN (Lanjutan)', '', null, settings);
                        
                        x = this.MARGIN;
                        doc.fontSize(9).font('Helvetica-Bold');
                        doc.text('No', x, doc.y, { width: colWidths.no }); x += colWidths.no;
                        doc.text('Tanggal', x, doc.y, { width: colWidths.date }); x += colWidths.date;
                        doc.text('Uraian Transaksi', x, doc.y, { width: colWidths.desc }); x += colWidths.desc;
                        doc.text('Debit', x, doc.y, { width: colWidths.in, align: 'right' }); x += colWidths.in;
                        doc.text('Kredit', x, doc.y, { width: colWidths.out, align: 'right' }); x += colWidths.out;
                        doc.text('Saldo', x, doc.y, { width: colWidths.bal, align: 'right' });
                        doc.moveDown(0.3);
                        doc.font('Helvetica').fontSize(8);
                    }

                    const rowY = doc.y;
                    x = this.MARGIN;
                    
                    doc.text(i++, x, rowY, { width: colWidths.no }); x += colWidths.no;
                    doc.text(tx.date, x, rowY, { width: colWidths.date }); x += colWidths.date;
                    doc.text(tx.description.substring(0, 45), x, rowY, { width: colWidths.desc }); x += colWidths.desc;
                    doc.text(tx.debit > 0 ? this.formatCurrency(tx.debit) : '-', x, rowY, { width: colWidths.in, align: 'right' }); x += colWidths.in;
                    doc.text(tx.credit > 0 ? this.formatCurrency(tx.credit) : '-', x, rowY, { width: colWidths.out, align: 'right' }); x += colWidths.out;
                    doc.text(this.formatCurrency(tx.balance), x, rowY, { width: colWidths.bal, align: 'right' });
                    
                    totalDebit += tx.debit;
                    totalCredit += tx.credit;
                    lastBalance = tx.balance;
                    doc.moveDown(1.2);
                }
                
                // Final Summary Line
                doc.moveDown(0.5);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1).stroke();
                doc.moveDown(0.5);
                
                const summaryY = doc.y;
                doc.font('Helvetica-Bold').fontSize(9);
                doc.text('TOTAL PERIODE INI', this.MARGIN, summaryY, { width: colWidths.no + colWidths.date + colWidths.desc });
                
                let sumX = this.MARGIN + colWidths.no + colWidths.date + colWidths.desc;
                doc.text(this.formatCurrency(totalDebit), sumX, summaryY, { width: colWidths.in, align: 'right' }); sumX += colWidths.in;
                doc.text(this.formatCurrency(totalCredit), sumX, summaryY, { width: colWidths.out, align: 'right' }); sumX += colWidths.out;
                doc.text(this.formatCurrency(lastBalance), sumX, summaryY, { width: colWidths.bal, align: 'right' });
                
                this.addFooter(doc, pageNumber);
                doc.end();
            } catch (err) { reject(err); }
        });
    }

    /**
     * Export Rekap Bulanan - Portrait A4
     */
    async exportMonthlyRecap(year, letterData = null) {
        const Transaction = mongoose.model('Transaction');
        
        // String comparison for year filter
        const transactions = await Transaction.find({
            date: { 
                $gte: `${year}-01-01`, 
                $lte: `${year}-12-31` 
            }
        }).sort({ date: 1 });

        let settings = { header_lines: [] };
        try { settings = await SystemSettings.findOne() || { header_lines: [] }; } catch(e){}

        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({ size: 'A4', margin: this.MARGIN });
                const chunks = [];
                doc.on('data', chunk => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));

                this.addHeader(doc, 'REKAPITULASI KAS BULANAN', `Tahun Anggaran: ${year}`, letterData, settings);

                const colWidths = {
                    month: 90,
                    start: 85,
                    in: 85,
                    out: 85,
                    end: 85,
                    count: 21
                };

                // Table Header
                let x = this.MARGIN;
                doc.fontSize(9).font('Helvetica-Bold');
                doc.text('Bulan', x, doc.y, { width: colWidths.month }); x += colWidths.month;
                doc.text('Saldo Awal', x, doc.y, { width: colWidths.start, align: 'right' }); x += colWidths.start;
                doc.text('Masuk (+)', x, doc.y, { width: colWidths.in, align: 'right' }); x += colWidths.in;
                doc.text('Keluar (-)', x, doc.y, { width: colWidths.out, align: 'right' }); x += colWidths.out;
                doc.text('Saldo Akhir', x, doc.y, { width: colWidths.end, align: 'right' }); x += colWidths.end;
                doc.text('Qty', x, doc.y, { width: colWidths.count, align: 'right' });

                doc.moveDown(0.5);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).stroke();
                doc.moveDown(0.5);

                doc.font('Helvetica').fontSize(8);
                
                for (let i = 0; i < 12; i++) {
                    const monthStr = (i + 1).toString().padStart(2, '0');
                    const key = `${year}-${monthStr}`;
                    const monthlyTrans = transactions.filter(t => t.date.startsWith(key));
                    
                    const totalIn = monthlyTrans.reduce((a, b) => a + (b.debit || 0), 0);
                    const totalOut = monthlyTrans.reduce((a, b) => a + (b.credit || 0), 0);
                    const sorted = monthlyTrans.sort((a, b) => new Date(a.date) - new Date(b.date));
                    const endBalance = sorted.length > 0 ? sorted[sorted.length - 1].balance : 0;
                    const startBalance = endBalance - totalIn + totalOut;

                    const rowY = doc.y;
                    x = this.MARGIN;
                    const monthName = new Date(2000, i).toLocaleString('id-ID', { month: 'long' });

                    doc.text(monthName, x, rowY, { width: colWidths.month }); x += colWidths.month;
                    doc.text(this.formatCurrency(startBalance), x, rowY, { width: colWidths.start, align: 'right' }); x += colWidths.start;
                    doc.text(this.formatCurrency(totalIn), x, rowY, { width: colWidths.in, align: 'right' }); x += colWidths.in;
                    doc.text(this.formatCurrency(totalOut), x, rowY, { width: colWidths.out, align: 'right' }); x += colWidths.out;
                    doc.text(this.formatCurrency(endBalance), x, rowY, { width: colWidths.end, align: 'right' }); x += colWidths.end;
                    doc.text(monthlyTrans.length.toString(), x, rowY, { width: colWidths.count, align: 'right' });
                    
                    doc.moveDown(1.5);
                }

                doc.moveDown();
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).stroke();
                
                this.addFooter(doc, 1);
                doc.end();
            } catch (err) { reject(err); }
        });
    }

    /**
     * Export Laporan SHU - Portrait A4
     */
    async exportSHU(year, letterData = null) {
        const Transaction = mongoose.model('Transaction');
        
        // String comparison
        const transactions = await Transaction.find({
            date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` }
        }).sort({ date: 1 });
        
        let settings = { header_lines: [] };
        try { settings = await SystemSettings.findOne() || { header_lines: [] }; } catch(e){}

        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({ size: 'A4', margin: this.MARGIN });
                const chunks = [];
                doc.on('data', chunk => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                
                this.addHeader(doc, 'LAPORAN SISA HASIL USAHA (SHU)', `Tahun Buku: ${year}`, letterData, settings);
                
                let totalPendapatan = 0;
                let totalBiaya = 0;
                const pendapatanByCategory = {};
                const biayaByCategory = {};
                
                for (const tx of transactions) {
                    const cat = tx.category || 'Lain-lain';
                    if (tx.debit > 0) {
                        totalPendapatan += tx.debit;
                        pendapatanByCategory[cat] = (pendapatanByCategory[cat] || 0) + tx.debit;
                    }
                    if (tx.credit > 0) {
                        totalBiaya += tx.credit;
                        biayaByCategory[cat] = (biayaByCategory[cat] || 0) + tx.credit;
                    }
                }
                
                const shu = totalPendapatan - totalBiaya;
                
                // Section 1: Pendapatan
                doc.fontSize(11).font('Helvetica-Bold').text('A. PENDAPATAN', this.MARGIN, doc.y);
                doc.moveDown(0.5);
                doc.fontSize(9).font('Helvetica');
                
                for (const [category, amount] of Object.entries(pendapatanByCategory)) {
                    doc.text(`${category}`, this.MARGIN + 20, doc.y, { continued: true });
                    doc.text(`${this.formatCurrency(amount)}`, { align: 'right' });
                    doc.moveDown(0.3);
                }
                
                doc.moveDown(0.5);
                doc.font('Helvetica-Bold').text('TOTAL PENDAPATAN:', this.MARGIN + 20, doc.y, { continued: true });
                doc.text(this.formatCurrency(totalPendapatan), { align: 'right' });
                doc.moveDown(1.5);
                
                // Section 2: Biaya
                doc.fontSize(11).font('Helvetica-Bold').text('B. BIAYA OPERASIONAL', this.MARGIN, doc.y);
                doc.moveDown(0.5);
                doc.fontSize(9).font('Helvetica');
                
                for (const [category, amount] of Object.entries(biayaByCategory)) {
                    doc.text(`${category}`, this.MARGIN + 20, doc.y, { continued: true });
                    doc.text(`${this.formatCurrency(amount)}`, { align: 'right' });
                    doc.moveDown(0.3);
                }
                
                doc.moveDown(0.5);
                doc.font('Helvetica-Bold').text('TOTAL BIAYA:', this.MARGIN + 20, doc.y, { continued: true });
                doc.text(this.formatCurrency(totalBiaya), { align: 'right' });
                doc.moveDown(2);
                
                // Final SHU
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1.5).stroke();
                doc.moveDown(0.5);
                doc.fontSize(12).font('Helvetica-Bold').text('SISA HASIL USAHA (SHU):', this.MARGIN, doc.y, { continued: true });
                doc.text(this.formatCurrency(shu), { align: 'right' });
                
                doc.fontSize(10).font('Helvetica').text(`Status Keuangan: ${shu >= 0 ? 'Surplus (Laba)' : 'Defisit (Rugi)'}`, this.MARGIN, doc.y + 5);
                doc.moveDown(2);

                if (shu > 0) {
                    // Fetch settings again for allocation percentages
                    if (settings && settings.shu_config) {
                        const conf = settings.shu_config;
                        doc.fontSize(11).font('Helvetica-Bold').text('C. ALOKASI PEMBAGIAN SHU (SURPLUS)', this.MARGIN, doc.y);
                        doc.moveDown(0.5);
                        doc.fontSize(9).font('Helvetica');

                        const allocations = [
                            { label: `Dana Cadangan (${conf.dana_cadangan_percent}%)`, val: (shu * conf.dana_cadangan_percent) / 100 },
                            { label: `Jasa Modal (${conf.jasa_modal_percent}%)`, val: (shu * conf.jasa_modal_percent) / 100 },
                            { label: `Jasa Usaha (${conf.jasa_usaha_percent}%)`, val: (shu * conf.jasa_usaha_percent) / 100 },
                            { label: `Jasa Pengurus (${conf.jasa_pengurus_percent}%)`, val: (shu * conf.jasa_pengurus_percent) / 100 },
                            { label: `Gaji (Jasa) Karyawan (${conf.jasa_karyawan_percent}%)`, val: (shu * conf.jasa_karyawan_percent) / 100 },
                            { label: `Dana Pendidikan (${conf.dana_pendidikan_percent}%)`, val: (shu * conf.dana_pendidikan_percent) / 100 },
                            { label: `Dana Sosial (${conf.dana_sosial_percent}%)`, val: (shu * conf.dana_sosial_percent) / 100 },
                            { label: `Dana Pembangunan (${conf.dana_pembangunan_percent}%)`, val: (shu * conf.dana_pembangunan_percent) / 100 }
                        ];

                        allocations.forEach(item => {
                            doc.text(item.label, this.MARGIN + 20, doc.y, { continued: true });
                            doc.text(this.formatCurrency(item.val), { align: 'right' });
                            doc.moveDown(0.3);
                        });
                        
                        doc.moveDown(0.5);
                        doc.moveTo(this.MARGIN + 20, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(0.5).stroke();
                        doc.moveDown(0.5);
                        doc.font('Helvetica-Bold').text('TOTAL ALOKASI (100%):', this.MARGIN + 20, doc.y, { continued: true });
                        doc.text(this.formatCurrency(shu), { align: 'right' });
                    }
                }
                
                this.addFooter(doc, 1);
                doc.end();
            } catch (err) { reject(err); }
        });
    }

    /**
     * Export Laporan Per Member - Portrait A4
     */
    async exportMemberReport(memberId, memberData, letterData = null) {
        const Savings = mongoose.model('Savings');
        
        // Use String comparison if date is string, or handle accordingly
        const savings = await Savings.find({ memberId }).sort({ date: 1 });
        
        let settings = { header_lines: [] };
        try { settings = await SystemSettings.findOne() || { header_lines: [] }; } catch(e){}

        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({ size: 'A4', margin: this.MARGIN });
                const chunks = [];
                doc.on('data', chunk => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                
                this.addHeader(doc, 'LAPORAN SIMPANAN ANGGOTA', `ID Anggota: ${memberId} | Nama: ${memberData.nama_lengkap || 'N/A'}`, letterData, settings);
                
                // Profile Info
                doc.fontSize(9).font('Helvetica');
                doc.text(`NIK           : ${memberData.nik || '-'}`, this.MARGIN, doc.y);
                doc.text(`Alamat        : ${memberData.alamat || '-'}`, this.MARGIN, doc.y);
                doc.text(`No. Telp      : ${memberData.nomor_telepon || '-'}`, this.MARGIN, doc.y);
                doc.moveDown(1.5);
                
                // Table
                const colWidths = { date: 100, type: 110, amount: 120, total: 121 };
                let x = this.MARGIN;
                doc.fontSize(9).font('Helvetica-Bold');
                doc.text('Tanggal', x, doc.y, { width: colWidths.date }); x += colWidths.date;
                doc.text('Jenis Simpanan', x, doc.y, { width: colWidths.type }); x += colWidths.type;
                doc.text('Jumlah', x, doc.y, { width: colWidths.amount, align: 'right' }); x += colWidths.amount;
                doc.text('Saldo Kumulatif', x, doc.y, { width: colWidths.total, align: 'right' });
                
                doc.moveDown(0.3);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1).stroke();
                doc.moveDown(0.5);
                
                doc.font('Helvetica').fontSize(8);
                let runningTotal = 0;
                for (const tx of savings) {
                    if (doc.y > 750) {
                        this.addFooter(doc, 1);
                        doc.addPage();
                        this.addHeader(doc, 'LAPORAN SIMPANAN ANGGOTA (Lanjutan)', '', null, settings);
                    }
                    
                    runningTotal += tx.amount;
                    const rowY = doc.y;
                    x = this.MARGIN;
                    
                    doc.text(tx.date, x, rowY, { width: colWidths.date }); x += colWidths.date;
                    doc.text(tx.type === 'wajib' ? 'Simpanan Wajib' : 'Simpanan Sukarela', x, rowY, { width: colWidths.type }); x += colWidths.type;
                    doc.text(this.formatCurrency(tx.amount), x, rowY, { width: colWidths.amount, align: 'right' }); x += colWidths.amount;
                    doc.text(this.formatCurrency(runningTotal), x, rowY, { width: colWidths.total, align: 'right' });
                    doc.moveDown(1.2);
                }
                
                doc.moveDown(0.5);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1).stroke();
                doc.moveDown(0.5);
                doc.fontSize(10).font('Helvetica-Bold').text('TOTAL SALDO SIMPANAN:', this.MARGIN, doc.y, { continued: true });
                doc.text(this.formatCurrency(runningTotal), { align: 'right' });
                
                this.addFooter(doc, 1);
                doc.end();
            } catch (err) { reject(err); }
        });
    }
    /**
     * Export Savings Report - Portrait A4
     */
    async exportSavingsReport(year, month, letterData = null) {
        const Savings = mongoose.model('Savings');
        let query = {};
        if (year !== 'All') {
            if (month !== 'All') {
                query.date = { $regex: new RegExp(`^${year}-${month}`) };
            } else {
                query.date = { $regex: new RegExp(`^${year}`) };
            }
        }

        const savings = await Savings.find(query).sort({ seq: 1 });
        
        let settings = { header_lines: [] };
        try { settings = await SystemSettings.findOne() || { header_lines: [] }; } catch(e){}

        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({ size: 'A4', margin: this.MARGIN });
                const chunks = [];
                doc.on('data', chunk => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                
                const monthName = month !== 'All' ? new Date(2000, parseInt(month) - 1).toLocaleString('id-ID', { month: 'long' }) : 'Semua Bulan';
                this.addHeader(doc, 'LAPORAN SIMPANAN ANGGOTA', `Periode: ${monthName} ${year === 'All' ? '' : year}`, letterData, settings);
                
                const colWidths = {
                    no: 30,
                    date: 70,
                    member: 160,
                    type: 90,
                    amount: 101
                };
                
                // Header
                let x = this.MARGIN;
                doc.fontSize(9).font('Helvetica-Bold');
                doc.text('No', x, doc.y, { width: colWidths.no }); x += colWidths.no;
                doc.text('Tanggal', x, doc.y, { width: colWidths.date }); x += colWidths.date;
                doc.text('Nama Anggota / ID', x, doc.y, { width: colWidths.member }); x += colWidths.member;
                doc.text('Jenis', x, doc.y, { width: colWidths.type }); x += colWidths.type;
                doc.text('Jumlah (Rp)', x, doc.y, { width: colWidths.amount, align: 'right' });
                
                doc.moveDown(0.3);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1).stroke();
                doc.moveDown(0.5);
                
                doc.font('Helvetica').fontSize(8);
                let grandTotal = 0;
                let i = 1;

                if (savings.length === 0) {
                    doc.moveDown();
                    doc.text('TIDAK ADA DATA UNTUK PERIODE INI', { align: 'center' });
                }

                for (const row of savings) {
                    if (doc.y > 750) {
                        this.addFooter(doc, 1);
                        doc.addPage();
                        this.addHeader(doc, 'LAPORAN SIMPANAN (Lanjutan)', '', null, settings);
                    }
                    
                    const rowY = doc.y;
                    x = this.MARGIN;
                    
                    doc.text(i++, x, rowY, { width: colWidths.no }); x += colWidths.no;
                    doc.text(row.date, x, rowY, { width: colWidths.date }); x += colWidths.date;
                    doc.text(`${row.memberName} (${row.memberId})`, x, rowY, { width: colWidths.member }); x += colWidths.member;
                    doc.text(row.type?.toUpperCase(), x, rowY, { width: colWidths.type }); x += colWidths.type;
                    doc.text(this.formatCurrency(row.amount), x, rowY, { width: colWidths.amount, align: 'right' });
                    
                    grandTotal += (row.amount || 0);
                    doc.moveDown(1.5);
                }
                
                doc.moveDown(0.5);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1).stroke();
                doc.moveDown(0.5);
                doc.fontSize(10).font('Helvetica-Bold').text('GRAND TOTAL SIMPANAN:', this.MARGIN, doc.y, { continued: true });
                doc.text(this.formatCurrency(grandTotal), { align: 'right' });
                
                this.addFooter(doc, 1);
                doc.end();
            } catch (err) { reject(err); }
        });
    }
    
    /**
     * Export Assets (Agunan) Report - Landscape A4
     */
    async exportAssetsReport(year, month, letterData = null) {
        const Agunan = mongoose.model('Agunan');
        
        let query = {};
        if (year) {
            const startDate = new Date(`${year}-01-01`);
            const endDate = new Date(`${year}-12-31`);
            if (month) {
                const mIndex = parseInt(month) - 1;
                startDate.setMonth(mIndex);
                startDate.setDate(1);
                endDate.setMonth(mIndex + 1);
                endDate.setDate(0); 
            }
            // Filter by application_date (Stored as 'YYYY-MM-DD' String or Date?)
            // If stored as Date:
            // query.application_date = { $gte: startDate, $lte: endDate };
            // If stored as String 'YYYY-MM-DD':
            const startStr = startDate.toISOString().split('T')[0];
            const endStr = endDate.toISOString().split('T')[0];
             query.application_date = { $gte: startStr, $lte: endStr };
        }

        const assets = await Agunan.find(query).sort({ application_date: -1 });
        
        let settings = { header_lines: [] };
        try { settings = await SystemSettings.findOne() || { header_lines: [] }; } catch(e){}

        return new Promise((resolve, reject) => {
            try {
                // Landscape for wider columns
                const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: this.MARGIN });
                const chunks = [];
                doc.on('data', chunk => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                
                this.addHeader(doc, 'LAPORAN DATA AGUNAN & JAMINAN', `Per Tanggal: ${new Date().toLocaleDateString('id-ID')}`, letterData, settings);
                
                // Landscape Width ~841pt. Margins 72. Content ~697.
                const colWidths = {
                    no: 30,
                    date: 80,
                    member: 180,
                    type: 100,
                    desc: 150,
                    market: 110,
                    taksiran: 110
                };
                
                // Header
                let x = this.MARGIN;
                doc.fontSize(9).font('Helvetica-Bold');
                doc.text('No', x, doc.y, { width: colWidths.no }); x += colWidths.no;
                doc.text('Tgl Ajuan', x, doc.y, { width: colWidths.date }); x += colWidths.date;
                doc.text('Pemilik (Anggota)', x, doc.y, { width: colWidths.member }); x += colWidths.member;
                doc.text('Tipe Aset', x, doc.y, { width: colWidths.type }); x += colWidths.type;
                doc.text('Keterangan', x, doc.y, { width: colWidths.desc }); x += colWidths.desc;
                doc.text('Nilai Pasar', x, doc.y, { width: colWidths.market, align: 'right' }); x += colWidths.market;
                doc.text('Taksiran', x, doc.y, { width: colWidths.taksiran, align: 'right' });
                
                doc.moveDown(0.3);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1).stroke();
                doc.moveDown(0.5);
                
                doc.font('Helvetica').fontSize(8);
                let totalPasar = 0;
                let totalTaksiran = 0;
                let i = 1;

                for (const row of assets) {
                    if (doc.y > 500) { // Landscape height is smaller (595)
                        this.addFooter(doc, 1);
                        doc.addPage();
                        this.addHeader(doc, 'LAPORAN AGUNAN (Lanjutan)', '', null, settings);
                    }
                    
                    const rowY = doc.y;
                    x = this.MARGIN;
                    
                    doc.text(i++, x, rowY, { width: colWidths.no }); x += colWidths.no;
                    doc.text(row.application_date || '-', x, rowY, { width: colWidths.date }); x += colWidths.date;
                    doc.text(`${row.memberName} (${row.memberId})`, x, rowY, { width: colWidths.member }); x += colWidths.member;
                    doc.text(row.assetType, x, rowY, { width: colWidths.type }); x += colWidths.type;
                    doc.text(row.description ? row.description.substring(0, 50) : '-', x, rowY, { width: colWidths.desc }); x += colWidths.desc;
                    doc.text(this.formatCurrency(row.market_value), x, rowY, { width: colWidths.market, align: 'right' }); x += colWidths.market;
                    doc.text(this.formatCurrency(row.assetValue), x, rowY, { width: colWidths.taksiran, align: 'right' });
                    
                    totalPasar += (row.market_value || 0);
                    totalTaksiran += (row.assetValue || 0);
                    doc.moveDown(1.5);
                }
                
                doc.moveDown(0.5);
                doc.moveTo(this.MARGIN, doc.y).lineTo(this.PAGE_WIDTH - this.MARGIN, doc.y).lineWidth(1).stroke();
                doc.moveDown(0.5);
                
                doc.font('Helvetica-Bold');
                doc.text('TOTAL KESELURUHAN:', this.MARGIN, doc.y);
                doc.text(this.formatCurrency(totalPasar), this.MARGIN + colWidths.no + colWidths.date + colWidths.member + colWidths.type + colWidths.desc, doc.y, { width: colWidths.market, align: 'right' });
                doc.text(this.formatCurrency(totalTaksiran), this.MARGIN + colWidths.no + colWidths.date + colWidths.member + colWidths.type + colWidths.desc + colWidths.market, doc.y, { width: colWidths.taksiran, align: 'right' });
                
                this.addFooter(doc, 1);
                doc.end();
            } catch (err) { reject(err); }
        });
    }

}

module.exports = PDFExportService;
