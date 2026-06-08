import pandas as pd
import openpyxl
import requests
from datetime import datetime

# Configuration
API_URL = 'http://localhost:4000/api'
excel_file = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

print("=" * 80)
print("IMPORT JANUARI 2023 - DENGAN MAPPING YANG BENAR")
print("=" * 80)

# Load workbook with data_only=True to get calculated values from formulas
wb = openpyxl.load_workbook(excel_file, data_only=True)
ws = wb['Buku Kas Harian']

# Column mapping (berdasarkan header di baris 6)
# A=TANGGAL, B=KETERANGAN, C=MASUK(Debit), D=KELUAR(Kredit), E=SALDO
# F=SIMPANAN, G=HUTANG, H=BELANJA, I=PENJUALAN, J=BIAYA, K=PIUTANG, L=CEK

transactions = []

# Start from row 8 (skip header and saldo awal)
# Read until we find non-January 2023 data
for row_idx in range(8, ws.max_row + 1):
    tanggal_cell = ws.cell(row=row_idx, column=1).value  # Column A
    
    if tanggal_cell is None:
        continue
        
    # Check if it's a datetime
    if not isinstance(tanggal_cell, datetime):
        continue
    
    # Only process January 2023
    if tanggal_cell.year != 2023 or tanggal_cell.month != 1:
        continue
    
    # Extract data
    keterangan = ws.cell(row=row_idx, column=2).value or ''  # Column B
    masuk_val = ws.cell(row=row_idx, column=3).value  # Column C (DEBIT)
    keluar_val = ws.cell(row=row_idx,column=4).value  # Column D (KREDIT)
    
    # Get category flags from columns F-L
    simpanan = ws.cell(row=row_idx, column=6).value  # F
    hutang = ws.cell(row=row_idx, column=7).value    # G
    belanja = ws.cell(row=row_idx, column=8).value   # H
    penjualan = ws.cell(row=row_idx, column=9).value # I
    biaya = ws.cell(row=row_idx, column=10).value    # J
    piutang = ws.cell(row=row_idx, column=11).value  # K
    cek = ws.cell(row=row_idx, column=12).value      # L
    
    # Build categories array
    categories = []
    if simpanan is not None and simpanan != '':
        categories.append('Simpan')
    if hutang is not None and hutang != '':
        categories.append('Hutang')
    if belanja is not None and belanja != '':
        categories.append('Belanja')
    if penjualan is not None and penjualan != '':
        categories.append('Penjualan')
    if biaya is not None and biaya != '':
        categories.append('Biaya')
    if piutang is not None and piutang != '':
        categories.append('Piutang')
    if cek is not None and cek != '':
        categories.append('Cek')
    
    if not categories:
        categories = ['Lainnya']
    
    # Parse debit/credit values (handle formulas by getting calculated value)
    def parse_value(val):
        if val is None or val == '':
            return 0
        # If it's already a number, use it
        if isinstance(val, (int, float)):
            return float(val)
        # If it's a string, try to convert
        if isinstance(val, str):
            # Remove '=' prefix from formulas if present (openpyxl should give us the value, not formula)
            val = val.strip()
            if val.startswith('='):
                # This shouldn't happen with openpyxl, but just in case
                return 0
            try:
                return float(val)
            except:
                return 0
        return 0
    
    # IMPORTANT: Get cell VALUES not formulas - openpyxl evaluates formulas by default
    debit = parse_value(masuk_val)
    credit = parse_value(keluar_val)
    
    trans = {
        'date': tanggal_cell.strftime('%Y-%m-%d'),
        'description': str(keterangan),
        'debit': debit,
        'credit': credit,
        'categories': categories
    }
    
    transactions.append(trans)

print(f"\nDitemukan {len(transactions)} transaksi Januari 2023")
print("\nSample 5 transaksi pertama:")
for i, t in enumerate(transactions[:5]):
    print(f"\n{i+1}. {t['date']} - {t['description'][:60]}")
    print(f"   Debit (Masuk): Rp {t['debit']:,.0f} | Kredit (Keluar): Rp {t['credit']:,.0f}")
    print(f"   Kategori: {', '.join(t['categories'])}")

print("\n" + "=" * 80)
confirm = input(f"\nLanjutkan import {len(transactions)} transaksi? (yes/no): ")

if confirm.lower() in ['yes', 'y']:
    success_count = 0
    error_count = 0
    
    for i, trans in enumerate(transactions, 1):
        try:
            response = requests.post(f'{API_URL}/transactions', json=trans)
            if response.status_code in [200, 201]:
                success_count += 1
                print(f"✓ ({i}/{len(transactions)}) {trans['date']} - {trans['description'][:50]}")
            else:
                error_count += 1
                print(f"✗ ({i}/{len(transactions)}) ERROR: {response.text}")
        except Exception as e:
            error_count += 1
            print(f"✗ ({i}/{len(transactions)}) EXCEPTION: {str(e)}")
    
    print("\n" + "=" * 80)
    print(f"SELESAI!")
    print(f"Berhasil: {success_count}")
    print(f"Gagal: {error_count}")
    print("=" * 80)
else:
    print("\nImport dibatalkan.")
