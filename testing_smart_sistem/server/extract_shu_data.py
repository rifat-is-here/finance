import pandas as pd

def extract_data():
    file_path = 'DATA_KEUANGAN.xlsx'
    output_path = 'excel_analysis.txt'
    
    with open(output_path, 'w', encoding='utf-8') as f:
        # 1. SHU Sheet
        f.write("=== SHU SHEET ===\n")
        try:
            df_shu = pd.read_excel(file_path, sheet_name='SHU')
            f.write(f"Columns: {df_shu.columns.tolist()}\n")
            f.write(df_shu.head(50).to_string())
            f.write("\n\n")
        except Exception as e:
            f.write(f"Error reading SHU: {e}\n\n")
            
        # 2. PHU Sheet
        f.write("=== PHU SHEET ===\n")
        try:
            df_phu = pd.read_excel(file_path, sheet_name='PHU')
            f.write(f"Columns: {df_phu.columns.tolist()}\n")
            f.write(df_phu.head(100).to_string())
            f.write("\n\n")
        except Exception as e:
            f.write(f"Error reading PHU: {e}\n\n")
            
        # 3. SW&SS Sheet (for comparison)
        f.write("=== SW&SS SHEET ===\n")
        try:
            df_swss = pd.read_excel(file_path, sheet_name='SW&SS')
            f.write(f"Columns: {df_swss.columns.tolist()}\n")
            f.write(df_swss.head(20).to_string())
            f.write("\n\n")
        except Exception as e:
            f.write(f"Error reading SW&SS: {e}\n\n")

if __name__ == "__main__":
    extract_data()
