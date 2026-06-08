import pandas as pd
import numpy as np

excel_path = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

print("=" * 100)
print("ANALISIS MENDALAM STRUKTUR EXCEL - BUKU KAS HARIAN")
print("=" * 100)

# Baca tanpa header untuk melihat struktur asli
df = pd.read_excel(excel_path, sheet_name='Buku Kas Harian', header=None)

print("\n1. HEADER STRUCTURE (Row 0-6):")
print("-" * 100)
for i in range(7):
    print(f"\nRow {i}:")
    row_data = df.iloc[i].tolist()
    for idx, val in enumerate(row_data[:15]):  # Tampilkan 15 kolom pertama
        if pd.notna(val):
            print(f"  Col {idx}: {val}")

print("\n\n2. MAPPING KOLOM BERDASARKAN ROW 5 & 6:")
print("-" * 100)
headers_row5 = df.iloc[5].tolist()
headers_row6 = df.iloc[6].tolist()

for i in range(15):
    h5 = headers_row5[i] if i < len(headers_row5) else None
    h6 = headers_row6[i] if i < len(headers_row6) else None
    print(f"Index {i:2d}: Row5='{h5}' | Row6='{h6}'")

print("\n\n3. SAMPLE DATA (Row 7-15) - JANUARI 2023:")
print("-" * 100)
print(f"{'Row':<5} {'Tanggal':<12} {'Keterangan':<40} {'MASUK':<15} {'KELUAR':<15} {'SALDO':<15}")
print("-" * 100)

for i in range(7, 16):
    row = df.iloc[i]
    tanggal = row[0] if pd.notna(row[0]) else ''
    keterangan = str(row[1])[:38] if pd.notna(row[1]) else ''
    masuk = row[2] if pd.notna(row[2]) else 0
    keluar = row[3] if pd.notna(row[3]) else 0
    saldo = row[4] if pd.notna(row[4]) else 0
    
    print(f"{i:<5} {str(tanggal):<12} {keterangan:<40} {masuk:<15} {keluar:<15} {saldo:<15}")

print("\n\n4. KOLOM KATEGORI (Row 7-15):")
print("-" * 100)
print(f"{'Row':<5} {'SIMPANAN':<12} {'HUTANG':<12} {'BELANJA':<12} {'PENJUALAN':<12} {'BIAYA':<12} {'PIUTANG':<12} {'CEK':<12}")
print("-" * 100)

for i in range(7, 16):
    row = df.iloc[i]
    simpanan = row[5] if pd.notna(row[5]) else 0
    hutang = row[6] if pd.notna(row[6]) else 0
    belanja = row[7] if pd.notna(row[7]) else 0
    penjualan = row[8] if pd.notna(row[8]) else 0
    biaya = row[9] if pd.notna(row[9]) else 0
    piutang = row[10] if pd.notna(row[10]) else 0
    cek = row[11] if pd.notna(row[11]) else 0
    
    print(f"{i:<5} {simpanan:<12} {hutang:<12} {belanja:<12} {penjualan:<12} {biaya:<12} {piutang:<12} {cek:<12}")

print("\n\n5. MENCARI BATAS AKHIR JANUARI 2023:")
print("-" * 100)
jan_count = 0
for i in range(7, len(df)):
    tgl = df.iloc[i, 0]
    if pd.notna(tgl):
        try:
            if isinstance(tgl, pd.Timestamp):
                if tgl.year == 2023 and tgl.month == 1:
                    jan_count += 1
                elif tgl.year == 2023 and tgl.month == 2:
                    print(f"✓ Januari 2023 berakhir di row {i-1}")
                    print(f"✓ Total baris Januari: {jan_count}")
                    print(f"✓ Februari 2023 dimulai di row {i}")
                    break
        except:
            pass

print("\n\n6. VALIDASI LOGIKA DEBIT-CREDIT-SALDO:")
print("-" * 100)
print("Mengecek apakah: SALDO = SALDO_SEBELUMNYA + MASUK - KELUAR")
print()

prev_saldo = 0
for i in range(7, min(15, len(df))):
    row = df.iloc[i]
    masuk = row[2] if pd.notna(row[2]) else 0
    keluar = row[3] if pd.notna(row[3]) else 0
    saldo_excel = row[4] if pd.notna(row[4]) else 0
    
    if i == 7:
        # Row pertama, saldo = masuk - keluar
        calculated = masuk - keluar
        prev_saldo = saldo_excel
    else:
        calculated = prev_saldo + masuk - keluar
        prev_saldo = saldo_excel
    
    match = "✓" if abs(calculated - saldo_excel) < 1 else "✗"
    print(f"Row {i}: Excel={saldo_excel:,.0f} | Calculated={calculated:,.0f} {match}")
