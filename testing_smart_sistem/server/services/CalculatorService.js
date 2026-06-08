/**
 * 🧮 AUTO CALCULATOR SERVICE
 * Real-time calculation engine untuk semua formula keuangan
 */

const mongoose = require('mongoose');

class AutoCalculatorService {
    /**
     * Calculate running balance untuk transactions
     */
    async calculateRunningBalance(transactions) {
        let balance = 0;
        const calculated = [];
        
        for (const tx of transactions) {
            balance += (tx.debit || 0) - (tx.credit || 0);
            calculated.push({
                ...tx,
                balance: balance
            });
        }
        
        return calculated;
    }

    /**
     * Calculate total savings per member
     */
    async calculateMemberSavings(memberId) {
        const Savings = mongoose.model('Savings');
        
        const savings = await Savings.find({ memberId }).sort({ date: 1 });
        
        let totalWajib = 0;
        let totalSukarela = 0;
        let totalAll = 0;
        
        const details = savings.map(s => {
            if (s.type === 'wajib') {
                totalWajib += s.amount;
            } else {
                totalSukarela += s.amount;
            }
            totalAll += s.amount;
            
            return {
                ...s.toObject(),
                runningTotal: totalAll,
                runningWajib: totalWajib,
                runningSukarela: totalSukarela
            };
        });
        
        return {
            memberId,
            totalWajib,
            totalSukarela,
            totalAll,
            count: savings.length,
            details
        };
    }

    /**
     * Calculate SHU (Sisa Hasil Usaha)
     */
    async calculateSHU(year = new Date().getFullYear()) {
        const Transaction = mongoose.model('Transaction');
        
        const startDate = new Date(year, 0, 1);
        const endDate = new Date(year, 11, 31, 23, 59, 59);
        
        const transactions = await Transaction.find({
            date: { $gte: startDate, $lte: endDate }
        });
        
        let totalPendapatan = 0;
        let totalBiaya = 0;
        
        const pendapatanDetails = [];
        const biayaDetails = [];
        
        for (const tx of transactions) {
            if (tx.debit > 0) {
                totalPendapatan += tx.debit;
                pendapatanDetails.push({
                    date: tx.date,
                    description: tx.description,
                    amount: tx.debit
                });
            }
            
            if (tx.credit > 0) {
                totalBiaya += tx.credit;
                biayaDetails.push({
                    date: tx.date,
                    description: tx.description,
                    amount: tx.credit
                });
            }
        }
        
        const shu = totalPendapatan - totalBiaya;
        const margin = totalPendapatan > 0 ? (shu / totalPendapatan) * 100 : 0;
        
        return {
            year,
            totalPendapatan,
            totalBiaya,
            shu,
            margin: margin.toFixed(2),
            status: shu > 0 ? 'SURPLUS' : shu < 0 ? 'DEFICIT' : 'BREAK_EVEN',
            pendapatanDetails,
            biayaDetails
        };
    }

    /**
     * Calculate financial ratios
     */
    async calculateFinancialRatios() {
        const Transaction = mongoose.model('Transaction');
        const Savings = mongoose.model('Savings');
        const Agunan = mongoose.model('Agunan');
        
        // Get totals
        const [totalIncome, totalExpense, totalSavings, totalAgunan] = await Promise.all([
            Transaction.aggregate([
                { $match: { debit: { $gt: 0 } } },
                { $group: { _id: null, total: { $sum: '$debit' } } }
            ]),
            Transaction.aggregate([
                { $match: { credit: { $gt: 0 } } },
                { $group: { _id: null, total: { $sum: '$credit' } } }
            ]),
            Savings.aggregate([
                { $group: { _id: null, total: { $sum: '$amount' } } }
            ]),
            Agunan.countDocuments()
        ]);
        
        const income = totalIncome[0]?.total || 0;
        const expense = totalExpense[0]?.total || 0;
        const savings = totalSavings[0]?.total || 0;
        const agunan = totalAgunan || 0;
        
        // Calculate ratios
        const profitMargin = income > 0 ? ((income - expense) / income) * 100 : 0;
        const expenseRatio = income > 0 ? (expense / income) * 100 : 0;
        const savingsGrowth = income > 0 ? (savings / income) * 100 : 0;
        
        return {
            totalIncome: income,
            totalExpense: expense,
            totalSavings: savings,
            totalAgunan: agunan,
            netProfit: income - expense,
            profitMargin: profitMargin.toFixed(2),
            expenseRatio: expenseRatio.toFixed(2),
            savingsGrowth: savingsGrowth.toFixed(2),
            healthScore: this.calculateHealthScore(profitMargin, expenseRatio, savings, income)
        };
    }

