import requests

# Delete all January 2023 transactions
API_URL = 'http://localhost:4000/api'

print("Menghapus semua transaksi Januari 2023...")

r = requests.get(f'{API_URL}/transactions')
all_trans = r.json()

jan_trans = [t for t in all_trans if t['date'].startswith('2023-01')]

print(f"Ditemukan {len(jan_trans)} transaksi Januari 2023")

deleted = 0
for t in jan_trans:
    try:
        r = requests.delete(f'{API_URL}/transactions/{t["_id"]}')
        if r.status_code in [200, 204]:
            deleted += 1
            print(f"✓ Deleted: {t['date']} - {t['description'][:40]}")
    except Exception as e:
        print(f"✗ Error deleting {t['_id']}: {e}")

print(f"\nSelesai! {deleted} transaksi dihapus.")
