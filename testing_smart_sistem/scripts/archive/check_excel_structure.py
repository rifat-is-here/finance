import pandas as pd

excel_file = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

# Read without header to see raw structure
df = pd.read_excel(excel_file, sheet_name='Buku Kas Harian', header=None)

print("=" * 100)
print("STRUKTUR LENGKAP EXCEL - BUKU KAS HARIAN")
print("=" * 100)

# Show first 30 rows with all columns
for idx in range(min(30, len(df))):
    row_data = []
    for col_idx in range(len(df.columns)):
        val = df.iloc[idx, col_idx]
        if pd.notna(val):
            row_data.append(f"Col{col_idx}: {val}")
    if row_data:
        print(f"\nRow {idx}: {' | '.join(row_data)}")

print("\n" + "=" * 100)

# Find header row
print("\nMencari baris header...")
for idx in range(min(20, len(df))):
    row = df.iloc[idx]
    row_str = ' | '.join([str(x) for x in row if pd.notna(x)])
    if any(keyword in row_str.lower() for keyword in ['tanggal', 'uraian', 'debet', 'kredit', 'saldo']):
        print(f"\n>>> KEMUNGKINAN HEADER di Row {idx}:")
        print(row_str)
