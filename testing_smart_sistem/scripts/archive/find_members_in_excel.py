import pandas as pd
import pymongo
import os
from dotenv import load_dotenv

# Load environment
load_dotenv('server/.env')

# Connect to MongoDB
client = pymongo.MongoClient(os.getenv('MONGO_URI'))
db = client['kpt_db']
members_collection = db['members']

# Read Excel file
excel_file = '1A. Laporan keuangan 2023 c.xlsx'

print(f"📖 Reading Excel file: {excel_file}\n")

# Get all sheet names
xl = pd.ExcelFile(excel_file)
print("📋 Available sheets:")
for sheet in xl.sheet_names:
    print(f"   - {sheet}")
print()

# Try to find member data in different possible sheets
possible_sheets = ['anggota', 'member', 'members', 'data anggota', 'master']

for sheet_name in xl.sheet_names:
    if any(keyword in sheet_name.lower() for keyword in ['anggota', 'member']):
        print(f"\n🔍 Checking sheet: {sheet_name}")
        df = pd.read_excel(excel_file, sheet_name=sheet_name)
        print(f"   Columns: {list(df.columns)}")
        print(f"   Rows: {len(df)}")
        
        if len(df) > 0:
            print(f"\n   Sample data (first 3 rows):")
            print(df.head(3).to_string())
            
            # Check if 'Sugeng' exists
            for col in df.columns:
                if df[col].dtype == 'object':  # String column
                    sugeng_rows = df[df[col].str.contains('Sugeng', case=False, na=False)]
                    if len(sugeng_rows) > 0:
                        print(f"\n   ✅ FOUND 'Sugeng' in column '{col}':")
                        print(sugeng_rows.to_string())

print("\n✅ Excel analysis complete!")
