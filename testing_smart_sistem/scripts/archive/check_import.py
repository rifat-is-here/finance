import requests

r = requests.get('http://localhost:4000/api/transactions')
data = r.json()

print(f'Total transaksi di database: {len(data)}')

jan = [t for t in data if t['date'].startswith('2023-01')]
print(f'Transaksi Januari 2023: {len(jan)}')

print(f'\nSample 10 transaksi pertama Januari 2023:')
for i, t in enumerate(jan[:10]):
    cats = ', '.join(t.get('categories', []))
    debit = t.get('debit') or 0
    credit = t.get('credit') or 0
    print(f'{i+1}. {t["date"]} - {t["description"][:50]}')
    print(f'   Debit: Rp {debit:,.0f} | Kredit: Rp {credit:,.0f}')
    print(f'   Kategori: {cats}')
    print()