    /**
     * Calculate health score (0-100)
     */
    calculateHealthScore(profitMargin, expenseRatio, totalSavings = 0, totalIncome = 0) {
        let score = 40; // Base score starting point
        
        // 1. Profitability (Max 30 points)
        if (profitMargin > 15) score += 30;
        else if (profitMargin > 5) score += 20;
        else if (profitMargin >= 0) score += 10;
        else score -= 10; // Negative margin penalty
        
        // 2. Efficiency / Expense Control (Max 20 points)
        if (expenseRatio < 60) score += 20;
        else if (expenseRatio < 80) score += 10;
        else if (expenseRatio < 100) score += 5;
        
        // 3. Capital Strength / Savings (Max 30 points)
        // Bonus points based on total savings volume
        if (totalSavings > 100000000) score += 30; // > 100jt
        else if (totalSavings > 50000000) score += 20; // > 50jt
        else if (totalSavings > 10000000) score += 10; // > 10jt
        
        // 4. Activity Volume (Max 20 points)
        if (totalIncome > 50000000) score += 20;
        else if (totalIncome > 10000000) score += 10;
        
        return Math.max(5, Math.min(100, score)); // Minimum score of 5 to show activity
    }

    /**
     * Calculate member loyalty score
     */
    async calculateLoyaltyScore(memberId) {
        const Savings = mongoose.model('Savings');
        
        const savings = await Savings.find({ memberId }).sort({ date: 1 });
        
        if (savings.length === 0) {
            return {
                score: 0,
                tier: 'INACTIVE',
                factors: {}
            };
        }
        
        // Factors
        const totalAmount = savings.reduce((sum, s) => sum + s.amount, 0);
        const frequency = savings.length;
        const firstDate = savings[0].date;
        const lastDate = savings[savings.length - 1].date;
        const daysSinceFirst = Math.floor((new Date() - firstDate) / (1000 * 60 * 60 * 24));
        const daysSinceLast = Math.floor((new Date() - lastDate) / (1000 * 60 * 60 * 24));
        
        // Calculate score (0-100)
        let score = 0;
        
        // Amount factor (max 40 points)
        if (totalAmount > 10000000) score += 40;
        else if (totalAmount > 5000000) score += 30;
        else if (totalAmount > 1000000) score += 20;
        else if (totalAmount > 500000) score += 10;
        
        // Frequency factor (max 30 points)
        if (frequency > 50) score += 30;
        else if (frequency > 20) score += 20;
        else if (frequency > 10) score += 10;
        
        // Recency factor (max 30 points)
        if (daysSinceLast < 30) score += 30;
        else if (daysSinceLast < 90) score += 20;
        else if (daysSinceLast < 180) score += 10;
        
        // Determine tier
        let tier = 'BRONZE';
        if (score >= 80) tier = 'PLATINUM';
        else if (score >= 60) tier = 'GOLD';
        else if (score >= 40) tier = 'SILVER';
        
        return {
            memberId,
            score,
            tier,
            factors: {
                totalAmount,
                frequency,
                daysSinceFirst,
                daysSinceLast,
                avgPerTransaction: totalAmount / frequency
            }
        };
    }

    /**
     * Calculate churn risk (0-100, higher = more risk)
     */
    async calculateChurnRisk(memberId) {
        const Savings = mongoose.model('Savings');
        
        const savings = await Savings.find({ memberId }).sort({ date: -1 });
        
        if (savings.length === 0) {
            return {
                risk: 100,
                level: 'CRITICAL',
                reason: 'No transaction history'
            };
        }
        
        const lastDate = savings[0].date;
        const daysSinceLast = Math.floor((new Date() - lastDate) / (1000 * 60 * 60 * 24));
        
        let risk = 0;
        let reason = '';
        
        // Recency risk
        if (daysSinceLast > 365) {
            risk = 90;
            reason = 'Inactive for over 1 year';
        } else if (daysSinceLast > 180) {
            risk = 70;
            reason = 'Inactive for over 6 months';
        } else if (daysSinceLast > 90) {
            risk = 50;
            reason = 'Inactive for over 3 months';
        } else if (daysSinceLast > 30) {
            risk = 30;
            reason = 'Inactive for over 1 month';
        } else {
            risk = 10;
            reason = 'Active member';
        }
        
        // Frequency trend (last 6 months vs previous 6 months)
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        
        const recentCount = savings.filter(s => s.date >= sixMonthsAgo).length;
        const olderCount = savings.filter(s => s.date < sixMonthsAgo).length;
        
        if (olderCount > 0 && recentCount < olderCount * 0.5) {
            risk += 20;
            reason += ' + Declining activity';
        }
        
        const level = risk >= 70 ? 'HIGH' : risk >= 40 ? 'MEDIUM' : 'LOW';
        
        return {
            memberId,
            risk: Math.min(100, risk),
            level,
            reason,
            daysSinceLast
        };
    }

