import pandas as pd

excel_path = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

# Study Buku Kas Harian structure
df = pd.read_excel(excel_path, sheet_name='Buku Kas Harian', header=None)

print("=" * 80)
print("STRUKTUR BUKU KAS HARIAN")
print("=" * 80)

print("\n--- ROW 5 (HEADER UTAMA) ---")
row5 = df.iloc[5]
for i, val in enumerate(row5):
    print(f"Index {i}: {val}")

print("\n--- ROW 6 (SUB-HEADER) ---")
row6 = df.iloc[6]
for i, val in enumerate(row6):
    print(f"Index {i}: {val}")

print("\n--- ROW 7-12 (DATA SAMPLE) ---")
for row_idx in range(7, 13):
    print(f"\nRow {row_idx}:")
    row = df.iloc[row_idx]
    print(f"  Tanggal: {row[0]}")
    print(f"  Keterangan: {row[1]}")
    print(f"  MASUK (Debit): {row[2]}")
    print(f"  KELUAR (Credit): {row[3]}")
    print(f"  SALDO: {row[4]}")
    print(f"  SIMPANAN: {row[5]}")
    print(f"  HUTANG: {row[6]}")
    print(f"  BELANJA: {row[7]}")
    print(f"  PENJUALAN: {row[8]}")
    print(f"  BIAYA: {row[9]}")
    print(f"  PIUTANG: {row[10]}")
    print(f"  CEK: {row[11]}")

print("\n--- MENCARI AKHIR JANUARI 2023 ---")
for i in range(7, len(df)):
    tgl = df.iloc[i, 0]
    if pd.notna(tgl):
        try:
            if isinstance(tgl, pd.Timestamp):
                if tgl.year == 2023 and tgl.month == 2:
                    print(f"Februari 2023 dimulai di row index {i}")
                    break
        except:
            pass
