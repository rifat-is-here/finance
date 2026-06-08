import pandas as pd
import openpyxl

excel_file = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

# Load workbook
wb = openpyxl.load_workbook(excel_file)
ws = wb['Buku Kas Harian']

print("=" * 100)
print("ISI EXCEL RAW - 40 BARIS PERTAMA")
print("=" * 100)

for row_idx in range(1, 41):
    row_values = []
    for col_idx in range(1, 15):  # A to N
        cell = ws.cell(row=row_idx, column=col_idx)
        if cell.value is not None:
            row_values.append(f"[{openpyxl.utils.get_column_letter(col_idx)}]={cell.value}")
    
    if row_values:
        print(f"\nBaris {row_idx}: {' | '.join(row_values)}")

print("\n" + "=" * 100)