    /**
     * Calculate all metrics for a member
     */
    async calculateMemberMetrics(memberId) {
        const [savings, loyalty, churn] = await Promise.all([
            this.calculateMemberSavings(memberId),
            this.calculateLoyaltyScore(memberId),
            this.calculateChurnRisk(memberId)
        ]);
        
        return {
            memberId,
            savings,
            loyalty,
            churn,
            calculatedAt: new Date()
        };
    }
    /**
     * Calculate Smart SHU Distribution
     * Calculates proportional distribution based on Modal (Savings) and Usaha (Transactions)
     */
    async calculateSmartSHUDistribution(totalSHU = null, jasaModalPercent = null, jasaUsahaPercent = null, startDate = null, endDate = null, membersList = null) {
        const Savings = mongoose.model('Savings');
        const Transaction = mongoose.model('Transaction');
        const Sales = mongoose.model('Sales');
        const SystemSettings = mongoose.model('SystemSettings');

        // Fetch defaults from settings if missing
        let settings = await SystemSettings.findOne();
        if (!settings || !settings.shu_config) {
            settings = { shu_config: { jasa_modal_percent: 40, jasa_usaha_percent: 30 } };
        }

        const tSHU = totalSHU !== null ? totalSHU : 0;
        const jmPercent = jasaModalPercent !== null ? jasaModalPercent : settings.shu_config.jasa_modal_percent;
        const juPercent = jasaUsahaPercent !== null ? jasaUsahaPercent : settings.shu_config.jasa_usaha_percent;

        // Date Filter
        const dateMatch = {};
        if (startDate || endDate) {
            dateMatch.date = {};
            if (startDate) dateMatch.date.$gte = startDate;
            if (endDate) dateMatch.date.$lte = endDate;
        }

        // 1. Get total pools
        const poolModal = (tSHU * jmPercent) / 100;
        const poolUsaha = (tSHU * juPercent) / 100;

        // 2. Initialize members map using SQL db members to ensure nobody is left behind
        const memberMap = {};
        const idToString = {}; // maps "4" -> "D030..."
        if (membersList && Array.isArray(membersList)) {
            membersList.forEach(m => {
                if (m.id) idToString[m.id.toString()] = m.nomor_anggota_string;
                memberMap[m.nomor_anggota_string] = {
                    memberId: m.nomor_anggota_string,
                    name: m.nama_lengkap,
                    totalSavings: 0,
                    totalTransactions: 0
                };
            });
        }

        // 3. Aggregate Modal (Savings) with Opening Balance awareness
        // Look for 'Saldo Bulan Desember' in Transactions for opening balances
        const openingBalancesAgg = await Transaction.aggregate([
            { $match: { 
                description: { $regex: /Saldo Bulan Desember/i },
                memberId: { $ne: null }
            }},
            { $group: { _id: "$memberId", openingBalance: { $sum: "$balance" } } }
        ]);

        const currentSavingsAgg = await Savings.aggregate([
            ...(Object.keys(dateMatch).length ? [{ $match: dateMatch }] : []),
            { $group: { _id: "$memberId", periodSavings: { $sum: "$amount" }, memberName: { $first: "$memberName" } } }
        ]);

        // Merge Opening + Period Savings into memberMap
        openingBalancesAgg.forEach(ob => {
            let mId = idToString[ob._id] || ob._id;
            let displayobName = 'Anggota ' + ob._id;
            if (!memberMap[mId]) memberMap[mId] = { memberId: mId, name: displayobName, totalSavings: 0, totalTransactions: 0 };
            memberMap[mId].totalSavings += ob.openingBalance;
        });
        currentSavingsAgg.forEach(cs => {
            let mId = idToString[cs._id] || cs._id;
            // Prevent Excel dummy names like "001" from looking like a broken ID display
            let csName = cs.memberName;
            if (csName && /^\d+$/.test(csName.trim())) {
                csName = `Anggota Dummy (${csName})`;
            }
            if (!memberMap[mId]) memberMap[mId] = { memberId: mId, name: csName || 'Anggota ' + mId, totalSavings: 0, totalTransactions: 0 };
            memberMap[mId].totalSavings += cs.periodSavings;
        });

        // 4. Aggregate Usaha using Transaction model which accurately lists Penjualan
        const salesDocs = await Transaction.find({
            ...dateMatch,
            categories: 'Penjualan'
        });

        salesDocs.forEach(s => {
            const match = s.description.match(/\((.*?)\)$/);
            let mId = s.memberId;
            let mName = s.description.split(' (')[0];
            
            if (match && match[1]) {
                 mId = match[1];
            }
            
            if (mId) {
                if (!memberMap[mId]) {
                    memberMap[mId] = { memberId: mId, name: mName || 'Member '+mId, totalSavings: 0, totalTransactions: 0 };
                }
                memberMap[mId].totalTransactions += (s.debit || 0); // Penjualan adds to debit
            }
        });

        // 5. Calculate Global Totals
        const distributionList = Object.values(memberMap);
        const globalTotalModal = distributionList.reduce((sum, m) => sum + m.totalSavings, 0);
        const globalTotalUsaha = distributionList.reduce((sum, m) => sum + m.totalTransactions, 0);

        // 6. Build final distributions
        const distributions = distributionList.map(m => {
            const shareModal = globalTotalModal > 0 ? (m.totalSavings / globalTotalModal) : 0;
            const shareUsaha = globalTotalUsaha > 0 ? (m.totalTransactions / globalTotalUsaha) : 0;

            const shuModal = shareModal * poolModal;
            const shuUsaha = shareUsaha * poolUsaha;

            return {
                memberId: m.memberId,
                memberName: m.name,
                totalSavings: m.totalSavings,
                totalTransactions: m.totalTransactions,
                shuModal: Math.round(shuModal),
                shuUsaha: Math.round(shuUsaha),
                totalSHU: Math.round(shuModal + shuUsaha)
            };
        });

        // Filter and sort
        const finalDistributions = distributions
            .filter(d => d.totalSHU > 0 || d.totalSavings > 0)
            .sort((a, b) => b.totalSHU - a.totalSHU);

        // 6. Calculate other pools for summary
        const poolCadangan = (tSHU * (settings.shu_config.dana_cadangan_percent)) / 100;
        const poolPengurus = (tSHU * (settings.shu_config.jasa_pengurus_percent)) / 100;
        const poolKaryawan = (tSHU * (settings.shu_config.jasa_karyawan_percent)) / 100;
        const poolSosial = (tSHU * (settings.shu_config.dana_sosial_percent)) / 100;
        const poolPendidikan = (tSHU * (settings.shu_config.dana_pendidikan_percent)) / 100;
        const poolPembangunan = (tSHU * (settings.shu_config.dana_pembangunan_percent)) / 100;

        return {
            summary: {
                totalSHU: tSHU,
                poolModal,
                poolUsaha,
                poolCadangan,
                poolPengurus,
                poolKaryawan,
                poolSosial,
                poolPendidikan,
                poolPembangunan,
                globalTotalModal,
                globalTotalUsaha,
                config: { ...settings.shu_config, jmPercent, juPercent }
            },
            details: finalDistributions // Changed from 'distributions' to 'details' to match frontend expected format
        };
    }

