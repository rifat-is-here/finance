import pandas as pd
import requests
import json
from datetime import datetime
import numpy as np

# Configuration
API_URL = 'http://localhost:4000/api'
excel_file = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

print("=" * 80)
print("IMPORT DATA JANUARI 2023 - BUKU KAS HARIAN")
print("=" * 80)

# Read Excel file - skip header rows
df = pd.read_excel(excel_file, sheet_name='Buku Kas Harian', header=None)

# Find the actual data start (look for "Tanggal" or date pattern)
data_start_row = None
for idx, row in df.iterrows():
    if pd.notna(row[0]) and isinstance(row[0], datetime):
        data_start_row = idx
        break

if data_start_row is None:
    print("ERROR: Tidak dapat menemukan data tanggal!")
    exit(1)

print(f"Data dimulai dari baris: {data_start_row}")

# Extract data from data_start_row onwards
df_data = df.iloc[data_start_row:].copy()
df_data.columns = ['tanggal', 'keterangan', 'col2', 'col3', 'col4', 'col5', 'debit', 'kredit', 'saldo', 'col9', 'col10', 'col11']

# Filter only January 2023
df_data['tanggal'] = pd.to_datetime(df_data['tanggal'], errors='coerce')
df_jan = df_data[
    (df_data['tanggal'].dt.year == 2023) & 
    (df_data['tanggal'].dt.month == 1) &
    (pd.notna(df_data['tanggal']))
].copy()

print(f"\nTotal transaksi Januari 2023: {len(df_jan)}")
print("\nSample data:")
print(df_jan[['tanggal', 'keterangan', 'debit', 'kredit', 'saldo']].head(10).to_string())

# Prepare transactions for import
transactions = []
for idx, row in df_jan.iterrows():
    # Parse categories from description
    desc = str(row['keterangan']) if pd.notna(row['keterangan']) else ''
    categories = []
    
    # Detect categories based on keywords
    if any(word in desc.lower() for word in ['simpan', 'setoran', 'tabung']):
        categories.append('Simpan')
    if any(word in desc.lower() for word in ['hutang', 'pinjam', 'utang']):
        categories.append('Hutang')
    if any(word in desc.lower() for word in ['belanja', 'beli', 'membeli']):
        categories.append('Belanja')
    if any(word in desc.lower() for word in ['jual', 'penjualan', 'menjual']):
        categories.append('Penjualan')
    if any(word in desc.lower() for word in ['biaya', 'bayar', 'ongkos']):
        categories.append('Biaya')
    if any(word in desc.lower() for word in ['piutang', 'tagih']):
        categories.append('Piutang')
    if any(word in desc.lower() for word in ['cek', 'check', 'cheque']):
        categories.append('Cek')
    
    if not categories:
        categories = ['Lainnya']
    
    transaction = {
        'date': row['tanggal'].strftime('%Y-%m-%d'),
        'description': desc,
        'debit': float(row['debit']) if pd.notna(row['debit']) else 0,
        'credit': float(row['kredit']) if pd.notna(row['kredit']) else 0,
        'categories': categories
    }
    transactions.append(transaction)

print(f"\n\nSiap mengimpor {len(transactions)} transaksi ke database...")
print("\nContoh transaksi yang akan diimpor:")
for i, t in enumerate(transactions[:5]):
    print(f"\n{i+1}. {t['date']} - {t['description'][:50]}")
    print(f"   Debit: Rp {t['debit']:,.0f} | Kredit: Rp {t['credit']:,.0f}")
    print(f"   Kategori: {', '.join(t['categories'])}")

# Confirm import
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
                print(f"✓ ({i}/{len(transactions)}) {trans['date']} - {trans['description'][:40]}")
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
