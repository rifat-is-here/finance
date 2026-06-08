import pandas as pd
import json

excel_path = r'd:\testing_smart_sistem\1A. Laporan keuangan 2023 c.xlsx'

def analyze_excel():
    try:
        xl = pd.ExcelFile(excel_path)
        print(f"Sheets: {xl.sheet_names}")
        
        result = {}
        for sheet in xl.sheet_names:
            df = pd.read_excel(excel_path, sheet_name=sheet).head(10)
            result[sheet] = {
                "columns": df.columns.tolist(),
                "sample": df.where(pd.notnull(df), None).values.tolist()
            }
        
        print(json.dumps(result, indent=2, default=str))
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    analyze_excel()