    /**
     * Calculate Indexing for Members (for an entire year)
     */
    async calculateIndexing(year, membersList = null) {
        const Savings = mongoose.model('Savings');
        const Transaction = mongoose.model('Transaction');
        const Sales = mongoose.model('Sales');

        const startDate = new Date(year, 0, 1);
        const endDate = new Date(year, 11, 31, 23, 59, 59);

        // 1. Get members list first to prefill
        const membersData = {}; // memberId -> { name, monthly: [{ simpanan: 0, transaksi: 0 }] }
        const idToString = {}; // maps "4" -> "D030..."
        if (membersList && Array.isArray(membersList)) {
            membersList.forEach(m => {
                if (m.id) idToString[m.id.toString()] = m.nomor_anggota_string;
                membersData[m.nomor_anggota_string] = {
                    name: m.nama_lengkap,
                    monthlySimpanan: Array(12).fill(0),
                    monthlyTransaksi: Array(12).fill(0)
                };
            });
        }

        // 1. Get Opening Balances (Salddo Bulan Desember usually recorded right before or at start of year)
        // We will sum everything up to the end of the previous year to simulate opening balance,
        // or just look for "Saldo Bulan Desember" if that's the established pattern.
        // Let's look for "Saldo Bulan Desember" in the current year or just before.
        const openingBalancesAgg = await Transaction.aggregate([
            { $match: { 
                description: { $regex: /Saldo Bulan Desember/i },
                memberId: { $ne: null }
            }},
            { $group: { _id: "$memberId", openingBalance: { $sum: "$balance" } } }
        ]);
        
        const memberOpening = {};
        let globalOpening = 0;
        openingBalancesAgg.forEach(ob => {
            let mId = idToString[ob._id] || ob._id;
            if (!memberOpening[mId]) memberOpening[mId] = 0;
            memberOpening[mId] += ob.openingBalance;
            globalOpening += ob.openingBalance;
            if (!membersData[mId]) membersData[mId] = { name: 'Anggota ' + ob._id, monthlySimpanan: Array(12).fill(0), monthlyTransaksi: Array(12).fill(0) };
        });

        // 2. Fetch all savings
        const allSavings = await Savings.find();
        const savingsAgg = allSavings.filter(s => {
            if (!s.date) return false;
            const d = new Date(s.date);
            return d.getFullYear() === parseInt(year);
        });

        // 3. Fetch all Sales
        const allSales = await Sales.find();
        const salesDocs = allSales.filter(s => {
            if (!s.date) return false;
            const d = new Date(s.date);
            return d.getFullYear() === parseInt(year);
        });

        // 4. Fill monthly bins
        savingsAgg.forEach(s => {
            let mId = idToString[s.memberId] || s.memberId;
            let displayName = s.memberName;
            if (displayName && /^\d+$/.test(displayName.trim())) {
                displayName = `Anggota Dummy (${displayName})`;
            }
            if (!membersData[mId]) membersData[mId] = { name: displayName || 'Anggota ' + mId, monthlySimpanan: Array(12).fill(0), monthlyTransaksi: Array(12).fill(0) };
            
            // Extract month safely
            const mDate = new Date(s.date);
            const m = mDate.getMonth(); // 0-11
            membersData[mId].monthlySimpanan[m] += s.amount;
        });

        salesDocs.forEach(s => {
            if (s.buyer_name) {
                const match = s.buyer_name.match(/\((.*?)\)$/);
                let mId = match ? match[1] : null;

                if (mId) {
                    if (!membersData[mId]) {
                        membersData[mId] = { name: s.buyer_name.split(' (')[0], monthlySimpanan: Array(12).fill(0), monthlyTransaksi: Array(12).fill(0) };
                    }
                    const mDate = new Date(s.date);
                    const m = mDate.getMonth(); // 0-11
                    membersData[mId].monthlyTransaksi[m] += (s.total || 0);
                }
            }
        });

        // 5. Calculate monthly globals
        const globalMonthlySimpanan = Array(12).fill(0);
        const globalMonthlyTransaksi = Array(12).fill(0);
        
        Object.values(membersData).forEach(md => {
            for(let i=0; i<12; i++) {
                globalMonthlySimpanan[i] += md.monthlySimpanan[i];
                globalMonthlyTransaksi[i] += md.monthlyTransaksi[i];
            }
        });

        // 6. Calculate Indices
        const indexingResults = Object.keys(membersData).map(id => {
            const md = membersData[id];
            const indicesSimpanan = Array(12).fill(0);
            const indicesTransaksi = Array(12).fill(0);

            let cumulativeMemberSimpanan = memberOpening[id] || 0;
            let cumulativeGlobalSimpanan = globalOpening;

            for(let i=0; i<12; i++) {
                cumulativeMemberSimpanan += md.monthlySimpanan[i];
                cumulativeGlobalSimpanan += globalMonthlySimpanan[i];

                indicesSimpanan[i] = cumulativeGlobalSimpanan > 0 ? (cumulativeMemberSimpanan / cumulativeGlobalSimpanan) : 0;
                
                // Transaksi is not cumulative, just specific to that month
                indicesTransaksi[i] = globalMonthlyTransaksi[i] > 0 ? (md.monthlyTransaksi[i] / globalMonthlyTransaksi[i]) : 0;
            }

            const simpananKumulatif = indicesSimpanan.reduce((a, b) => a + b, 0) / 12;
            const transaksiKumulatif = indicesTransaksi.reduce((a, b) => a + b, 0) / 12;

            return {
                memberId: id,
                memberName: md.name,
                indicesSimpanan,
                indicesTransaksi,
                simpananKumulatif,
                transaksiKumulatif,
                monthlySimpanan: md.monthlySimpanan,
                monthlyTransaksi: md.monthlyTransaksi
            };
        });

        return indexingResults.sort((a, b) => b.simpananKumulatif - a.simpananKumulatif);
    }
}

module.exports = AutoCalculatorService;
