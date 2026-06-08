/**
 * 🔍 SMART SEARCH SERVICE
 * Advanced search with debouncing, fuzzy matching, and indexing
 */

const mongoose = require('mongoose');
const mysql = require('mysql2/promise');

class SmartSearchService {
    constructor(dbPool) {
        this.dbPool = dbPool;
    }

    /**
     * Fuzzy match score (Levenshtein distance based)
     */
    fuzzyScore(str1, str2) {
        str1 = str1.toLowerCase();
        str2 = str2.toLowerCase();
        
        if (str1.includes(str2) || str2.includes(str1)) return 1;
        
        const matrix = [];
        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }
        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }
        
        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }
        
        const distance = matrix[str2.length][str1.length];
        const maxLen = Math.max(str1.length, str2.length);
        return 1 - (distance / maxLen);
    }

    /**
     * Search members dengan fuzzy matching
     */
    async searchMembers(query, options = {}) {
        const {
            limit = 20,
            fuzzyThreshold = 0.6,
            fields = ['nama_lengkap', 'nik', 'nomor_anggota_string', 'nomor_telepon']
        } = options;

        if (!query || query.trim() === '') {
            // Return recent members if no query
            const sql = `
                SELECT a.*, 
                       j.nama_jabatan, k.nama_kelompok, 
                       w.nama_wilayah, t.nama_tempat 
                FROM anggota a
                LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
                LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
                LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
                LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
                ORDER BY a.id DESC
                LIMIT ?
            `;
            const [rows] = await this.dbPool.query(sql, [limit]);
            return rows;
        }

        // Search with LIKE for fast results
        const searchPattern = `%${query}%`;
        const sql = `
            SELECT a.*, 
                   j.nama_jabatan, k.nama_kelompok, 
                   w.nama_wilayah, t.nama_tempat 
            FROM anggota a
            LEFT JOIN master_jabatan j ON a.kode_jabatan = j.kode
            LEFT JOIN master_kelompok k ON a.kode_kelompok = k.kode
            LEFT JOIN master_wilayah w ON a.kode_wilayah = w.kode
            LEFT JOIN master_tempat_tinggal t ON a.kode_tempat_tinggal = t.kode
            WHERE a.nama_lengkap LIKE ? 
               OR a.nik LIKE ?
               OR a.nomor_anggota_string LIKE ?
               OR a.nomor_telepon LIKE ?
            ORDER BY 
                CASE 
                    WHEN a.nama_lengkap LIKE ? THEN 1
                    WHEN a.nomor_anggota_string LIKE ? THEN 2
                    WHEN a.nik LIKE ? THEN 3
                    ELSE 4
                END,
                a.nama_lengkap ASC
            LIMIT ?
        `;
        
        const exactPattern = `${query}%`;
        const [rows] = await this.dbPool.query(sql, [
            searchPattern, searchPattern, searchPattern, searchPattern,
            exactPattern, exactPattern, exactPattern,
            limit * 2 // Get more for fuzzy filtering
        ]);

        // Apply fuzzy matching if needed
        if (rows.length === 0 || fuzzyThreshold < 1) {
            const scoredResults = rows.map(row => {
                let maxScore = 0;
                
                for (const field of fields) {
                    if (row[field]) {
                        const score = this.fuzzyScore(query, row[field].toString());
                        maxScore = Math.max(maxScore, score);
                    }
                }
                
                return { ...row, _searchScore: maxScore };
            });

            // Filter by threshold and sort by score
            return scoredResults
                .filter(r => r._searchScore >= fuzzyThreshold)
                .sort((a, b) => b._searchScore - a._searchScore)
                .slice(0, limit);
        }

        return rows.slice(0, limit);
    }

    /**
     * Search transactions (MongoDB)
     */
    async searchTransactions(query, options = {}) {
        const { limit = 50, startDate, endDate } = options;
        
        const Transaction = mongoose.model('Transaction');
        
        let filter = {};
        
        // Text search
        if (query && query.trim() !== '') {
            filter.$or = [
                { description: { $regex: query, $options: 'i' } },
                { categories: { $in: [new RegExp(query, 'i')] } },
                { tags: { $in: [new RegExp(query, 'i')] } }
            ];
        }
        
        // Date range
        if (startDate || endDate) {
            filter.date = {};
            if (startDate) filter.date.$gte = new Date(startDate);
            if (endDate) filter.date.$lte = new Date(endDate);
        }
        
        const results = await Transaction
            .find(filter)
            .sort({ date: -1 })
            .limit(limit);
        
        return results;
    }

    /**
     * Search savings (MongoDB)
     */
    async searchSavings(query, options = {}) {
        const { limit = 50, memberId, type } = options;
        
        const Savings = mongoose.model('Savings');
        
        let filter = {};
        
        if (memberId) {
            filter.memberId = memberId;
        }
        
        if (type) {
            filter.type = type;
        }
        
        if (query && query.trim() !== '' && !memberId) {
            filter.memberId = { $regex: query, $options: 'i' };
        }
        
        const results = await Savings
            .find(filter)
            .sort({ date: -1 })
            .limit(limit);
        
        return results;
    }

    /**
     * Global search across all entities
     */
    async globalSearch(query, options = {}) {
        const { limit = 10 } = options;
        
        const [members, transactions, savings] = await Promise.all([
            this.searchMembers(query, { limit }),
            this.searchTransactions(query, { limit }),
            this.searchSavings(query, { limit })
        ]);
        
        return {
            members,
            transactions,
            savings,
            total: members.length + transactions.length + savings.length
        };
    }

    /**
     * Get search suggestions (autocomplete)
     */
    async getSuggestions(query, type = 'members') {
        if (!query || query.length < 2) return [];
        
        switch (type) {
            case 'members':
                const members = await this.searchMembers(query, { limit: 5 });
                return members.map(m => ({
                    label: m.nama_lengkap,
                    value: m.nomor_anggota_string,
                    type: 'member'
                }));
            
            case 'transactions':
                const Transaction = mongoose.model('Transaction');
                const txs = await Transaction
                    .find({ description: { $regex: query, $options: 'i' } })
                    .limit(5)
                    .select('description');
                return txs.map(t => ({
                    label: t.description,
                    value: t.description,
                    type: 'transaction'
                }));
            
            default:
                return [];
        }
    }
}

module.exports = SmartSearchService;
