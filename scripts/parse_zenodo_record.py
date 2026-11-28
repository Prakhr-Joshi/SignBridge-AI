import json

with open("data/include_metadata/zenodo_record.json", "r", encoding="utf-8") as f:
    data = json.load(f)

print("Title:", data.get("metadata", {}).get("title"))
print("License:", data.get("metadata", {}).get("license"))
print("Description excerpt:", data.get("metadata", {}).get("description", "")[:300])

files = data.get("files", [])
print(f"\nTotal files in Zenodo record: {len(files)}")
total_size_gb = 0
for f in files:
    name = f.get("key")
    size_bytes = f.get("size", 0)
    size_mb = size_bytes / (1024 * 1024)
    total_size_gb += size_bytes / (1024 * 1024 * 1024)
    download_url = f.get("links", {}).get("self")
    print(f"  {name:30s} | {size_mb:10.2f} MB | {download_url}")

print(f"\nTotal record size: {total_size_gb:.2f} GB")
