import pandas as pd

excel_path = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

def find_sugeng_excel():
    try:
        xl = pd.ExcelFile(excel_path)
        for sheet in xl.sheet_names:
            df = pd.read_excel(excel_path, sheet_name=sheet)
            # Search every cell for "Sugeng"
            mask = df.apply(lambda row: row.astype(str).str.contains('Sugeng', case=False).any(), axis=1)
            found = df[mask]
            if not found.empty:
                print(f"✅ FOUND in sheet: {sheet}")
                print(found.head(10).to_string())
                print("-" * 50)
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    find_sugeng_excel()
