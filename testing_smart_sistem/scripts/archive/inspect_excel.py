import pandas as pd
import requests
import json
from datetime import datetime

# Read Excel file
excel_file = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'
df = pd.read_excel(excel_file, sheet_name='Buku Kas Harian')

# Print structure
print("=" * 80)
print("STRUKTUR DATA EXCEL")
print("=" * 80)
print(f"Total rows: {len(df)}")
print(f"Columns: {df.columns.tolist()}")
print("\nFirst 20 rows:")
print(df.head(20).to_string())
print("\n" + "=" * 80)
