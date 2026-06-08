import openpyxl
from datetime import datetime

# Configuration
excel_file = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

print("=" * 80)
print("VERIFIKASI DATA JANUARI - CEK DEBIT/KREDIT")
print("=" * 80)

# Load workbook with data_only=True
wb = openpyxl.load_workbook(excel_file, data_only=True)
ws = wb['Buku Kas Harian']

# Find specific transaction mentioned by user
print("\nMencari transaksi 'Membeli 4 Rit Pasir@Rp.600.000,-'...\n")

for row_idx in range(8, min(30, ws.max_row + 1)):  # Check first 22 rows
    tanggal_cell = ws.cell(row=row_idx, column=1).value
    keterangan = ws.cell(row=row_idx, column=2).value or ''
    masuk_val = ws.cell(row=row_idx, column=3).value
    keluar_val = ws.cell(row=row_idx, column=4).value
    
    if tanggal_cell is None:
        continue
    
    # Parse values
    def parse_value(val):
        if val is None or val == '':
            return 0
        if isinstance(val, (int, float)):
            return float(val)
        if isinstance(val, str):
            val = val.strip()
            if val.startswith('='):
                return 0
            try:
                return float(val)
            except:
                return 0
        return 0
    
    debit = parse_value(masuk_val)
    credit = parse_value(keluar_val)
    
    print(f"Baris {row_idx}:")
    print(f"  Tanggal: {tanggal_cell}")
    print(f"  Keterangan: {keterangan[:70]}")
    print(f"  MASUK (C): {masuk_val} → Parsed: Rp {debit:,.0f}")
    print(f"  KELUAR (D): {keluar_val} → Parsed: Rp {credit:,.0f}")
    print()
    
    # Stop after finding the pasir transaction
    if 'Pasir' in str(keterangan):
        print("✓ FOUND! Ini transaksi yang dimaksud!")
        print(f"  Expected: Kredit Rp 2.400.000")
        print(f"  Actual: Kredit Rp {credit:,.0f}")
        if credit == 2400000:
            print("  ✓ CORRECT!")
        else:
            print(f"  ✗ WRONG! Should be 2400000 but got {credit}")
        break

print("\n" + "=" * 80)
