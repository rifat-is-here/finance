import requests

API_URL = 'http://localhost:4000/api'

r = requests.get(f'{API_URL}/transactions')
all_trans = r.json()

jan_trans = [t for t in all_trans if t['date'].startswith('2023-01')]

print("=" * 80)
print("VERIFIKASI DATA JANUARI 2023")
print("=" * 80)
print(f"\nTotal transaksi Januari 2023: {len(jan_trans)}")

# Group by categories
category_count = {}
for t in jan_trans:
    for cat in t.get('categories', []):
        category_count[cat] = category_count.get(cat, 0) + 1

print("\nDistribusi Kategori:")
for cat, count in sorted(category_count.items(), key=lambda x: x[1], reverse=True):
    print(f"  {cat}: {count} transaksi")

# Calculate totals
total_debit = sum(t.get('debit', 0) or 0 for t in jan_trans)
total_credit = sum(t.get('credit', 0) or 0 for t in jan_trans)

print(f"\nTotal Debit (Masuk): Rp {total_debit:,.0f}")
print(f"Total Kredit (Keluar): Rp {total_credit:,.0f}")
print(f"Selisih: Rp {(total_debit - total_credit):,.0f}")

print("\n" + "=" * 80)
print("SAMPLE 10 TRANSAKSI:")
print("=" * 80)

for i, t in enumerate(jan_trans[:10]):
    cats = ', '.join(t.get('categories', []))
    debit = t.get('debit', 0) or 0
    credit = t.get('credit', 0) or 0
    
    print(f"\n{i+1}. {t['date']} - {t['description'][:70]}")
    print(f"   Debit: Rp {debit:15,.0f} | Kredit: Rp {credit:15,.0f}")
    print(f"   Kategori: {cats}")
