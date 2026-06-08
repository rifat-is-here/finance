import pandas as pd

def list_sheets():
    file_path = 'DATA_KEUANGAN.xlsx'
    xl = pd.ExcelFile(file_path)
    print(f"Sheets: {xl.sheet_names}")
    
    for name in xl.sheet_names:
        if 'SHU' in name.upper() or 'BAGI' in name.upper() or 'SIMPANAN' in name.upper():
            print(f"\n--- {name} ---")
            df = pd.read_excel(file_path, sheet_name=name)
            print("Columns:", df.columns.tolist())
            print(df.head(10).to_string())

if __name__ == "__main__":
    list_sheets()
